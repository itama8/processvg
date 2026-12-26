// Construction layouts, in local metres and RL: what a structure is built of, and which of its parts keep their size
// when it is made longer or deeper. The Family 09 handoff supplies no thicknesses, floor slopes, pipe sizes or
// spacings, so every number here is an assumed, illustrative one, and a count is a spacing filled up, never a design
// quantity. A model has a construction only if it is asked for.
//
// Arrangements were checked against CPHEEO (SEW-2013-A sewerage, WS-2024-A water) and Metcalf & Eddy, 4th edition (ME-2003).
// A clause named below is where a shape or a proportion comes from. It does not make the drawing a design.

import { DIFFUSER_ENVELOPE, PUMP_ENVELOPE, PUMP_OUTLINE } from "./equipment.mjs";
import { brokenOff } from "./equipment-draft.mjs";
import { DECANTER_ENVELOPE as DECANT } from "./equipment-decanter.mjs";
import { MIXER_ENVELOPE, MIXER_SHAPES } from "./equipment-mixer.mjs";
import { CLARIFIER_OPTIONS, clarifierLayout, clarifierSoffit, launderPlan, launderSection, lipTop, scumParts } from "./structure-clarifier.mjs";
import { INLET_SIZES, inletLayouts, inletParts } from "./structure-inlet.mjs";
import { ARM, FLIGHT_ENVELOPE as FLIGHT, scraperArm } from "./equipment-scrapers.mjs";

// Pumps are 1.5 m apart and half of that from the side walls (SEW-2013-A:F4.5), closer only where the tank is too narrow.
const PUMP = Object.freeze({ ...PUMP_ENVELOPE, pitchM: 1.5, leastPitchM: 0.8, wallM: 0.3 });
const PIPE = Object.freeze({ riserM: PUMP_ENVELOPE.riserM, projectionM: 0.3, belowM: 0.15 });
const LAUNDER = Object.freeze({ widthM: 0.65, thicknessM: 0.15 });
const DIFFUSER = Object.freeze({ pitchM: 1.5, edgeM: 1, radiusM: DIFFUSER_ENVELOPE.radiusM });
const BAFFLE = 0.2;
const DRIVE = MIXER_ENVELOPE.driveHeightM, DECK = 0.15;
/** The half widths of pipes, by port. Others are `normal`. */
const BORES = Object.freeze({ normal: 0.15, "pumped-out": 0.08, drain: 0.05, "air-in": 0.075, "chemical-in": 0.04,
  "return-sludge-in": 0.1, "nitrate-recycle": 0.1, "scum-out": 0.1, "sludge-out": 0.1, "return-sludge-out": 0.1,
  "waste-sludge-out": 0.1, "thickened-out": 0.1 });

const eps = 1e-8;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
/** Places at a fixed pitch from `start`, as many as fit. More room adds places and moves none. */
const every = (pitch, start, end) =>
  Array.from({ length: Math.max(0, Math.floor((end - start) / pitch + 1e-6) + 1) }, (_, i) => start + i * pitch);
/** Lanes at a fixed pitch on both sides of the middle, and always one on it. */
const lanes = (pitch, middle, edge) => {
  const side = Math.max(0, Math.floor((middle - edge) / pitch + 1e-6));
  return Array.from({ length: 2 * side + 1 }, (_, i) => middle + (i - side) * pitch);
};

/** A channel on the outlet wall whose lip holds the water at its level, and the pipe out of it. */
function launderAt(WL, floorRL) {
  const depthM = clamp((WL - floorRL) * 0.35, 0.25, 0.6);
  const boreM = Math.min(0.15, (depthM - LAUNDER.thicknessM) / 2);
  return { ...LAUNDER, depthM, boreM, outletRL: WL - depthM + LAUNDER.thicknessM + boreM };
}

/**
 * Pumps side by side along the discharge wall, across the way the flow comes in, so that it reaches all of them alike
 * (SEW-2013-A:F4.5, WS-2024-A:5.2.7.1). Each has its own riser into a header. The lengthwise cut goes through the inlet,
 * and steps over to a pump where the middle of the tank passes between two, as the one in that figure does.
 */
function pumpRow({ L, W }, count) {
  const pitchM = Math.min(PUMP.pitchM, W / count), x = L - PUMP.wallM - PUMP.riserOffsetM, mid = W / 2;
  if (pitchM < PUMP.leastPitchM - eps) throw new RangeError("Pumps do not fit across the structure");
  const ys = Array.from({ length: count }, (_, i) => mid + (i - (count - 1) / 2) * pitchM);
  const cutY = ys[Math.floor((count - 1) / 2)], step = x - PUMP.radiusM - 0.35;
  const straight = Math.abs(cutY - mid) < eps;
  return { x, ys, cutY, left: x - PUMP.radiusM, drainX: x - PUMP.radiusM - 0.2, cuts: {
    "A-A": { perpendicular: mid, points: straight ? [[0, mid], [L, mid]] : [[0, mid], [step, mid], [step, cutY], [L, cutY]],
      ...(!straight && { step: { at: step, perpendicular: cutY } }) },
    "B-B": { perpendicular: x, points: [[x, 0], [x, W]] } } };
}

/**
 * A floating decanter swings on a hinge near the outlet wall (SEW-2013-A:F5.78). The hinge is as low as it can be while the
 * arm still reaches the top water level and has room to lie down to the bottom one.
 */
function decanterAt({ L, F, water: { bwlRL, currentRL, twlRL } }) {
  const x = L - DECANT.hingeFromWallM, rise = (level, z) => level - DECANT.belowWaterM - z;
  for (let z = F + 0.9; z <= bwlRL - 0.45 + eps; z += 0.1) for (const steepest of [57, 66, 75]) {
    const armM = rise(twlRL, z) / Math.sin(steepest * Math.PI / 180), run = (level) => Math.sqrt(armM ** 2 - rise(level, z) ** 2);
    if (x - run(bwlRL) >= 0.9) return { hinge: [x, z], armM, decanterX: x - run(currentRL) };
  }
  throw new RangeError("The decanter does not fit the basin");
}
const diffusersAlong = (end) => every(DIFFUSER.pitchM, DIFFUSER.edgeM + 0.2, end - DIFFUSER.edgeM);
const nearest = (places, to) => places.reduce((best, place) => Math.abs(place - to) < Math.abs(best - to) ? place : best);

