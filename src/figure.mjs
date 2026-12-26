// Lays views out on Plotter's canvas, and puts numbers, dimensions and arrows round them. A view is in its own unit
// with y up: equipment in millimetres, structures in metres.
import { arrow, dimension } from "../vendor/plotter/assets/foundation/index.mjs";
import { hatchRings } from "./hatch.mjs";
import { render, svgDoc } from "./render.mjs";

const WIDTH = 560, HEIGHT = 440, BALLOON = 9, HATCH = 6;
const n = (value) => String(Math.round(value * 100) / 100);
const draw = (points, closed) => `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}${closed ? "Z" : ""}`;

/** Places along a line that are as near as they can be to where they are wanted, and no closer together than `gap`. */
function spread(wanted, gap, low, high) {
  const at = wanted.map((value) => Math.min(high, Math.max(low, value)));
  for (let turn = 0; turn < 200; turn++) {
    let moved = false;
    for (let i = 1; i < at.length; i++) {
      const short = gap - (at[i] - at[i - 1]);
      if (short <= 1e-6) continue;
      moved = true;
      at[i - 1] = Math.max(low, at[i - 1] - short / 2);
      at[i] = Math.min(high, Math.max(at[i - 1] + gap, at[i] + short / 2));
    }
    for (let i = at.length - 1; i > 0; i--) if (at[i] - at[i - 1] < gap) at[i - 1] = at[i] - gap;
    if (!moved) break;
  }
  return at;
}

/**
 * `placements`: `{ view, scale, at }`, where `at` is where the view's origin goes.
 * Everything else names its placement with `on` (the first by default) and is in that view's own coordinates:
 * `callouts` `{ number, at, side }`, `dimensions` `{ axis, from, to, position, text }` with `position` on the canvas,
 * `arrows` `{ from, to }` and `labels` `{ at, text }`.
 * `identify` answers the `data` of what is drawn, from its ID in the view, so that a host can find a part in the SVG. `fluid` names the tint.
 */
export function figureShapes({ placements, callouts = [], columns = {}, dimensions = [], arrows = [], labels = [], marks = [], identify = () => undefined, fluid, width = WIDTH, height = HEIGHT }) {
  const shapes = [];
  const onto = (index = 0) => {
    const { scale, at: [ox, oy] } = placements[index];
    return ([x, y]) => [ox + x * scale, oy - y * scale];
  };
  for (const [index, { view, scale }] of placements.entries()) {
    const to = onto(index);
    for (const ring of view.fluid ?? []) shapes.push({ d: draw(ring.map(to), true), fill: "tint", ...(fluid && { data: { fluid } }) });
    for (const { id, rings, lean = 1, pitch = 1 } of view.materials ?? []) {
      const lines = hatchRings(rings.map((ring) => ring.map(to)), HATCH * pitch, -lean);
      if (lines.length) shapes.push({ d: lines.map((ends) => draw(ends)).join(""), role: "hatch", data: identify({ id }) });
    }
    for (const one of view.primitives) {
      const { type, role, points, closed, centre, radius } = one, data = identify(one);
      shapes.push(type === "circle" ? { c: [...to(centre), radius * scale], role, data } : { d: draw(points.map(to), closed), role, data });
    }
  }
  for (const { on, from, to } of arrows) {
    const place = onto(on), { shaftD, headD } = arrow({ kind: "line", from: place(from), to: place(to) });
    shapes.push({ d: shaftD, role: "transfer" }, { d: headD, role: "secondary" });
  }
  shapes.push(...marks);
  for (const { on, axis, from, to, position, text, beside, after } of dimensions) {
    const along = axis === "x" ? 0 : 1;
    const witnesses = [from, to].map(onto(on)).sort((a, b) => a[along] - b[along]);
    const [low, high] = witnesses.map((point) => point[along]), middle = (low + high) / 2;
    // A short dimension has its figure beyond its end, and a sideways one next to its line.
    const anchor = beside ? axis === "x" ? [high + 9, position + 3.5] : [position, low - 9]
      : axis === "x" ? [middle, position - 5] : [position + (after ? 7 : -7), middle + 3.5];
    const drawn = dimension({ axis, witnesses, position, extensions: { gap: 4, overshoot: 4 }, label: { text, anchor } });
    for (const d of [drawn.witnessD, drawn.lineD, drawn.slashD]) shapes.push({ d, role: "dimension" });
    shapes.push({ t: [...anchor, text], value: true, align: beside && axis === "x" ? "start" : beside || axis === "x" ? "middle" : after ? "start" : "end" });
  }
  for (const side of ["left", "right", "top", "bottom"]) {
    const upright = side === "left" || side === "right", along = upright ? 1 : 0;
    const row = callouts.filter((one) => one.side === side).map((one) => ({ ...one, point: onto(one.on)(one.at) }))
      .sort((a, b) => a.point[along] - b.point[along]);
    const places = spread(row.map(({ point, want }) => want ?? point[along]), 2 * BALLOON + 6, 20, (upright ? height : width) - 20);
    const line = columns[side] ?? { left: 24, right: width - 24, top: 24, bottom: height - 24 }[side];
    for (const [i, { number, point, part, data: more }] of row.entries()) {
      const centre = upright ? [line, places[i]] : [places[i], line];
      const far = Math.hypot(point[0] - centre[0], point[1] - centre[1]), edge = centre.map((c, k) => c + (point[k] - c) * BALLOON / far);
      const data = (part || more) && { callout: number, part, ...more };
      shapes.push({ c: [...centre, BALLOON], role: "leader", data }, { d: draw([edge, point]), role: "leader", data }, { c: [...point, 1.6], role: "dot", fill: "solid", data });
      shapes.push({ t: [centre[0], centre[1] + 3.6, String(number)], data });
    }
  }
  for (const { on, at, text, align = "middle", value = true } of labels) shapes.push({ t: [...onto(on)(at), text], align, value });
  return shapes;
}

export function figureSvg({ id, title, description, ...figure }, options = {}) {
  return svgDoc(id, title, description, render(figureShapes(figure), { profile: options.profile, idPrefix: id }), { ...options, width: figure.width, height: figure.height });
}
