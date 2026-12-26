// What createStructureModel takes, as data: each input with its unit, default and limits, read from a model and from the constants
// that the model itself checks against. And a check that answers what is wrong, in place of an exception.
import { closest } from "./closest.mjs";
import { CONSTRUCTION_DEFAULTS, DERIVED_PARAMETERS } from "./structure-construction.mjs";
import { STEEPEST_FLOOR } from "./structure-clarifier.mjs";
import { COUNT_LIMITS, DECANTER_IDS, PARAMETER_INPUTS, PARAMETER_RANGES, STRUCTURE_RECORDS, createStructureModel, moveCut, solveStructureDecanter } from "./structures.mjs";

/** Every code the library reports, how serious it is, and what to do about it. */
export const STRUCTURE_DIAGNOSTICS = Object.freeze({
  BELOW_BWL: ["error", "The water is below the bottom water level. Raise water.currentRL."],
  ABOVE_TWL: ["error", "The water is above the top water level. Lower water.currentRL."],
  AT_LOW_WATER_LIMIT: ["info", "The water is at the bottom water level."],
  AT_HIGH_WATER_LIMIT: ["info", "The water is at the top water level."],
  INTAKE_NOT_SUBMERGED: ["error", "The intake is not under water. Make decanter.immersionM more than 0."],
  ARM_TRAVEL_UNREACHABLE: ["error", "The arm is too short for this water level. Lengthen decanter.armLengthM, move decanter.pivotM, or change the water level."],
  HIGH_WATER_ANGLE_STOP_EXCEEDED: ["error", "The arm would pass its stop for high water. Widen decanter.angleStopsDeg or lower the water."],
  LOW_WATER_ANGLE_STOP_EXCEEDED: ["error", "The arm would pass its stop for low water. Widen decanter.angleStopsDeg or raise the water."],
  AT_HIGH_WATER_ANGLE_STOP: ["info", "The arm is at its stop for high water."],
  AT_LOW_WATER_ANGLE_STOP: ["info", "The arm is at its stop for low water."],
  PIVOT_OUT_OF_BOUNDS: ["error", "The pivot is outside the basin. Move decanter.pivotM."],
  INTAKE_OUT_OF_BOUNDS: ["error", "The intake would be outside the basin. Move the decanter, shorten its arm or make the basin larger."],
  BOUNDARY_CLEARANCE: ["error", "The decanter is closer to a wall, the floor or the top than decanter.clearanceM allows."],
  COLLISION: ["error", "The decanter would hit something in the basin. Move it, or change the water level."],
  OBSTACLE_CLEARANCE: ["error", "The decanter is closer to something in the basin than decanter.clearanceM allows."],
  COINCIDENT_ILLUSTRATIVE_PORT_ANCHORS: ["warning", "Two ports are at one point, as an illustration. Set portAnchors to part them."],
  PORT_OFF_REVIEW_FLOOR: ["warning", "A floor port is not on the floor as drawn. Set its place in portAnchors."],
  PORT_OFF_PRESSURE_SHELL: ["warning", "A port is not on the straight part of the vessel. Set its place in portAnchors."],
  INLET_NOT_BELOW_OUTLET_ANCHOR: ["warning", "The inlet is not below the outlet. Set their places in portAnchors."],
  PROJECTED_PORT_OVERLAP: ["warning", "Two ports fall on each other in this view only."],
});

const OPTIONS = ["construction", "lengthM", "widthM", "depthM", "floorRL", "water", "parameters", "decanter", "cuts", "elevationFace", "portAnchors", "components",
  "assetId", "datum", "siteTransform", "criteriaApplied", "deliverable"];
const DECANTER_FIELDS = { shared: ["id", "immersionM", "clearanceM", "obstacles"], [DECANTER_IDS[0]]: ["xM", "yM"], [DECANTER_IDS[1]]: ["pivotM", "armLengthM", "branch", "angleStopsDeg"] };
const buildable = (kind) => Object.hasOwn(CONSTRUCTION_DEFAULTS, kind);
const known = (kind) => {
  if (Object.hasOwn(STRUCTURE_RECORDS, kind)) return;
  const like = closest(String(kind), Object.keys(STRUCTURE_RECORDS));
  throw new RangeError(`Unknown structure ${kind}.${like ? ` Did you mean "${like}"?` : ""}`);
};

