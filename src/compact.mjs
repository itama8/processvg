// One view of an asset by itself, cropped to what is drawn and sized for a phone. It has no title, dimensions or notes.
// What a sheet would write round the drawing comes back as data, for the host to set in its own readable text.
import { assetSheet, structureView } from "./asset-sheet.mjs";
import { EQUIPMENT, EQUIPMENT_VIEWS, equipmentMarks, equipmentView } from "./equipment.mjs";
import { figureShapes } from "./figure.mjs";
import { esc, render, svgDoc } from "./render.mjs";
import { solveStructureDecanter } from "./structure-decanters.mjs";

const STATUS = "illustrative-review-only";
const PAD = 5, GUTTER = 34, ROW = 24, END = 20;

function knownEquipment(id) {
  if (!Object.hasOwn(EQUIPMENT, id)) throw new RangeError(`Unknown equipment ${id}. There are: ${Object.keys(EQUIPMENT).join(", ")}`);
}
const partsIn = (view, { identify }) => new Set([...view.primitives, ...view.materials].map((one) => identify(one)?.part).filter(Boolean));

/**
 * What is known of a piece of equipment, without drawing it. A part's `id` is its `data-part` in every SVG of the asset, and
 * `views` are those where it can be seen. A part or size without a `source` is assumed.
 */
export function assetInfo(id) {
  knownEquipment(id);
  const { name, summary, parts, sizes, notes } = assetSheet(id), marks = equipmentMarks(id);
  const seen = Object.keys(EQUIPMENT_VIEWS[id]).map((view) => [view, partsIn(equipmentView(id, view), marks)]);
  return { id, name, summary, status: STATUS, unit: EQUIPMENT[id].unit, views: Object.keys(EQUIPMENT_VIEWS[id]), fluid: marks.fluid ?? null,
    parts: parts.map(({ number, id: part, name: title, known, source }) => ({ id: part, number, name: title, known, source: source ?? null, assumed: !source,
      views: seen.filter(([, ids]) => ids.has(part)).map(([view]) => view) })),
    sizes: sizes.map(([what, size, source]) => ({ what, size, source: source ?? null, assumed: !source })), notes: [...notes] };
}

/** The box round everything in a view, in the view's own unit. */
function boundsOf({ primitives, fluid = [], materials = [] }) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  const take = (x, y, r = 0) => { x0 = Math.min(x0, x - r); y0 = Math.min(y0, y - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r); };
  for (const { points, centre, radius } of primitives) if (centre) take(...centre, radius); else for (const point of points) take(...point);
  for (const ring of [...fluid, ...materials.flatMap(({ rings }) => rings)]) for (const point of ring) take(...point);
  return [x0, y0, x1, y1];
}

/** Numbers along one side, in the order of what they point at, a row apart and all inside the drawing. */
function inRow(callouts, to, width, height) {
  const upright = ["left", "right"].includes(callouts[0]?.side), along = upright ? 1 : 0, last = (upright ? height : width) - END;
  const row = callouts.map((one) => ({ ...one, want: to(one.at)[along] })).sort((a, b) => a.want - b.want);
  let least = END;
  for (const one of row) { one.want = Math.max(one.want, least); least = one.want + ROW; }
  row.forEach((one, i) => { one.want = Math.min(one.want, last - (row.length - 1 - i) * ROW); });
  return row;
}

function equipmentPlate(id, name) {
  knownEquipment(id);
  if (!Object.hasOwn(EQUIPMENT_VIEWS[id], name)) throw new RangeError(`Unknown view ${name} of ${id}. It has: ${Object.keys(EQUIPMENT_VIEWS[id]).join(", ")}`);
  const { figures: [section] } = assetSheet(id), view = equipmentView(id, name), marks = equipmentMarks(id), info = assetInfo(id);
  // The sheet says where a number points, for the views that it numbers.
  const on = section.placements.findIndex((one) => one.name === name), here = (one) => (one.on ?? 0) === on;
  return { view, marks, title: `${info.name}, ${name}`, group: { asset: id, view: name },
    callouts: section.callouts.filter(here).map(({ number, part, side, at }) => ({ number, part, side, at })), arrows: (section.arrows ?? []).filter(here).map(({ from, to }) => ({ from, to })),
    facts: { kind: "equipment", assetId: id, status: STATUS, parts: info.parts.filter(({ views }) => views.includes(name)), sizes: info.sizes, notes: info.notes, diagnostics: [] } };
}