const flat = {
  "raw-sewage-wet-well"({ L, W, F, T, parameters: { pumpCount, sumpDropM: drop } }) {
    // The floor under submersible pumps is level (SEW-2013-A:4.6.3), with benching only below the inlet (F4.5).
    const row = pumpRow({ L, W }, pumpCount), mid = W / 2;
    if (row.drainX - 0.1 < drop) throw new RangeError("Pumps do not fit the wet well");
    return {
      benched: true, row, floor: { points: [[0, F + drop], [drop, F], [L, F]] },
      // The inlet and the discharge keep their distance from the top of the wall, as the ground does not move with the floor.
      ports: { "sewage-in": [0, mid, Math.max(T - 2.28, F + drop + 0.2)], "pumped-out": [L, row.cutY, T - 0.25], drain: [row.drainX, row.cutY, F] },
    };
  },
  "equalisation-tank"({ L, W, F, T, parameters: { pumpCount } }) {
    const row = pumpRow({ L, W }, pumpCount), free = row.left;
    if (free < 1.6) throw new RangeError("Pumps and mixer do not fit the tank");
    return {
      row, mixer: [free / 2, W / 2, F + 1.1],
      ports: { "sewage-in": [0, W / 2, T - 1.2], "pumped-out": [L, row.cutY, T - 0.25], overflow: [free / 2, W, T - 0.3] },
    };
  },
  // The hopper is under the inlet, and the flights bring the sludge back to it. Its own sides are steeper than 1.7 to 1
  // and its bottom is 0.6 m wide (SEW-2013-A:5.7.4.2.6.3), unless the caller gives others.
  "primary-clarifier": clarifierLayout({ launderAt, channel: LAUNDER, flight: FLIGHT }),
  "asp-aeration-tank"({ L, W, F, T, WL }) {
    const launder = launderAt(WL, F);
    return { launder, air: true, across: nearest(diffusersAlong(L), L / 2), ports: { "sewage-in": [0, W / 2, WL - 0.6], "mixed-liquor-out": [L, W / 2, launder.outletRL],
      "return-sludge-in": [1.5, W, T - 0.3], "air-in": [0.6, W, T - 0.1] } };
  },
  "sbr-basin"({ L, W, F, T, water }) {
    const { decanterX, ...decanter } = decanterAt({ L, F, water });
    return { air: true, decanterX, decanter, across: decanterX, ports: { "mixed-liquor-in": [0, W / 2, T - 0.8], "decant-out": [L, W / 2, decanter.hinge[1]],
      "waste-sludge-out": [L - 0.5, W / 2, F], "air-in": [0.6, W, T - 0.1] } };
  },
  "mbbr-reactor"({ L, W, T, WL }) {
    return { air: true, screenX: L - 0.8, across: nearest(diffusersAlong(L - 0.8), L / 2), ports: { "sewage-in": [0, W / 2, WL - 0.6], "sewage-out": [L, W / 2, WL - 0.6], "air-in": [0.6, W, T - 0.1] } };
  },
  "anoxic-tank"({ L, W, F, T, WL }) {
    return { mixer: [L / 2, W / 2, F + 1.1], ports: { "mixed-liquor-in": [0, W / 2, WL - 0.6], "mixed-liquor-out": [L, W / 2, WL - 0.6],
      "nitrate-recycle": [0.8, W, T - 0.3] } };
  },
  "sludge-holding-tank"({ L, W, F, T }) {
    return { mixer: [L / 2, W / 2, F + 1.1], ports: { "sludge-in": [0, W / 2, T - 0.8], "sludge-out": [L, W / 2, F + 0.4],
      "supernatant-out": [L / 2, W, T - 1] } };
  },
  "tube-settler"({ L, W, F, WL, D }) {
    // Equal hoppers side by side with sides at 45 degrees (WS-2024-A:8.6.8.3). A longer tank gets another one before
    // they get too deep, which also keeps them well under the 4.5 m allowed across the top.
    const count = Math.ceil(L / (0.4 + 2 * Math.min(1.4, D * 0.3)) - eps), bay = L / count, rise = (bay - 0.4) / 2;
    const drains = Array.from({ length: count }, (_, i) => (i + 0.5) * bay);
    const points = [[0, F + rise], ...drains.flatMap((x, i) => [[x - 0.2, F], [x + 0.2, F], [(i + 1) * bay, F + rise]])];
    const launder = launderAt(WL, F + rise);
    const top = WL - launder.depthM - 0.1, heightM = Math.min(0.87, top - F - rise - 0.3);
    return { launder, floor: { points }, drains, across: drains[Math.floor((count - 1) / 2)], tubes: { top, heightM },
      ports: { "sewage-in": [0, W / 2, F + rise + 0.2], "clarified-out": [L, W / 2, launder.outletRL], "sludge-out": [drains[0], W / 2, F] } };
  },
  "chlorine-contact-tank"({ L, W, F, T, WL }) {
    // Channels narrow enough to make one long path (ME-2003:12-5/9), in at the bottom and out at the top (WS-2024-A:9.15).
    const launder = launderAt(WL, F), bays = Math.max(2, Math.round(L / 1.2));
    return { launder, across: (Math.floor(bays / 2) + 0.5) * L / bays, baffles: Array.from({ length: bays - 1 }, (_, i) => (i + 1) * L / bays), gapM: Math.min(1, W * 0.4),
      ports: { "sewage-in": [0, W / 2, F + 0.4], "treated-out": [L, W / 2, launder.outletRL], "chemical-in": [0.6, W, T - 0.15] } };
  },
};

function round({ L, F, WL, D }, slope, ports) {
  const R = L / 2, hopper = Math.min(0.7, D * 0.15);
  const edge = F + hopper + Math.min((R - 0.9) * slope, D * 0.25);
  const launder = launderAt(WL, edge);
  const feedRL = Math.max(WL - 0.9, edge + 0.2);
  // A fifth of the tank across, and 1.1 m into the water (SEW-2013-A:5.7.4.2.7, ME-2003:5-7/1), in steps of 0.2 m.
  const radiusM = Math.max(0.4, Math.floor(R * 2 + eps) / 10);
  return { launder, floor: { radial: [[0, F], [0.5, F], [0.9, F + hopper], [R, edge]] },
    feedwell: { radiusM, bottomRL: feedRL - 0.2 }, ports: ports({ R, L, F, feedRL, launder }) };
}
const layouts = {
  ...flat,
  ...inletLayouts({ launderAt, overheadM: DECK + DRIVE }),
  "secondary-clarifier": (size) => round(size, 1 / 12, ({ R, L, F, feedRL, launder }) => ({ "mixed-liquor-in": [0, R, feedRL],
    "clarified-out": [L, R, launder.outletRL], "return-sludge-out": [R, R, F], "waste-sludge-out": [R, R, F] })),
  // Thickened sludge leaves by the hopper, and the supernatant by the launder.
  "gravity-thickener": (size) => ({ ...round(size, 1 / 6, ({ R, L, F, feedRL, launder }) => ({ "sludge-in": [0, R, feedRL],
    "supernatant-out": [L, R, launder.outletRL], "thickened-out": [R, R, F] })), pickets: true,
    surfaces: { "thickened-out": "floor", "supernatant-out": "east" } }),
};

export const CONSTRUCTION_DEFAULTS = Object.freeze(Object.fromEntries(Object.keys(layouts)
  .map((kind) => [kind, Object.freeze({ wallM: 0.3, slabM: 0.4 })])));

/** Sizes a construction starts from, where the outline's own would be wrong for one. */
export const CONSTRUCTION_SIZES = INLET_SIZES;

/** What can be set about one structure's construction beside its walls and slab. */
const OPTIONS = Object.freeze({ "primary-clarifier": CLARIFIER_OPTIONS });

/** Counts that follow from the size here, and so cannot also be given. */
export const DERIVED_PARAMETERS = ["diffuserRows", "diffusersPerRow", "carrierRows", "carrierColumns", "tubeRows", "flightMarkers", "baffleCount",
  "baffleEndOpeningFraction", "picketCount", "feedwellDiameterFraction", "tubeInclinationDeg", "scraperArms", "screenBars", "discCount"];