/** What only the rectangular clarifier's construction takes. A default follows from the rest, so give only what is to change. */
function clarifierInputs(add, metres, construction) {
  const { hopper, levels, launders } = construction ?? {}, note = "Of opening, bottom and angle, give two at most: the third follows.";
  metres("construction.hopper.depthM", hopper?.depthM ?? null, { exclusiveMinimum: 0 });
  metres("construction.hopper.widthM", hopper?.widthM ?? null, { exclusiveMinimum: 0, note: `Its opening across the tank, or "full". ${note}` });
  metres("construction.hopper.lengthM", hopper?.lengthM ?? null, { exclusiveMinimum: 0, note: `Its opening along the tank. ${note}` });
  for (const key of ["bottomWidthM", "bottomLengthM"]) metres(`construction.hopper.${key}`, hopper?.[key] ?? null, { exclusiveMinimum: 0 });
  for (const key of ["sideAngleDeg", "inletAngleDeg", "outletAngleDeg"]) add(`construction.hopper.${key}`, "number", { unit: "deg", default: hopper ? Number(hopper[key].toFixed(6)) : null, exclusiveMinimum: 0, maximum: 90 });
  add("construction.floorSlope", "number", { unit: "m/m", default: levels?.floorSlope ?? 0, minimum: 0, maximum: STEEPEST_FLOOR, note: "The fall to the hopper: 0.01 is 1 in 100." });
  add("construction.launders.count", "integer", { default: launders?.count ?? null, minimum: 1, note: "Launders upstream from the outlet channel. None unless count, lengthM, widthM and depthM are all given." });
  for (const key of ["lengthM", "widthM", "depthM", "thicknessM"]) metres(`construction.launders.${key}`, launders?.[key] ?? null, { exclusiveMinimum: 0 });
}

/**
 * The inputs of a structure. The defaults and limits are those of a model made with `options`, so ask again when its size changes.
 * A limit is what the library can draw. It is not a design criterion: there are none, and `engineeringCriteria` is always empty.
 */