function structurePlate(model, name, { cut, equipment }) {
  if (!model?.construction) throw new RangeError("A compact view of a structure needs createStructureModel(kind, { construction: true })");
  if (!["section", "plan"].includes(name)) throw new RangeError(`Unknown view ${name} of a built structure. It has: section, plan`);
  const decanter = model.decanter && solveStructureDecanter(model);
  if (decanter && !decanter.valid && equipment) {
    throw new RangeError(`The decanter cannot stand like this: ${decanter.diagnostics.filter(({ severity }) => severity === "error").map(({ code }) => code).join(", ")}`);
  }
  const plan = name === "plan", view = structureView(model, { view: name, cut, equipment, ...(!plan && { beyond: true }) });
  const { lengthM: L, widthM: W, depthM, floorRL, wallTopRL } = model.geometry, over = model.construction.wallM + model.construction.pipe.projectionM + 0.15;
  const lines = plan ? view.cuts.map(({ id, axis, points }) => ({ id, points: axis === 0 ? [[-over, points[0][1]], ...points.slice(1, -1), [L + over, points.at(-1)[1]]] : [[points[0][0], -over], [points[0][0], W + over]] })) : [];
  const across = view.cut && { id: view.cut.id, atM: view.cut.perpendicular };
  return { view, lines, title: `${model.name}, ${plan ? "plan" : `section ${cut.replace("-", "–")}`}`,
    marks: { fluid: "water", identify: ({ id: feature, partId: part }) => ({ feature, part }) }, group: { "structure-asset": model.assetId, "structure-view": name, ...(!plan && { cut }) },
    ports: view.ports.map(({ id, medium, direction, point: [u, v] }) => ({ id, medium, direction, at: [view.reverse ? view.extent - u : u, v] })),
    facts: { kind: model.kind, assetId: model.assetId, status: model.status, cut: across ?? null, geometry: { lengthM: L, widthM: W, depthM, floorRL, wallTopRL }, water: { ...model.water },
      cuts: model.cuts.map(({ id, perpendicular }) => ({ id, atM: perpendicular })), components: model.components.filter(({ membership }) => membership !== "reference").map(({ id, assetId = null, symbolId }) => ({ id, assetId, symbolId })),
      ports: view.ports.map(({ id, medium, direction, anchorM }) => ({ id, medium, direction, anchorM: [...anchorM] })), decanter: decanter || null,
      evidenceGaps: [...model.evidenceGaps], diagnostics: [...model.portDiagnostics, ...view.viewPortDiagnostics, ...decanter?.diagnostics ?? []] } };
}

/**
 * One view, for a narrow place. The asset is an equipment ID or a built structure's model. The answer has the `svg`, its `width`
 * and `height`, and the facts that go beside it.
 *
 * `width` is in drawing units. Text is 10 units high, so shown at 1.2 CSS px a unit it is 12 px: for a place `w` px wide, pass `w / 1.2`.
 * `labels` adds the part numbers where the library has them, and the letters of the section lines. Without them there is no text at all.
 */
export function compactView(asset, { view: name = "section", cut = "A-A", equipment = true, width = 240, labels = false, profile = "inline", theme, id } = {}) {
  if (!Number.isFinite(width) || width < 160 || width > 1200) throw new RangeError("width must be from 160 to 1200 drawing units");
  const machine = typeof asset === "string", plate = machine ? equipmentPlate(asset, name) : structurePlate(asset, name, { cut, equipment });
  const { view, marks, lines = [], ports = [], title, group, facts } = plate, callouts = labels ? plate.callouts ?? [] : [];
  const bounds = boundsOf(view);
  for (const points of [...lines.map((one) => one.points), ...(plate.arrows ?? []).map(({ from, to }) => [from, to])]) for (const [x, y] of points) { bounds[0] = Math.min(bounds[0], x); bounds[1] = Math.min(bounds[1], y); bounds[2] = Math.max(bounds[2], x); bounds[3] = Math.max(bounds[3], y); }
  const [x0, y0, x1, y1] = bounds, at = (side) => callouts.filter((one) => one.side === side).length, letters = labels && lines.length ? 14 : 0;
  const [left, right, top, bottom] = ["left", "right", "top", "bottom"].map((side) => at(side) ? GUTTER : PAD + letters);
  // As wide as there is room for, unless that would make it much taller than wide.
  const scale = Math.min((width - left - right) / (x1 - x0), width * 1.3 / (y1 - y0)), high = (y1 - y0) * scale;
  const height = Math.ceil(Math.max(high + top + bottom, (Math.max(at("left"), at("right")) - 1) * ROW + 2 * END));
  const origin = [left + (width - left - right - (x1 - x0) * scale) / 2 - x0 * scale, top + (height - top - bottom - high) / 2 + y1 * scale];
  const to = ([x, y]) => [origin[0] + x * scale, origin[1] - y * scale].map((v) => Math.round(v * 100) / 100);
  const shapes = figureShapes({ placements: [{ view, scale, at: origin }], callouts: ["left", "right", "top", "bottom"].flatMap((side) => inRow(callouts.filter((one) => one.side === side), to, width, height)), arrows: plate.arrows, width, height, ...marks, columns: { left: 12, right: width - 12, top: 12, bottom: height - 12 },
    marks: [...lines.map(({ id: line, points }) => ({ d: `M${points.map((point) => to(point).join(" ")).join("L")}`, role: "secondary", dash: "8 3 1 3", data: { "cut-line": line } })),
      ...ports.map(({ id: port, medium, direction, at: point }) => ({ c: [...to(point), 1.8], role: "dot", data: { port, medium, direction } }))] });
  if (letters) for (const { id: line, points } of lines) {
    const flat = line === "A-A";
    for (const [point, way] of [[points[0], -1], [points.at(-1), 1]]) { const [x, y] = to(point); shapes.push({ t: [x + (flat ? way * 8 : 0), y + (flat ? 3.5 : way < 0 ? 11 : -4), line[0]], data: { "cut-line": line } }); }
  }
  const kind = machine ? asset : asset.kind, scope = id ?? `${kind}-${name}${machine || name === "plan" ? "" : `-${cut.toLowerCase()}`}`;
  const attributes = Object.entries(group).map(([key, value]) => ` data-${key}="${esc(value)}"`).join("");
  const body = `<g${attributes}>\n${render(shapes, { profile, idPrefix: scope })}\n</g>`;
  const svg = svgDoc(scope, title, "Illustrative, and not for construction. Sizes without a source are assumed.", body, { profile, theme, width, height });
  return { id: scope, title, view: name, svg, width, height, ...facts };
}