/** Resolves the layout for a structure's sizes and water, or null when none was asked for. */
export function createConstruction(kind, options, { geometry, water, parameters, given = {} }) {
  if (options === undefined || options === null || options === false) return null;
  const defaults = Object.hasOwn(CONSTRUCTION_DEFAULTS, kind) ? CONSTRUCTION_DEFAULTS[kind] : null;
  if (!defaults) throw new RangeError(`No construction layout for ${kind}`);
  const supplied = options === true ? {} : options;
  if (typeof supplied !== "object") throw new TypeError("Construction must be true or an object");
  for (const key of Object.keys(supplied)) if (!Object.hasOwn(defaults, key) && !OPTIONS[kind]?.includes(key)) throw new RangeError(`Unknown construction field ${key}`);
  const { wallM, slabM } = { ...defaults, ...supplied };
  for (const [key, value] of Object.entries({ wallM, slabM })) {
    if (!Number.isFinite(value) || value <= 0) throw new RangeError(`${key} must be positive`);
  }
  for (const key of DERIVED_PARAMETERS) if (key in given) throw new RangeError(`${key} follows from the size in a construction`);
  const { lengthM: L, widthM: W, depthM: D, floorRL: F, wallTopRL: T } = geometry;
  const { ports, ...layout } = layouts[kind]({ L, W, D, F, T, WL: water.wlRL, water, parameters, built: supplied });
  const cuts = layout.row?.cuts ?? (layout.across && { "B-B": { perpendicular: layout.across, points: [[layout.across, 0], [layout.across, W]] } });
  if (layout.row && F + PUMP.standM + PUMP.heightM >= T - 0.35) throw new RangeError("Structure is too shallow for its pumps and pipes");
  for (const [id, [,, z]] of Object.entries(ports)) if (z < F - eps || z > T) throw new RangeError(`Structure is too shallow for ${id}`);
  const pumps = layout.row?.ys.map((y) => [layout.row.x, y, F + PUMP.standM]);
  const bores = Object.fromEntries(Object.keys(ports).map((id) => [id, BORES[id] ?? BORES.normal]));
  if (layout.launder) bores[Object.keys(ports).find((id) => Math.abs(ports[id][0] - L) < eps)] = layout.launder.boreM;
  return { wallM, slabM, status: "assumed-illustrative", ...layout, bores: { ...bores, ...layout.bores }, pipe: PIPE, portAnchors: ports,
    ...(cuts && { cuts }), ...(pumps && { pump: PUMP, pumps }), overheadM: layout.overheadM ?? (layout.mixer || layout.feedwell ? DECK + DRIVE : 0),
    mounts: { ...(layout.mixer && { mixer: layout.mixer }), ...(layout.feedwell && { mixer: [L / 2, W / 2, F + 0.35] }),
      ...(layout.launder && { weir: [L - LAUNDER.widthM, W / 2, water.wlRL] }),
      ...(layout.air && { "diffuser-grid": [L / 2, W / 2, F + 0.25] }), ...layout.mounts } };
}

/** The floor of a construction that is no plain pit: its level at a point, and where along a cut it bends. */
export function constructionFloor({ radial, points }, [cx, cy]) {
  const table = radial ?? points;
  const read = (u) => {
    const i = Math.max(1, table.findIndex(([v]) => v >= u - eps));
    const [[a, za], [b, zb]] = [table[i - 1], table[i]];
    return za + (zb - za) * clamp((u - a) / (b - a), 0, 1);
  };
  return radial
    ? { floorAt: (x, y) => read(Math.min(cx, Math.hypot(x - cx, y - cy))), bends: (axis, at = cx) => radial.filter(([r]) => r >= Math.abs(at - cx)).flatMap(([r]) => [-1, 1].map((side) => cx + side * Math.sqrt(r * r - (at - cx) ** 2))) }
    : { floorAt: (x) => read(x), bends: (axis) => axis === 0 ? points.map(([x]) => x) : [] };
}

/**
 * Every part inside the structure, at its own size. `sectionOnly` and `planOnly` say where a part is drawn, and `reach` how
 * far to both sides of its line a part goes that is drawn as one, so that a cut anywhere through it still finds it.
 */