export function structureSchema(kind, options = buildable(kind) ? { construction: true } : {}) {
  known(kind);
  const model = createStructureModel(kind, options), { geometry, water, parameters, construction, decanter } = model, record = STRUCTURE_RECORDS[kind];
  const inputs = [], add = (path, type, more) => inputs.push({ path, type, ...more });
  const metres = (path, value, more) => add(path, "number", { unit: "m", default: value, ...more });
  const level = (key, low, high) => add(`water.${key}`, "number", { unit: "m RL", default: water[key], minimum: low, maximum: high });
  if (buildable(kind)) {
    add("construction", "boolean", { default: Boolean(construction), note: "true draws walls, slab, pipes and equipment as built. compactView and assetDrawings need it." });
    for (const [key, value] of Object.entries(CONSTRUCTION_DEFAULTS[kind])) metres(`construction.${key}`, construction?.[key] ?? value, { exclusiveMinimum: 0, note: "Give construction as an object to set it." });
    if (kind === "primary-clarifier") clarifierInputs(add, metres, construction);
  }
  const round = ["circular", "pressure"].includes(geometry.shape);
  metres("lengthM", geometry.lengthM, { exclusiveMinimum: 0, ...(round && { note: "The diameter. Give widthM the same value." }) });
  metres("widthM", geometry.widthM, { exclusiveMinimum: 0, ...(round && { equals: "lengthM" }) });
  metres("depthM", geometry.depthM, { exclusiveMinimum: 0, note: water.mode === "none" ? undefined : "Water levels are absolute. Move them too when the depth changes." });
  add("floorRL", "number", { unit: "m RL", default: geometry.floorRL });
  if (water.mode === "static") level("wlRL", geometry.floorRL, geometry.wallTopRL);
  if (water.mode === "variable") {
    level("bwlRL", geometry.floorRL, water.currentRL);
    level("currentRL", water.bwlRL, water.twlRL);
    level("twlRL", water.currentRL, geometry.wallTopRL);
  }
  for (const key of PARAMETER_INPUTS) {
    if (!Object.hasOwn(record.featureParameters, key) || construction && DERIVED_PARAMETERS.includes(key)) continue;
    const range = PARAMETER_RANGES[key] ?? (key === "sumpDropM" ? [0, geometry.depthM] : null);
    if (key in COUNT_LIMITS) add(`parameters.${key}`, "integer", { default: parameters[key], minimum: 1, maximum: COUNT_LIMITS[key] });
    else add(`parameters.${key}`, "number", { unit: key.endsWith("Deg") ? "deg" : key.endsWith("M") ? "m" : "fraction", default: parameters[key], exclusiveMinimum: range[0], exclusiveMaximum: range[1] });
  }
  if (decanter) {
    const swing = decanter.id === DECANTER_IDS[1] ? decanter : createStructureModel(kind, { decanter: { id: DECANTER_IDS[1] } }).decanter;
    const floating = { when: { "decanter.id": DECANTER_IDS[0] } }, arm = { when: { "decanter.id": DECANTER_IDS[1] } };
    add("decanter.id", "string", { default: decanter.id, enum: [...DECANTER_IDS] });
    metres("decanter.immersionM", decanter.immersionM, { exclusiveMinimum: 0 });
    metres("decanter.clearanceM", decanter.clearanceM, { minimum: 0 });
    metres("decanter.xM", decanter.xM ?? null, { minimum: 0, maximum: geometry.lengthM, ...floating });
    metres("decanter.yM", decanter.yM ?? null, { minimum: 0, maximum: geometry.widthM, ...floating });
    add("decanter.pivotM", "array", { unit: "m, m, m RL", default: [...swing.pivotM], items: "number", length: 3, ...arm });
    metres("decanter.armLengthM", swing.armLengthM, { exclusiveMinimum: 0, ...arm });
    add("decanter.branch", "string", { default: swing.branch, enum: ["toward-inlet", "toward-outlet"], ...arm });
    add("decanter.angleStopsDeg", "array", { unit: "deg", default: null, items: "number", length: 2, minimum: -90, maximum: 90, ...arm });
    add("decanter.obstacles", "array", { default: [], items: "{ id, min: [x, y, RL], max: [x, y, RL] }" });
  }
  add("elevationFace", "string", { default: model.elevationFace, enum: ["west", "east", "south", "north"] });
  // Some ports are drawn where one that was asked for would be refused, and the model says so in its diagnostics.
  const adrift = new Set(model.portDiagnostics.filter(({ code }) => code.startsWith("PORT_OFF_")).flatMap(({ ports }) => ports));
  for (const { id, anchorM } of model.ports) add(`portAnchors.${id}`, "array", { unit: "m, m, m RL", default: adrift.has(id) ? null : [...anchorM], items: "number", length: 3,
    ...(adrift.has(id) && { drawnAt: [...anchorM], note: "Drawn off its surface. A place given here must be on it." }) });
  for (const { id, mountM, membership } of model.components) if (membership === "distinct") add(`components.${id}.mountM`, "array", { unit: "m, m, m RL", default: mountM && [...mountM], items: "number", length: 3 });
  add("assetId", "string", { default: model.assetId });
  return {
    kind, name: model.name, shape: geometry.shape, status: model.status, engineeringCriteria: [],
    basis: "Defaults are assumed and illustrative. Limits are what the library can draw, not design criteria. A size within them may still be refused when something no longer fits.",
    views: { composeStructure: [...record.viewPolicy.available], compactView: construction ? ["section", "plan"] : [], preferred: record.viewPolicy.preferred },
    // Moved with moveCut(model, id, atM).
    cuts: model.cuts.map(({ id, axis, perpendicular }) => ({ id, along: axis === 0 ? "length" : "width", from: axis === 0 ? "south wall" : "inlet wall", unit: "m", default: perpendicular,
      exclusiveMinimum: 0, exclusiveMaximum: axis === 0 ? geometry.widthM : geometry.lengthM })),
    inputs: inputs.map((input) => Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined))),
    derived: construction ? DERIVED_PARAMETERS.filter((key) => Object.hasOwn(record.featureParameters, key)) : [],
    ports: model.ports.map(({ id, medium, direction, surface }) => ({ id, medium, direction, surface })),
    components: model.components.map(({ id, symbolId, membership }) => ({ id, symbolId, membership })),
  };
}