export function constructionParts(model, floorAt, { box, cylinder, line, slope, add }) {
  const { construction: c, components, ports, water, geometry: { lengthM: L, widthM: W, floorRL: F, wallTopRL: T } } = model;
  const mid = W / 2, WL = water.wlRL ?? water.currentRL, t = c.wallM;
  const port = (id) => ports.find((entry) => entry.id === id)?.anchorM;
  /** Outlines put in their place, and turned or resized on the way. */
  const moved = (shapes, u, v, to = (point) => point, size = 1) => shapes.map((one) => one.points
    ? { ...one, points: one.points.map(to).map(([a, b]) => [a + u, b + v]) }
    : { ...one, centre: [to(one.centre)[0] + u, to(one.centre)[1] + v], radius: one.radius * size });
  const drive = (x, along) => {
    const deck = along ? [[-t, mid - 0.5], [L + t, mid + 0.5]] : [[x - 0.5, -t], [x + 0.5, W + t]];
    const top = T + DECK, { along: side, end, plan } = MIXER_SHAPES.drive;
    box("access-bridge", [...deck[0], T], [...deck[1], top]);
    // The motor lies along the bridge.
    cylinder("central-drive", x, mid, top, top + DRIVE, 0.25, { outline: along
      ? { elevation: moved(side, x, top), end: moved(end, mid, top), plan: moved(plan, x, mid) }
      : { elevation: moved(end, x, top), end: moved(side, mid, top), plan: moved(plan, x, mid, ([a, b]) => [-b, a]) } });
  };

  inletParts(model, { box, cylinder, line, add, moved, drive });
  if (c.pumps) {
    // Each is the pump of the equipment sheets, as outlines, with an envelope round it for what must stay clear.
    const r = c.pipe.riserM / 2, header = port("pumped-out");
    const pumps = components.filter(({ sourceSymbolId }) => sourceSymbolId === "pump-submersible");
    const outline = (name, x, y) => Object.fromEntries(Object.entries({ plan: [x, y], elevation: [x, F], end: [y, F] }).map(([view, [u, v]]) =>
      [view, moved(PUMP_OUTLINE[view].filter(({ id }) => id === name), u, v)]));
    const risers = pumps.map(({ id: partId, mountM: [x, y, z] }) => {
      const riser = x + PUMP.riserOffsetM;
      cylinder("submersible-pump", x, y, z, z + PUMP.voluteM, PUMP.radiusM, { partId, outline: outline("casing", x, y) });
      cylinder("pump-motor", x, y, z + PUMP.voluteM, z + PUMP.heightM, PUMP.motorRadiusM, { partId, outline: outline("motor", x, y) });
      box("pump-foot", [x + PUMP.radiusM, y - 0.15, F], [riser + 0.15, y + 0.15, F + PUMP.elbowTopM], false, partId, { outline: outline("foot", x, y) });
      cylinder("pump-riser", riser, y, F + PUMP.elbowTopM, header[2] - r, r, { partId });
      return [riser, y];
    });
    const [xs, ys] = [0, 1].map((k) => risers.map((at) => at[k])), end = Math.max(...xs) + r;
    box("discharge-header", [Math.min(...xs) - r, Math.min(...ys, header[1]) - r, header[2] - r], [end, Math.max(...ys, header[1]) + r, header[2] + r]);
    box("discharge-pipe", [end, header[1] - r, header[2] - r], [L, header[1] + r, header[2] + r]);
  }
  if (c.mixer) {
    const { id: partId, mountM: [x, y, z] } = components.find(({ sourceSymbolId }) => sourceSymbolId === "mixer");
    drive(x, false);
    // The impeller is smaller only where the tank is too narrow for it.
    const { shaftM, impellerM, halfHeightM: h } = MIXER_ENVELOPE, radius = Math.min(impellerM, mid - 0.3), size = radius / impellerM;
    const { side, plan } = MIXER_SHAPES.impeller, beside = (u) => moved(side, u, z, ([a, b]) => [a * size, b]);
    cylinder("mixer-shaft", x, y, z + h, T, shaftM, { partId });
    cylinder("mixer-impeller", x, y, z - h, z + h, radius, { partId, outline: { elevation: beside(x), end: beside(y),
      plan: moved(plan, x, y, ([a, b]) => [a * size, b * size], size).map((one) => ({ ...one, role: "hidden" })) } });
  }
  if (c.air) {
    // One drop pipe on the cut feeds the header along the floor. Its branches carry the rows.
    const z = F + 0.25, [x0,, top] = port("air-in"), r = c.bores["air-in"];
    const xs = diffusersAlong(c.screenX ?? L), rows = lanes(DIFFUSER.pitchM, mid, 0.6);
    box("air-main", [x0 - r, mid + r, top - r], [x0 + r, W, top + r]);
    cylinder("air-drop", x0, mid, z + 0.1, top + r, r);
    if (rows.length > 1) box("air-manifold", [x0 - r, rows[0], z], [x0 + r, rows.at(-1), z + 0.1], false, undefined, { planOnly: true });
    for (const y of rows) {
      box("diffuser-header", [x0 - r, y - 0.05, z], [xs.at(-1) + 0.2, y + 0.05, z + 0.1]);
      for (const x of xs) cylinder("diffuser", x, y, z + 0.1, z + 0.2, DIFFUSER.radiusM);
    }
  }
  if (c.screenX) {
    const x = c.screenX, top = Math.min(T, WL + 0.2);
    box("carrier-screen", [x, 0, F], [x + 0.1, W, top]);
    for (const z of every(0.3, F + 0.3, top - 0.1)) { line("screen-bar", [[x, mid, z], [x + 0.1, mid, z]], { sectionOnly: true, only: 0, reach: [0, W] }); box("screen-bar", [x, 0, z], [x + 0.02, W, z + 0.01], false, undefined, { sectionOnly: true, only: 1 }); }
    // Carriers are a texture for the volume they move in, not a number of them.
    const xs = every(1, 1.1, x - 0.3), dots = (points, options) => points.forEach((at) => add({ id: "carrier", type: "dot", at, radius: 0.06, ...options }));
    const shifted = (i) => xs.map((u) => u + (i % 2) * 0.5).filter((u) => u < x - 0.2);
    dots(every(0.7, F + 0.9, WL - 0.25).flatMap((z, i) => shifted(i).map((u) => [u, mid, z])), { sectionOnly: true, only: 0 });
    dots(every(0.7, F + 0.9, WL - 0.25).flatMap((z, i) => lanes(1, mid + (i % 2) * 0.5, 0.3).filter((v) => v < W - 0.2).map((v) => [c.across, v, z])), { sectionOnly: true, only: 1, until: x });
    dots(lanes(0.8, mid, 0.4).flatMap((y, i) => shifted(i).map((u) => [u, y, WL])), { planOnly: true });
  }
  if (c.decanter && model.decanter.id === "decanter-floating") {
    // The arm is as long as it must be for a decanter that was put somewhere else.
    const [hx, hz] = c.decanter.hinge, up = (level) => level - DECANT.belowWaterM, moves = Math.abs(model.decanter.xM - c.decanterX) > eps;
    const y = moves ? model.decanter.yM : mid, armM = moves ? Math.hypot(hx - model.decanter.xM, up(water.currentRL) - hz) : c.decanter.armM;
    const { tubeM, floatM, floatUpM, pipeM } = DECANT, half = Math.min(DECANT.spanM / 2, y - 0.3, W - y - 0.3);
    const block = (id, lo, hi, elevation, options) => box(id, lo, hi, false, undefined, { ...options, outline: { elevation,
      end: [{ type: "path", closed: true, points: [[lo[1], lo[2]], [hi[1], lo[2]], [hi[1], hi[2]], [lo[1], hi[2]]] }],
      // The float covers the tube from above.
      plan: id === "draw-tube" ? [] : [{ type: "path", closed: true, points: [[lo[0], lo[1]], [hi[0], lo[1]], [hi[0], hi[1]], [lo[0], hi[1]]] }] } });
    const at = (level, role) => {
      const z = up(level), rise = z - hz, run = Math.sqrt(Math.max(0, armM ** 2 - rise ** 2)), x = hx - run, looks = role && { role }, options = role ? { sectionOnly: true, only: 0 } : {};
      const [c1, s1] = [run / armM, rise / armM], off = (along, side) => [hx - along * c1 + side * s1, hz + along * s1 + side * c1];
      const name = (id) => role ? "decanter-low" : id;
      for (const [id, v, r, wide] of [["float", z + floatUpM, floatM, half], ["draw-tube", z, tubeM, half + 0.06]]) {
        block(name(id), [x - r, y - wide, v - r], [x + r, y + wide, v + r], [{ type: "circle", centre: [x, v], radius: r, ...looks }], options);
      }
      block(name("decanter-arm"), [x + floatM, y - pipeM, hz - pipeM], [hx, y + pipeM, z + pipeM],
        [{ type: "path", closed: true, points: [off(0.2, pipeM), off(armM - tubeM, pipeM), off(armM - tubeM, -pipeM), off(0.2, -pipeM)], ...looks }], options);
      return off;
    };
    const off = at(water.currentRL);
    if (water.currentRL - water.bwlRL > 0.05) at(water.bwlRL, "hidden");
    // The hose at the hinge, and the pipe from there through the wall.
    line("decanter-hose", [[hx + 0.2, y, hz + pipeM], [off(0.2, pipeM)[0], y, off(0.2, pipeM)[1]]], { sectionOnly: true, only: 0, reach: [y - pipeM, y + pipeM] });
    line("decanter-hose", [[hx + 0.2, y, hz - pipeM], [off(0.2, -pipeM)[0], y, off(0.2, -pipeM)[1]]], { sectionOnly: true, only: 0, reach: [y - pipeM, y + pipeM] });
    box("decanter-pipe", [hx + 0.2, y - pipeM, hz - pipeM], [L, y + pipeM, hz + pipeM]);
    box("decanter-stand", [hx + 0.4, y - 0.04, F], [hx + 0.46, y + 0.04, hz - pipeM]);
  }
  if (c.chain) {
    // The chain runs along the floor, and so falls with it.
    const [x0, x1, z0, fall] = c.chain, level = (x) => z0 + fall * (x - x0), r = FLIGHT.sprocketM, { lowM, highM, thickM, wallGapM: gap, chainFromWallM } = FLIGHT, sides = [chainFromWallM, W - chainFromWallM];
    for (const x of [x0, x1]) {
      const z = level(x);
      add({ id: "sprocket", type: "drum", x, z, y0: gap, y1: W - gap, radius: r, sectionOnly: true, only: 0 });
      add({ id: "sprocket-shaft", type: "drum", x, z, y0: 0, y1: W, radius: FLIGHT.shaftM });
      for (const y of sides) add({ id: "sprocket", type: "drum", x, z, y0: y - 0.03, y1: y + 0.03, radius: r, only: 1 });
    }
    for (const dz of [-r, r]) {
      line("chain-flight", [[x0, mid, z0 + dz], [x1, mid, level(x1) + dz]], { sectionOnly: true, only: 0, reach: [gap, W - gap] });
      for (const y of sides) box("chain-flight", [x0, y - 0.03, z0 + dz - 0.02], [x1, y + 0.03, level(x1) + dz + 0.02], false, undefined, { sectionOnly: true, only: 1, ...(fall && { fall }) });
    }
    for (const y of sides) line("chain-flight", [[x0, y, z0], [x1, y, level(x1)]], { planOnly: true });
    // The flights hang outside the chains: under them on the way to the hopper, and over them on the way back.
    const put = (x, low, high, run) => box("scraper-flight", [x, gap, low], [x + thickM, W - gap, high], false, undefined, fall ? { run } : {});
    for (const x of every(FLIGHT.pitchM, x0 + 0.5, x1 - 0.3)) {
      const floor = level(x + thickM) - FLIGHT.axleM, back = x + FLIGHT.pitchM / 2, over = level(back) + FLIGHT.axleM;
      put(x, floor + lowM, floor + highM, "out");
      if (back < x1 - 0.1) put(back, over - highM, over - lowM, "back");
    }
    // Scum passes over the inlet baffle, and the one at the outlet holds it back (SEW-2013-A:5.7.4.2.7).
    box("inlet-baffle", [0.7, 0, WL - 0.625], [0.78, W, WL - 0.025]);
    scumParts(model, { box, add });
    for (const { id: partId, min, max } of c.launders?.parts ?? []) box("outlet-launder", min, max, false, partId);
  }
  if (c.tubes) {
    const { top, heightM } = c.tubes, run = heightM / Math.tan(Math.PI / 3);
    const xs = every(0.3, 0.3, L - LAUNDER.widthM - 0.2 - run), low = top - heightM;
    for (const [i, x] of xs.entries()) {
      const end = i === 0 || i === xs.length - 1;
      slope(end ? "tube-pack-end" : "inclined-tubes", [[x, 0.1, low], [x, W - 0.1, low], [x + run, W - 0.1, top], [x + run, 0.1, top]], { sectionOnly: true, only: 0 });
      line("tube-tops", [[x + run, 0.1, top], [x + run, W - 0.1, top]], { planOnly: true });
    }
    for (const [z, dx] of [[low, 0], [top, run]]) line("tube-pack-end", [[xs[0] + dx, mid, z], [xs.at(-1) + dx, mid, z]], { sectionOnly: true, only: 0, reach: [0.1, W - 0.1] });
    // Across, the pack is a row of cells, however far along it is cut.
    const cells = Math.max(1, Math.round((W - 0.2) / 0.3)), cell = (W - 0.2) / cells;
    for (let i = 0; i < cells; i++) box("inclined-tubes", [xs[0], 0.1 + i * cell, low], [xs.at(-1) + run, 0.1 + (i + 1) * cell, top], false, undefined, { sectionOnly: true, only: 1 });
    box("tube-pack-end", [xs[0], 0.1, low], [xs.at(-1) + run, W - 0.1, top], false, undefined, { sectionOnly: true, only: 1 });
    for (const y of [0.1, W - 0.1]) line("tube-tops", [[xs[0] + run, y, top], [xs.at(-1) + run, y, top]], { planOnly: true });
  }
  if (c.baffles) {
    const g = c.gapM, half = BAFFLE / 2, z = F + 0.5;
    const route = [[0, mid, z]];
    for (const [i, x] of c.baffles.entries()) {
      box("contact-baffle", [x - half, i % 2 ? 0 : g, F], [x + half, i % 2 ? W - g : W, Math.min(T, WL + 0.3)]);
      const between = (x + (c.baffles[i - 1] ?? 0)) / 2, y = i % 2 ? W - g / 2 : g / 2;
      route.push([between, route.at(-1)[1], z], [between, y, z]);
    }
    const last = (c.baffles.at(-1) + L - LAUNDER.widthM) / 2;
    route.push([last, route.at(-1)[1], z], [last, mid, z], [L - LAUNDER.widthM, mid, z]);
    line("serpentine-route", route, { planOnly: true });
  }
  if (c.floor?.points) for (const [i, [x]] of c.floor.points.slice(1, -1).entries()) {
    line(i % 3 === 2 ? "sump-rim" : "hopper-bottom", [[x, 0, F], [x, W, F]], { planOnly: true });
  }
  if (c.floor?.radial) {
    const R = L / 2, { radiusM, bottomRL } = c.feedwell;
    for (const [r] of c.floor.radial.slice(1, -1)) cylinder(r > 0.5 ? "sump-rim" : "hopper-bottom", R, R, F, T, r, { planOnly: true });
    drive(R, true);
    cylinder("feedwell", R, R, bottomRL, Math.min(T, WL + 0.15), radiusM, { hollow: true });
    cylinder("scraper-shaft", R, R, F + 0.3, T, 0.08);
    const inlet = ports.find(({ surface }) => surface === "west"), b = c.bores[inlet.id];
    box("feed-pipe", [0, R - b, inlet.anchorM[2] - b], [R - radiusM, R + b, inlet.anchorM[2] + b]);
    const roof = Math.min(bottomRL, inlet.anchorM[2] - b) - 0.1, lip = R - LAUNDER.widthM;
    for (const side of [-1, 1]) {
      // The arms reach the wall under the launder, so that no sludge is left behind there.
      const { end, from, ploughs, low, high, posts } = scraperArm(R, (r) => floorAt(R + r, R), side > 0, roof);
      const at = (r, z, y = 0) => [R + side * r, R + side * y, z], section = { sectionOnly: true, only: 0, reach: [R - ARM.halfWidthM, R + ARM.halfWidthM] }, s0 = ARM.shaftM;
      line("scraper-arm", [at(s0, low(from)), at(from, low(from)), at(end, low(end))], section);
      line("scraper-arm", [at(s0, high(s0)), at(end, high(end))], section);
      for (const [i, r] of posts.entries()) {
        line("scraper-arm", [at(r, low(r)), at(r, high(r))], section);
        if (posts[i + 1]) line("scraper-arm", [at(r, high(r)), at(posts[i + 1], low(posts[i + 1]))], section);
      }
      // From the end, an arm is as wide as its truss. The ploughs hang under it.
      box("scraper-arm", side < 0 ? [R - end, R - ARM.halfWidthM, low(from)] : [R + s0, R - ARM.halfWidthM, low(from)],
        side < 0 ? [R - s0, R + ARM.halfWidthM, high(s0)] : [R + end, R + ARM.halfWidthM, high(s0)], false, undefined, { sectionOnly: true, only: 1 });
      // The bridge covers them from above. They are left off where the launder covers them too.
      for (const y of [-ARM.halfWidthM, ARM.halfWidthM]) line("scraper-arm", [at(s0 * 2, low(from), y), at(lip, low(from), y)], { planOnly: true, role: "hidden" });
      for (const r of ploughs) {
        const h = ARM.clearsM / 2, z = (u, up) => floorAt(R + Math.max(u, from), R) + up;
        slope("scraper-blade", [[r - h, ARM.gapM], [r + h, ARM.gapM], [r + h, ARM.gapM + ARM.heightM], [r - h, ARM.gapM + ARM.heightM]].map(([u, up]) => at(u, z(u, up))), section);
        if (r + h < lip) line("scraper-blade", [at(r - h, low(from), h), at(r + h, low(from), -h)], { planOnly: true, role: "hidden" });
      }
      if (c.pickets) for (const r of every(0.5, 1, end - 0.1)) {
        const top = Math.min(high(r) + 1, roof);
        if (top > high(r) + 0.1) line("thickener-picket", [at(r, high(r)), at(r, top)], section);
      }
    }
  }
}

const primary = new Set(["submersible-pump", "pump-motor", "mixer-impeller", "central-drive", "access-bridge", "feedwell", "carrier-screen",
  "inlet-baffle", "scum-baffle", "scum-pipe", "tube-pack-end", "float", "draw-tube", "decanter-arm", "swing-intake", "sprocket",
  "weir-plate", "stilling-baffle", "gate-leaf", "screen-frame", "screen-rack", "screen-drive", "screenings-chute", "screenings-conveyor", "rake-arm", "filter-disc", "filtrate-header", "wall-baffle", "fill-pipe"]);
const roles = { "decanter-low": "hidden", "serpentine-route": "transfer" };
/** The Plotter role of a part that is not cut. */
export const partRole = ({ id, role, beyond }) => role ?? roles[id] ?? (!beyond && primary.has(id) ? "primary" : "secondary");

const path = (id, role, points, closed = false) => ({ id, type: "path", role, points, closed });
const circle = (id, role, centre, radius) => ({ id, type: "circle", role, centre, radius });

/** The part of a line of points between two places along it. */
function between(points, a, b) {
  const at = (u) => {
    const i = Math.max(1, points.findIndex(([v]) => v >= u - eps));
    const [[u0, z0], [u1, z1]] = [points[i - 1], points[i]];
    return [u, z0 + (z1 - z0) * (u - u0) / (u1 - u0)];
  };
  return [at(a), ...points.filter(([u]) => u > a + eps && u < b - eps), at(b)];
}