const described = ({ code, severity, detail, ports }, path) => {
  const [usual, message] = STRUCTURE_DIAGNOSTICS[code];
  return { path, code, severity: severity ?? usual, message: `${message}${detail ? ` (${detail})` : ""}${ports ? ` (${ports.join(", ")})` : ""}` };
};
/** The input that a message from the model is about, when it names one. */
function pathIn(message, options) {
  // These name levels and sizes of other things on the way, so they are told apart by how they begin.
  if (/^Launders/.test(message)) return "construction.launders";
  if (/^The hopper lip is at/.test(message)) return options.construction?.floorSlope ? "construction.floorSlope" : "construction.hopper";
  const fields = ["water", "parameters", "decanter", "construction", "cuts", "portAnchors", "components"].flatMap((group) => options[group] && typeof options[group] === "object"
    ? Object.keys(options[group]).map((key) => [key, `${group}.${key}`]) : []);
  const words = message.split(/[^\w-]+/), hit = [...fields, ...OPTIONS.map((key) => [key, key])].find(([key]) => words.includes(key));
  if (hit) return hit[1];
  if (/water level|\w+RL\b/.test(message)) return `water${message.match(/\b(wlRL|bwlRL|currentRL|twlRL)\b/)?.[0].replace(/^/, ".") ?? ""}`;
  if (/^Tube inclination/.test(message)) return "parameters.tubeInclinationDeg";
  return /decanter/i.test(message) ? "decanter" : /pumps?\b/i.test(message) ? "parameters.pumpCount" : "";
}

/**
 * Makes a model and says what is wrong with it: `{ ok, errors, warnings, model }`, each message with the `path` of its input. There is a
 * `model` only when `ok`, so a host that keeps its last good one never draws an inconsistent structure. `cuts` are places in metres,
 * as in `{ "A-A": 2.5 }`, and are moved after the model is made.
 */
export function validateStructure(kind, options = {}, cuts = {}) {
  const errors = [], warnings = [], fail = (path, message) => errors.push({ path, severity: "error", message });
  const done = (model) => ({ ok: !errors.length, errors, warnings, ...(!errors.length && { model }) });
  try { known(kind); } catch (error) { fail("kind", error.message); return done(); }
  if (options === null || typeof options !== "object" || Array.isArray(options)) { fail("", "Options must be an object"); return done(); }
  const names = (given, allowed, prefix) => {
    if (given === null || typeof given !== "object") return;
    for (const key of Object.keys(given)) if (!allowed.includes(key)) {
      const like = closest(key, allowed);
      fail(`${prefix}${key}`, `Unknown input ${prefix}${key}.${like ? ` Did you mean "${prefix}${like}"?` : ` There are: ${allowed.join(", ")}`}`);
    }
  };
  // The model leaves out what it does not know, so a wrong name would change nothing and say nothing.
  names(options, OPTIONS, "");
  if (options.decanter && STRUCTURE_RECORDS[kind].decanterPresets) names(options.decanter, Object.values(DECANTER_FIELDS).flat(), "decanter.");
  if (errors.length) return done();
  let model;
  try { model = createStructureModel(kind, options); } catch (error) { fail(pathIn(error.message, options), error.message); return done(); }
  for (const [id, at] of Object.entries(cuts)) {
    const cut = model.cuts.find((one) => one.id === id), across = cut && [model.geometry.widthM, model.geometry.lengthM][cut.axis];
    if (!cut) fail(`cuts.${id}`, `Unknown section cut ${id}. There are: ${model.cuts.map((one) => one.id).join(", ")}`);
    else if (!Number.isFinite(at) || at <= 0 || at >= across) fail(`cuts.${id}`, `Section ${id} must be between 0 and ${across} m`);
  }
  for (const one of model.portDiagnostics) warnings.push(described(one, "portAnchors"));
  if (model.decanter) for (const one of solveStructureDecanter(model).diagnostics) {
    if (one.severity === "error") errors.push(described(one, "decanter")); else if (one.severity !== "info") warnings.push(described(one, "decanter"));
  }
  if (errors.length) return done();
  return done(Object.entries(cuts).reduce((now, [id, at]) => moveCut(now, id, at), model));
}