/** The underside of a slab as thick everywhere as `s`, below a floor that bends. It runs level under the walls. */
function underside(floor, s, t) {
  const sides = floor.slice(1).map(([b, zb], i) => {
    const [a, za] = floor[i], m = (zb - za) / (b - a);
    return { m, c: za - m * a - s * Math.hypot(1, m) };
  });
  const [first, last] = [sides[0], sides.at(-1)], end = floor.at(-1)[0];
  const corners = sides.slice(1).map((side, i) => {
    const u = (sides[i].c - side.c) / (side.m - sides[i].m);
    return [u, side.m * u + side.c];
  });
  return [[-t, first.c], [0, first.c], ...corners, [end, last.m * end + last.c], [end + t, last.m * end + last.c]];
}

/** Where a vertical cut goes through the walls: their inner faces and their outer ones. A round tank is narrower off its middle. */
export function wallsAt({ construction: { wallM: t }, geometry: { lengthM: L, widthM: W, shape } }, axis, at) {
  if (shape !== "circular") return { lo: 0, hi: [L, W][axis], outLo: -t, outHi: [L, W][axis] + t };
  const R = L / 2, half = (r) => Math.sqrt(Math.max(0, r * r - (at - R) ** 2));
  return { lo: R - half(R), hi: R + half(R), outLo: R - half(R + t), outHi: R + half(R + t) };
}

/** A line of points without those in the middle of a straight run, which would only repeat it. */
const corners = (line) => line.filter(([u, z], i) => i === 0 || Math.hypot(u - line[i - 1][0], z - line[i - 1][1]) > 1e-9).filter(([u, z], i, points) => i === 0 || i === points.length - 1 ||
  Math.abs((z - points[i - 1][1]) * (points[i + 1][0] - u) - (points[i + 1][1] - z) * (u - points[i - 1][0])) > 1e-9);

/**
 * The underside of the slab along a cut, from one outer face to the other. The slab is as thick as it is square to its own
 * surface, so where the floor also falls across the cut, more of it is cut than its thickness.
 */
export function soffitAt({ construction: c, civil, geometry: { lengthM: L, floorRL: F, shape } }, { axis, at, floor, walls: { lo, hi, outLo, outHi } }) {
  const s = c.slabM, t = c.wallM, flat = (z) => [[outLo, z], [outHi, z]], surface = corners(floor);
  if (c.benched) return flat(F - s);
  if (shape === "circular" && Math.abs(at - L / 2) > eps) {
    const R = L / 2, off = at - R, { radial } = c.floor;
    const across = underside([...radial.slice(1).reverse().map(([r, z]) => [R - r, z]), ...radial.slice(1).map(([r, z]) => [R + r, z])], s, t);
    const z = (u) => between(across, R + Math.min(R + t, Math.hypot(u - R, off)), R + R + t)[0][1];
    const bends = across.map(([u]) => Math.abs(u - R)).filter((r) => r > Math.abs(off)).flatMap((r) => [-1, 1].map((side) => R + side * Math.sqrt(r * r - off * off)));
    const us = [outLo, ...bends, ...Array.from({ length: 63 }, (_, i) => outLo + (outHi - outLo) * (i + 1) / 64), outHi];
    return corners([...new Set(us)].filter((u) => u >= outLo && u <= outHi).sort((a, b) => a - b).map((u) => [u, z(u)]));
  }
  if (axis === 1 && c.floor?.points) return flat(between(underside(c.floor.points, s, t), at, L + t)[0][1]);
  const { pit } = civil;
  if (c.hopper?.custom || c.levels?.floorSlope) return corners(clarifierSoffit({ construction: c, civil, geometry: { floorRL: F } }, { axis, at, walls: { lo, hi, outLo, outHi } }));
  if (!pit) return underside(surface, s, t);
  // Each side of a hopper is moved out by the slab's thickness, and so are its bottom and the floor round it.
  const orth = 1 - axis, side = (v, k) => [[pit.bounds[k] - v, pit.bounds[k] - pit.rim[k]], [v - pit.bounds[k + 2], pit.rim[k + 2] - pit.bounds[k + 2]]]
    .filter(([, run]) => run > eps).map(([past, run]) => pit.rise * past / run - s * Math.hypot(1, pit.rise / run));
  if (at >= pit.bounds[orth] && at <= pit.bounds[orth + 2]) return underside(surface, s, t);
  const bottom = Math.max(-s, ...side(at, orth)), z = (u) => F + Math.min(pit.rise - s, Math.max(bottom, ...side(Math.min(hi, Math.max(lo, u)), axis)));
  const bends = [pit.bounds[axis], pit.bounds[axis + 2]].flatMap((edge, i) => {
    const run = Math.abs(edge - pit.rim[axis + 2 * i]), drop = s * Math.hypot(1, pit.rise / run);
    return run > eps ? [bottom, pit.rise - s].map((level) => edge + (i ? 1 : -1) * (level + drop) * run / pit.rise) : [];
  });
  return corners([...new Set([outLo, lo, ...bends, hi, outHi])].filter((u) => u >= outLo && u <= outHi).sort((a, b) => a - b).map((u) => [u, z(u)]));
}

/** How high the benching in the corners stands over the floor, outside the circle that the scraper sweeps. */
const benchingAt = ({ centre: [x, y], radius, slope, highM, end, but: [x0, y0, x1, y1] }, u, v) =>
  u > end || u > x0 && u < x1 && v > y0 && v < y1 ? 0 : Math.min(highM, Math.max(0, Math.hypot(u - x, v - y) - radius) * slope);
function cornerBenching(corners, { axis, at, surface, lo, hi }) {
  const { centre, radius, end, but } = corners, off = at - centre[1 - axis], half = Math.sqrt(Math.max(0, radius ** 2 - off ** 2));
  const us = [...surface.map(([u]) => u), centre[axis] - half, centre[axis] + half, ...(axis ? [but[1], but[3]] : [end, but[0], but[2]]).flatMap((u) => [u - 1e-6, u, u + 1e-6]), ...Array.from({ length: 49 }, (_, i) => lo + (hi - lo) * i / 48)];
  // It never fills the pocket that the grit is swept into, nor the outlet channel.
  return [...new Set(us)].filter((u) => u >= lo && u <= hi).sort((a, b) => a - b).map((u) =>
    [u, between(surface, u, hi)[0][1] + (axis === 0 ? benchingAt(corners, u, at) : benchingAt(corners, at, u))]);
}
/** The benching as rings: each run of the bed that stands over the floor, closed along the floor. */
function cornerRings(bed, surface) {
  const runs = [], end = surface.at(-1)[0], flat = (u) => between(surface, u, end)[0][1];
  let run = null;
  for (const [i, [u, z]] of bed.entries()) {
    if (z > flat(u) + 1e-6) { if (!run) runs.push(run = i ? [[bed[i - 1][0], flat(bed[i - 1][0])]] : []); run.push([u, z]); } else if (run) { run.push([u, z]); run = null; }
  }
  return runs.map((points) => [...points, [points.at(-1)[0], flat(points.at(-1)[0])], [points[0][0], flat(points[0][0])]]);
}

/** The floor pipes: where each is, and how wide. */
export const floorPipes = ({ construction: c, ports }) => ports.filter(({ surface }) => surface === "floor")
  .flatMap(({ id, anchorM: [x, y] }) => (c.drains ?? [x]).map((u) => ({ at: [u, y], b: c.bores[id] })))
  .filter(({ at }, i, all) => all.findIndex((other) => Math.hypot(other.at[0] - at[0], other.at[1] - at[1]) < eps) === i);

/** Whether a part belongs to the structure itself, and not to the equipment in it. */
export const isBuilt = ({ id }) => ["sump-rim", "hopper-bottom", "corner-benching"].includes(id);

/** Walls that stand inside the structure and are part of it. */
export const isInnerWall = ({ id }) => id === "contact-baffle" || id === "cross-wall";

/** Ports that are an opening or a pipe through the concrete. At an open end the channel goes on, and some things go over the wall. */
export const wallPorts = ({ construction: c, ports }) => ports.filter(({ id, surface }) => !c.open?.includes(surface) && !c.over?.[id]);

/** Parts that a cut face stands for, so that they are not drawn a second time. */
export const isCut = ({ id }) => ["section-shell", "footprint", "contact-baffle", "cross-wall", "decanter-intake", "outlet-launder"].includes(id);

/** The part of a ring on one side of a straight line: where `off` of a point is not negative. */
function clipped(ring, off) {
  return ring.flatMap((b, i) => {
    const a = ring[(i + ring.length - 1) % ring.length], [p, q] = [off(a), off(b)];
    const edge = p * q < 0 ? [a.map((v, k) => v + (b[k] - v) * p / (p - q))] : [];
    return q >= 0 ? [...edge, b] : edge;
  });
}

/**
 * What a cut plane goes through. `materials` are regions to hatch, each a list of rings read by the even-odd rule.
 * `primitives` hold the cut faces, the joints inside them, and the pipes through them. `wet` is the water's outline,
 * and `dry` where along a section its surface is interrupted.
 */
export function constructionCut(model, { plan, axis, at, planeAt, floor }) {
  const { construction: c, civil, water, geometry: { lengthM: L, widthM: W, floorRL: F, wallTopRL: T, shape } } = model, ports = wallPorts(model);
  const { wallM: t, slabM: s, bores, launder } = c, out = t + PIPE.projectionM, isRound = shape === "circular";
  const baffles = civil.primitives.filter(isInnerWall);
  const materials = [], primitives = [];
  const solid = (points, closed = true) => {
    materials.push({ id: "structure", rings: [points] });
    primitives.push(path("internal-concrete", "section", points, closed));
  };
  if (plan) {
    const R = L / 2, lip = launder && L - launder.widthM;
    const ring = (r) => Array.from({ length: 120 }, (_, i) => [R + r * Math.cos(i * Math.PI / 60), R + r * Math.sin(i * Math.PI / 60)]);
    const outer = isRound ? ring(R + t) : [[-t, -t], [L + t, -t], [L + t, W + t], [-t, W + t]];
    const inner = isRound ? ring(R) : [[0, 0], [L, 0], [L, W], [0, W]];
    if (c.open) {
      // Two walls, and the channel goes on past both ends of what is drawn.
      for (const [y0, y1] of [[-t, 0], [W, W + t]]) {
        materials.push({ id: "structure", rings: [[[-t, y0], [L + t, y0], [L + t, y1], [-t, y1]]] });
        for (const y of [y0, y1]) primitives.push(path(y === y0 === (y0 < 0) ? "wall-outside" : "footprint", "section", [[-t, y], [L + t, y]]));
      }
      for (const x of [-t, L + t]) primitives.push(path("break-line", "secondary", brokenOff([x, -t - 0.15], [x, W + t + 0.15], 0.08)));
    } else {
      materials.push({ id: "structure", rings: [outer, inner] });
      primitives.push(...isRound ? [circle("wall-outside", "section", [R, R], R + t), circle("footprint", "section", [R, R], R)]
        : [path("wall-outside", "section", outer, true), path("footprint", "section", inner, true)]);
    }
    if (c.launders) {
      const drawn = launderPlan(c, [lip, lip + launder.thicknessM], W);
      primitives.push(...drawn.channel.map(({ points }) => path("launder", "secondary", points)), ...drawn.launders.map(({ partId, points }) => ({ ...path("outlet-launder", "primary", points), partId })));
    } else if (launder) for (const u of [lip, lip + launder.thicknessM]) primitives.push(isRound ? circle("launder", "secondary", [R, R], u - R)
      : path("launder", "secondary", [[u, 0], [u, W]]));
    for (const { id, min, max } of baffles) {
      const ring = [[min[0], min[1]], [max[0], min[1]], [max[0], max[1]], [min[0], max[1]]];
      // The plan looks down on a wall that ends below the others.
      if (id === "cross-wall" && max[2] < T - eps) primitives.push(path("internal-concrete", "secondary", ring, true));
      else solid(ring);
    }
    // The pipes are at other levels than the walls are cut at, so they are hidden inside them.
    const normals = { west: [-1, 0], east: [1, 0], south: [0, -1], north: [0, 1] };
    for (const { id, surface, anchorM: [x, y] } of ports) {
      const b = bores[id];
      if (surface === "floor") {
        for (const u of c.drains ?? [x]) primitives.push(circle("floor-pipe", "secondary", [u, y], b));
        continue;
      }
      const [dx, dy] = normals[surface];
      for (const side of [-b, b]) {
        const point = (far) => [x + dx * far + dy * side, y + dy * far + dx * side];
        primitives.push(path("wall-pipe", "hidden", [point(0), point(t)]), path("wall-pipe", "secondary", [point(t), point(out)]));
      }
    }
    return { materials, primitives, dry: [], wet: inner };
  }
  const { lo, hi, outLo, outHi } = wallsAt(model, axis, at), walls = { lo, hi, outLo, outHi }, extent = [L, W][axis], orth = 1 - axis;
  // Half of a pipe's opening where the cut goes through it, and nothing where it goes past.
  const half = (b, v, u) => Math.sqrt(Math.max(0, b * b - (v - planeAt(u)) ** 2));
  const holes = (side) => ports.filter((port) => port.surface === side).map(({ id, anchorM }) => ({ z: anchorM[2], b: half(bores[id], anchorM[orth], anchorM[axis]) }))
    .filter(({ b }) => b > 1e-3).map(({ z, b }) => [z - b, z + b]).sort((a, b) => a[0] - b[0]);
  const wall = axis === 0 && c.crossWall, isOpen = c.open && axis === 0;
  const surface = wall ? [...between(corners(floor), lo, wall.x0), ...between(corners(floor), wall.x1, hi)] : corners(floor);
  const [left, right] = isOpen ? [surface[0], surface.at(-1)].map(([, z]) => [[z, T]]) : [["west", "south"], ["east", "north"]].map((side) => holes(side[axis]));
  const drains = floorPipes(model).map(({ at: spot, b }) => ({ u: spot[axis], b: half(b, spot[orth], spot[axis]) })).filter(({ b }) => b > 1e-3).sort((a, b) => a.u - b.u);
  const low = F - s, soffit = soffitAt(model, { axis, at, floor, walls }), slabTop = c.benched ? [[lo, F], [hi, F]] : surface;

  // The slab and the walls on it are one piece, or several with the floor pipes between them.
  const cuts = [null, ...drains, null];
  const pieces = (top) => cuts.slice(1).map((end, i) => {
    const start = cuts[i], a = start ? start.u + start.b : lo, b = end ? end.u - end.b : hi;
    return [...between(top, a, b),
      ...(end ? [] : [[hi, right[0]?.[0] ?? T], [outHi, right[0]?.[0] ?? T]]),
      ...between(soffit, start ? a : outLo, end ? b : outHi).reverse(),
      ...(start ? [] : [[outLo, left[0]?.[0] ?? T], [lo, left[0]?.[0] ?? T]])];
  });
  const above = (list, u0, u1) => list.map(([, top], i) => [[u0, top], [u1, top], [u1, list[i + 1]?.[0] ?? T], [u0, list[i + 1]?.[0] ?? T]]);
  const upper = isOpen ? [] : [...above(left, outLo, lo), ...above(right, hi, outHi)];
  // A wall inside stands on the slab in one piece with it, so no edge is drawn between them.
  const under = wall ? surface.findIndex(([u]) => u === wall.x1) : 0;
  for (const points of [...pieces(surface), ...upper]) primitives.push(under && points.length > surface.length
    ? path("section-shell", "section", [...points.slice(under), ...points.slice(0, under)]) : path("section-shell", "section", points, true));
  materials.push({ id: "structure", rings: [...pieces(slabTop), ...upper] });
  if (c.benched) {
    // Benching is placed on the slab afterwards, up to where the floor comes down to it.
    const onSlab = ([, z]) => Math.abs(z - F) < eps;
    const foot = surface.findIndex(onSlab), last = surface.findLastIndex(onSlab);
    const benches = wall ? [[[wall.x0, F], ...surface.filter(([u]) => u <= wall.x0).slice(-2)], [[wall.x1, F], [extent, F], ...surface.filter(([u]) => u >= wall.x1).toReversed()]] : foot < 0 ? [[[extent, F], [0, F], ...surface]]
      : [[surface[foot], [0, F], ...surface.slice(0, foot)], [surface[last], [extent, F], ...surface.slice(last + 1).reverse()]];
    for (const ring of benches) {
      if (ring.length < 3) continue;
      materials.push({ id: "benching", rings: [ring] });
      primitives.push(path("construction-joint", "secondary", foot < 0
        ? [surface.at(-1), [extent, F], [0, F], surface[0]] : ring.slice(0, 3)));
    }
  }
  const pipe = (points) => primitives.push(path("wall-pipe", "secondary", points));
  // Inside the wall the pipe's edges are the edges of its opening, which the cut face already draws.
  if (isOpen) {
    for (const u of [outLo, outHi]) primitives.push(path("break-line", "secondary", brokenOff([u, low - 0.1], [u, T + 0.1], 0.08)));
    primitives.push(path("coping", "secondary", [[outLo, T], [outHi, T]]));
  } else {
    for (const z of left.flat()) pipe([[outLo, z], [-out, z]]);
    for (const z of right.flat()) pipe([[outHi, z], [extent + out, z]]);
  }
  for (const { u, b } of drains) for (const x of [u - b, u + b]) pipe([[x, low], [x, low - PIPE.belowM]]);

  const dry = [], level = water.wlRL ?? water.currentRL, WL = launder?.lipRL ?? level;
  // Benching fills the corners that a round scraper leaves, on top of the floor.
  const bed = c.corners ? cornerBenching(c.corners, { axis, at, surface, hi, lo }) : surface;
  if (c.corners) for (const ring of cornerRings(bed, surface)) {
    materials.push({ id: "benching", rings: [ring] });
    primitives.push(path("internal-concrete", "section", ring.slice(0, -2)));
  }
  const wet = isOpen ? [[outLo, level], [outLo, surface[0][1]], ...surface, [outHi, surface.at(-1)[1]], [outHi, level]] : [[lo, level], ...bed, [hi, level]];
  if (launder) {
    const { widthM: w, thicknessM: h, depthM: d } = launder, under = WL - d, R = L / 2;
    // How far the cut is from the lip's two faces, as half a chord in a round tank. Nothing where it is past them, in the channel.
    const chord = (r) => r > Math.abs(at - R) ? Math.sqrt(r * r - (at - R) ** 2) : null;
    const [inner, outer] = isRound ? [chord(R - w), chord(R - w + h)] : axis === 0 ? [L - w - R, L - w + h - R] : [at < L - w ? 0 : null, at < L - w + h ? W / 2 : null];
    const reach = c.launders && launderSection(model, { axis, at });
    if (reach) {
      materials.push(...reach.rings.map((ring) => ({ id: "structure", rings: [ring] })));
      primitives.push(...reach.lines.map(({ partId, points, closed }) => partId ? { ...path("outlet-launder", "section", points, closed), partId } : path("internal-concrete", "section", points)));
      if (axis === 0) { dry.push(reach.dry); wet.splice(-1, 1, ...reach.water); } else { dry.push(...reach.dry); wet.push(...reach.water); }
    } else if (inner !== null && (isRound || axis === 0)) for (const [wall, sign] of isRound ? [[lo, 1], [hi, -1]] : [[hi, -1]]) {
      const lip = R - sign * inner, back = R - sign * outer;
      solid([[wall, under], [lip, under], [lip, WL], [back, WL], [back, under + h], [wall, under + h]], false);
      dry.push([wall, lip].sort((a, b) => a - b));
      const edge = [[wall, under], [lip, under], [lip, level]];
      if (sign > 0) wet.splice(0, 1, ...edge.reverse());
      else wet.splice(-1, 1, ...edge);
    } else if (inner === null) {
      // The cut runs along the channel: its floor from wall to wall, and the lip where the cut still goes through it.
      const middle = (lo + hi) / 2, up = outer === null ? [] : [[middle + outer, under + h], [middle + outer, WL], [middle - outer, WL], [middle - outer, under + h]];
      const top = up.length && middle + outer > hi - eps ? lipTop(c, WL, [lo, hi]).reverse() : [[hi, under + h], ...up, [lo, under + h]];
      materials.push({ id: "structure", rings: [[[lo, under], [hi, under], ...top]] });
      primitives.push(path("internal-concrete", "section", [[lo, under], [hi, under]]), path("internal-concrete", "section", top));
      dry.push([lo, hi]);
      wet.splice(0, 1, [lo, under]);
      wet.splice(-1, 1, [hi, under]);
    }
  }
  const through = [];
  for (const { min, max, hole } of baffles) if (min[orth] <= at && max[orth] >= at) {
    const [a, b] = [min[axis], max[axis]];
    const open = hole && axis === 0 ? half(hole.radius, hole.y, a) : 0;
    if (open > 1e-3) {
      solid([[a, F], [a, hole.z - open], [b, hole.z - open], [b, F]], false);
      solid([[a, hole.z + open], [a, max[2]], [b, max[2]], [b, hole.z + open]]);
      through.push([[a, hole.z - open], [b, hole.z - open], [b, hole.z + open], [a, hole.z + open]]);
    } else solid([[a, F], [a, max[2]], [b, max[2]], [b, F]], false);
  }
  if (!c.drop) return { materials, primitives, dry, wet, soffit };
  // The water stands lower past a wall or a screen than before it.
  const { from, to, tailRL } = c.drop, below = ([, z]) => tailRL - z, tail = (segments) => ({ name: "TAIL", rl: tailRL, segments });
  if (axis === 1) return at <= from ? { materials, primitives, dry, wet, soffit } : at < to
    ? { materials, primitives, dry: [[lo, hi]], wet: [], soffit }
    : { materials, primitives, dry: [[lo, hi]], wet: clipped(wet, below), soffit, levels: [tail(launder && at > L - launder.widthM ? [] : [[lo, hi]])] };
  dry.push([from, isOpen ? outHi : hi]);
  return { materials, primitives, dry, wet: clipped(wet, ([u]) => from - u), wetPast: [clipped(clipped(wet, ([u]) => u - to), below), ...through], soffit,
    levels: [tail([[to, launder ? L - launder.widthM : isOpen ? outHi : hi]])], ...(isOpen && { levelFrom: outLo }) };
}
