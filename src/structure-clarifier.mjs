// The built layout of the rectangular primary clarifier, with what a caller can set about it: its hopper, the fall of its floor
// and launders that reach upstream from the outlet channel. Local metres and RL. Every size here is assumed and illustrative,
// or the caller's own. Nothing is sized, and nothing is made to fit: a size that does not fit is refused.

const eps = 1e-8, near = 1e-3;
const rad = Math.PI / 180;
const say = (value) => String(Number(value.toFixed(3)));
const HOPPER = Object.freeze({ bottomM: 0.6, sideDeg: 60, outletM: 0.2 });
const LAUNDERS = Object.freeze({ thicknessM: 0.08, clearM: 0.1, waterM: 0.2 });
/** The scum baffle's face and the middle of the pipe before it, from what they protect. The pipe is as wide as the opening it leads to. */
const SCUM = Object.freeze({ baffleM: 0.45, baffleThickM: 0.05, pipeM: 0.5, radiusM: 0.1, fromInletM: 0.3 });
const INLET_BAFFLE = Object.freeze({ endM: 0.78, deepM: 0.625 });
/** Steeper than this the flights, which are drawn level, would no longer lie along the floor. */
export const STEEPEST_FLOOR = 0.1;

export const CLARIFIER_OPTIONS = Object.freeze(["hopper", "floorSlope", "launders"]);

function fields(value, name, known) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new TypeError(`${name} must be an object with ${known.join(", ")}`);
  for (const key of Object.keys(value)) if (!known.includes(key)) throw new RangeError(`Unknown ${name} field ${key}. Use ${known.join(", ")}`);
}
function size(value, name) {
  if (!Number.isFinite(value) || value <= 0) throw new RangeError(`${name} must be a positive number of metres`);
  return value;
}
function angle(value, name) {
  if (!Number.isFinite(value) || value <= 0 || value > 90) throw new RangeError(`${name} must be more than 0 and at most 90 degrees from level`);
  return value;
}

/**
 * One direction of the hopper: how wide it is at its lip and at its bottom, and how far each of its two sides runs in between.
 * What is not given follows from the rest, and what is given twice must agree.
 */
function profile({ opening, bottom, degs, names }, depthM) {
  const reach = (deg) => deg === 90 ? 0 : depthM / Math.tan(deg * rad);
  if (opening === undefined || bottom === undefined) {
    const runs = degs.map((deg) => reach(deg ?? HOPPER.sideDeg)), both = runs[0] + runs[1];
    const low = bottom ?? (opening === undefined ? HOPPER.bottomM : opening - both);
    if (low < HOPPER.outletM - eps) throw new RangeError(bottom === undefined
      ? `${names.opening} ${say(opening)} m is too small: its sides take ${say(both)} m over a depth of ${say(depthM)} m, and the bottom needs ${HOPPER.outletM} m for the sludge pipe. Give a wider opening, steeper sides or less depth`
      : `${names.bottom} must be at least ${HOPPER.outletM} m, for the sludge pipe`);
    return { opening: opening ?? low + both, bottom: low, runs };
  }
  if (bottom < HOPPER.outletM - eps) throw new RangeError(`${names.bottom} must be at least ${HOPPER.outletM} m, for the sludge pipe`);
  if (bottom > opening + eps) throw new RangeError(`${names.bottom} ${say(bottom)} m is wider than ${names.opening} ${say(opening)} m`);
  const runs = degs.map((deg) => deg === undefined ? undefined : reach(deg)), open = runs.filter((run) => run === undefined).length;
  const left = opening - bottom - runs.reduce((sum, run) => sum + (run ?? 0), 0);
  if (open ? left < -near : Math.abs(left) > near) {
    throw new RangeError(`The hopper's sides do not meet: ${names.opening} ${say(opening)} m less ${names.bottom} ${say(bottom)} m leaves ${say(opening - bottom)} m for them, and ${names.angles} takes ${say(opening - bottom - left)} m over a depth of ${say(depthM)} m. Leave one of these out`);
  }
  return { opening, bottom, runs: runs.map((run) => run ?? Math.max(0, left) / open) };
}

const HOPPER_FIELDS = ["depthM", "widthM", "bottomWidthM", "lengthM", "bottomLengthM", "sideAngleDeg", "inletAngleDeg", "outletAngleDeg"];
/** The hopper against the inlet wall, in the middle of the tank's width. Its bottom is at the floor RL. */
function hopperAt({ L, W, D, F }, given) {
  if (given !== undefined && given !== null) fields(given, "hopper", HOPPER_FIELDS);
  const input = { ...given };
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || key === "widthM" && value === "full") continue;
    if (key.endsWith("Deg")) angle(value, `hopper.${key}`);
    else if (key === "widthM" && !Number.isFinite(value)) throw new RangeError('hopper.widthM must be a positive number of metres, or "full"');
    else size(value, `hopper.${key}`);
  }
  const depthM = input.depthM ?? Math.min(1, D * 0.3), side = input.sideAngleDeg;
  const across = profile({ opening: input.widthM === "full" ? W : input.widthM, bottom: input.bottomWidthM, degs: [side, side],
    names: { opening: "hopper.widthM", bottom: "hopper.bottomWidthM", angles: "hopper.sideAngleDeg" } }, depthM);
  const along = profile({ opening: input.lengthM, bottom: input.bottomLengthM, degs: [input.inletAngleDeg, input.outletAngleDeg],
    names: { opening: "hopper.lengthM", bottom: "hopper.bottomLengthM", angles: "hopper.inletAngleDeg with hopper.outletAngleDeg" } }, depthM);
  if (given) {
    if (across.opening > W + eps) throw new RangeError(`The hopper is ${say(across.opening)} m wide at its lip, and the tank only ${say(W)} m`);
    if (along.opening > L) throw new RangeError(`The hopper is ${say(along.opening)} m long at its lip, and the tank only ${say(L)} m`);
    if (across.runs[0] < near && across.opening < W - eps) throw new RangeError("Upright hopper sides need a wall to stand against: use the full width of the tank, or lean the sides");
    if (along.runs[1] < near) throw new RangeError("The hopper's outlet side cannot be upright: the flights push the sludge over it. Lean it with hopper.outletAngleDeg");
  }
  const mid = W / 2, [inlet, outlet] = along.runs, half = across.bottom / 2, [run] = across.runs, x1 = inlet + along.bottom;
  const full = Math.abs(across.opening - W) < eps, rim = full ? [0, W] : [mid - half - run, mid + half + run];
  const deg = (r) => r < near ? 90 : Math.atan(depthM / r) / rad, area = (part) => (along.bottom + (inlet + outlet) * part) * (across.bottom + 2 * run * part);
  return {
    pit: { bounds: [inlet, rim[0] + run, x1, rim[1] - run], rim: [0, rim[0], x1 + outlet, rim[1]], rise: depthM }, middle: inlet + along.bottom / 2,
    hopper: { custom: Boolean(given && Object.values(given).some((value) => value !== undefined)), depthM, widthM: across.opening, lengthM: along.opening, bottomWidthM: across.bottom, bottomLengthM: along.bottom,
      sideAngleDeg: deg(run), inletAngleDeg: deg(inlet), outletAngleDeg: deg(outlet), fullWidth: full,
      volumeM3: depthM * (area(0) + 4 * area(0.5) + area(1)) / 6 },
  };
}

const LAUNDER_FIELDS = ["count", "lengthM", "widthM", "depthM", "thicknessM"];
/** Launders evenly across the tank, open into the outlet channel. Water goes over both of their long sides. */
function laundersAt({ W, WL }, given, edgeX) {
  fields(given, "launders", LAUNDER_FIELDS);
  const missing = LAUNDER_FIELDS.slice(0, 4).filter((key) => given[key] === undefined);
  if (missing.length) throw new RangeError(`launders also needs ${missing.join(", ")}`);
  const { count, lengthM, widthM, depthM } = given, thicknessM = given.thicknessM ?? LAUNDERS.thicknessM;
  if (!Number.isInteger(count) || count < 1) throw new RangeError("launders.count must be a whole number, 1 or more. Leave launders out to have none");
  for (const [key, value] of Object.entries({ lengthM, widthM, depthM, thicknessM })) size(value, `launders.${key}`);
  const clearWidthM = widthM - 2 * thicknessM, clearDepthM = depthM - thicknessM, pitchM = W / count, x0 = edgeX - lengthM;
  if (Math.min(clearWidthM, clearDepthM) < LAUNDERS.clearM - eps) throw new RangeError(`Launders ${say(widthM)} m wide and ${say(depthM)} m deep leave no channel inside walls ${say(thicknessM)} m thick`);
  if (lengthM < thicknessM + LAUNDERS.clearM) throw new RangeError(`launders.lengthM ${say(lengthM)} m is too short for a launder with an end wall`);
  if (pitchM - widthM < LAUNDERS.waterM - eps) throw new RangeError(`${count} launders ${say(widthM)} m wide do not fit across ${say(W)} m: each needs ${LAUNDERS.waterM} m of water beside it, so they may be ${say(Math.max(0, pitchM - LAUNDERS.waterM))} m wide at most`);
  const longest = edgeX - SCUM.baffleM - SCUM.pipeM - SCUM.radiusM - SCUM.fromInletM - INLET_BAFFLE.endM;
  if (lengthM > longest + eps) throw new RangeError(`Launders ${say(lengthM)} m long leave no room before them for the scum baffle and pipe, clear of the inlet baffle. ${longest > 0 ? `They may be ${say(longest)} m long at most` : "The tank is too short for any"}`);
  const undersideRL = WL - depthM, channelDepth = clearDepthM;
  return { count, lengthM, widthM, depthM, thicknessM, clearWidthM, clearDepthM, pitchM, upstreamX: x0, channelEdgeX: edgeX, lipRL: WL, invertRL: undersideRL + thicknessM, undersideRL, channelDepth,
    parts: Array.from({ length: count }, (_, i) => {
      const y = (i + 0.5) * pitchM;
      return { id: `launder-${i + 1}`, y, min: [x0, y - widthM / 2, undersideRL], max: [edgeX, y + widthM / 2, WL] };
    }) };
}

/** `launderAt` and `channel` are the outlet channel of every structure, and `flight` is the size of the scraper's flights. */
export const clarifierLayout = ({ launderAt, channel, flight }) => (tank) => {
  const { L, W, F, WL, built = {} } = tank, mid = W / 2, slope = built.floorSlope ?? 0;
  const { pit, middle, hopper } = hopperAt(tank, built.hopper), rise = pit.rise, lipX = pit.rim[2], lipRL = F + rise;
  if (!Number.isFinite(slope) || slope < 0 || slope > STEEPEST_FLOOR) throw new RangeError(`floorSlope is the fall in metres per metre towards the hopper, from 0 to ${STEEPEST_FLOOR}: 0.01 is 1 in 100`);
  const floorAt = (x) => lipRL + slope * Math.max(0, x - lipX), outletFloorRL = floorAt(L), edgeX = L - channel.widthM;
  const launders = built.launders === undefined || built.launders === null ? null : laundersAt(tank, built.launders, edgeX);
  const own = launderAt(WL, outletFloorRL);
  // The launders run into the channel, so its floor is never above theirs.
  const depthM = launders ? Math.max(own.depthM, launders.channelDepth + channel.thicknessM) : own.depthM;
  const launder = depthM === own.depthM ? own : { ...own, depthM, boreM: Math.min(0.15, (depthM - channel.thicknessM) / 2), outletRL: WL - depthM + channel.thicknessM + Math.min(0.15, (depthM - channel.thicknessM) / 2) };
  const chain = [lipX + 0.4, L - 1.2, lipRL + flight.axleM + slope * 0.4, slope], top = 2 * flight.axleM;
  if (hopper.custom || slope || launders) {
    const levels = `The hopper lip is at RL ${say(lipRL)} m and the floor at the outlet at RL ${say(outletFloorRL)} m`;
    if (chain[1] - chain[0] < 1) throw new RangeError(`A hopper ${say(lipX)} m long leaves no room for the scraper in a tank ${say(L)} m long`);
    if (slope >= Math.tan(hopper.outletAngleDeg * rad)) throw new RangeError("The hopper's outlet side must be steeper than the floor");
    if (floorAt(chain[1]) + top > WL - 0.3) throw new RangeError(`${levels}. With the water at RL ${say(WL)} m that leaves less than the ${say(top + 0.3)} m the scraper and the baffles need. Use less hopper depth or floor slope, or a deeper tank`);
    if (launders && launders.undersideRL < floorAt(chain[1]) + top - eps) throw new RangeError(`Launders ${say(launders.depthM)} m deep reach down to RL ${say(launders.undersideRL)} m, into the scraper, which reaches up to RL ${say(floorAt(chain[1]) + top)} m`);
    if (WL - depthM < outletFloorRL + 0.3) throw new RangeError(`${levels}, too close below the outlet channel, whose underside is at RL ${say(WL - depthM)} m`);
  }
  const scumBaffleX = launders ? launders.upstreamX - SCUM.baffleM : L - 1.1, scumX = launders ? scumBaffleX - SCUM.pipeM : L - 1.6;
  if (launders) delete launders.channelDepth;
  return {
    launder, across: middle, scumBaffleX, chain, pit, hopper,
    ...(launders && { launders, scumPipe: { x: scumX, radiusM: SCUM.radiusM } }),
    levels: { hopperBottomRL: F, hopperLipRL: lipRL, outletFloorRL, floorSlope: slope, waterRL: WL, channelInvertRL: WL - launder.depthM + channel.thicknessM, channelUndersideRL: WL - launder.depthM,
      ...(launders && { launderInvertRL: launders.invertRL, launderUndersideRL: launders.undersideRL }) },
    ports: { "sewage-in": [0, mid, Math.max(WL - 0.35, F + rise + 0.2)], "clarified-out": [L, mid, launder.outletRL],
      "sludge-out": [middle, mid, F], "scum-out": [scumX, W, WL] },
  };
};

/** The baffle before the outlet, and the pipe before that which takes the scum. */
export function scumParts({ construction: c, ports, geometry: { widthM: W, wallTopRL: T }, water: { wlRL: WL } }, { box, add }) {
  const x = c.scumBaffleX, end = x + SCUM.baffleThickM;
  box("scum-baffle", [x, 0, WL - 0.25], [end, W, Math.min(T, WL + 0.1)], false, c.scumPipe && "scum-baffle");
  if (!c.scumPipe) return;
  const [px, , z] = ports.find(({ id }) => id === "scum-out").anchorM, r = c.scumPipe.radiusM;
  if (px + r > x || px - r < INLET_BAFFLE.endM || Math.abs(z - WL) >= r) {
    throw new RangeError(`scum-out must be at the water level and before the scum baffle, with x from ${say(INLET_BAFFLE.endM + r)} to ${say(x - r)} m`);
  }
  add({ id: "scum-pipe", type: "drum", x: px, z, y0: 0, y1: W, radius: r, partId: "scum-pipe" });
}

/** What the cuts through these launders are: `rings` to hatch, `lines` to draw, `dry` spans, and how the water goes round them. */
export function launderSection({ construction: c, geometry: { lengthM: L }, water: { wlRL: WL } }, { axis, at }) {
  const { launder: { widthM: w, thicknessM: h, depthM }, launders } = c, lip = L - w, back = lip + h, under = WL - depthM;
  if (axis === 0) {
    const one = launders.parts.find(({ min, max }) => at > min[1] && at < max[1]);
    if (!one) return null;
    const { invertRL: invert, undersideRL: low, thicknessM: t, upstreamX: x0 } = launders, wall = at < one.min[1] + t || at > one.max[1] - t;
    const inside = wall ? [[back, WL]] : [[x0 + t, WL], [x0 + t, invert], [back, invert]], step = Math.abs(inside.at(-1)[1] - under - h) < eps ? [] : [[back, under + h]];
    const outside = [[L, under], [lip, under], [lip, low]], outer = [[lip, low], [x0, low], [x0, WL]];
    return { rings: [[...outside, ...outer.slice(1), ...inside, ...step, [L, under + h]]],
      lines: [{ partId: one.id, points: [...outer, ...inside] }, { points: outside }, { points: [inside.at(-1), ...step, [L, under + h]] }],
      dry: [x0, L], water: [[L, under], [lip, under], [lip, low], [x0, low], [x0, WL]] };
  }
  if (at <= launders.upstreamX || at >= lip) return null;
  const { invertRL: invert, undersideRL: low, thicknessM: t } = launders, end = at < launders.upstreamX + t;
  const rings = launders.parts.map(({ min: [, a], max: [, b] }) => [[a, low], [b, low], [b, WL], ...end ? [] : [[b - t, WL], [b - t, invert], [a + t, invert], [a + t, WL]], [a, WL]]);
  return { rings, lines: rings.map((points, i) => ({ partId: launders.parts[i].id, points, closed: true })), dry: launders.parts.map(({ min, max }) => [min[1], max[1]]),
    water: launders.parts.toReversed().flatMap(({ min: [, a], max: [, b] }) => [[b, WL], [b, low], [a, low], [a, WL]]) };
}

/** The top of the channel's lip from one side to the other, with the openings that the launders come in by. */
export const lipTop = ({ launders, launder }, WL, [lo, hi]) => [[lo, WL], ...(launders?.parts ?? []).flatMap(({ min: [, a], max: [, b] }) => {
  const [y0, y1] = [a + launders.thicknessM, b - launders.thicknessM], z = Math.max(launders.invertRL, WL - launder.depthM + launder.thicknessM);
  return [[y0, WL], [y0, z], [y1, z], [y1, WL]];
}), [hi, WL]];

/** The channel's lip and the launders from above, as one trough. */
export function launderPlan({ launders: { parts, thicknessM: t, upstreamX: x0 } }, [lip, back], W) {
  const broken = (x, inset) => [0, ...parts.flatMap(({ min, max }) => [min[1] + inset, max[1] - inset]), W].reduce((lines, y, i, all) => i % 2 ? [...lines, { points: [[x, all[i - 1]], [x, y]] }] : lines, []);
  return { channel: [...broken(lip, 0), ...broken(back, t)], launders: parts.flatMap(({ id: partId, min: [, a], max: [, b] }) => [
    { partId, points: [[lip, a], [x0, a], [x0, b], [lip, b]] }, { partId, points: [[back, a + t], [x0 + t, a + t], [x0 + t, b - t], [back, b - t]] }]) };
}

/**
 * The underside of the slab along a cut, as thick as `s` square to every surface. The floor and each side of the hopper is one
 * straight piece, so the underside only bends where two of them meet.
 */
export function clarifierSoffit({ civil: { pit }, construction: { slabM: s, levels: { floorSlope: m } }, geometry: { floorRL: F } }, { axis, at, walls: { lo, hi, outLo, outHi } }) {
  const { bounds, rim, rise } = pit, orth = 1 - axis, flat = (c) => ({ m: 0, c });
  // Each side of the hopper leans away from its bottom, first towards the wall at 0 and then away from it.
  const sides = (k) => [[bounds[k], rim[k], -1], [bounds[k + 2], rim[k + 2], 1]].filter(([a, b]) => Math.abs(b - a) > eps)
    .map(([a, b]) => { const lean = rise / (b - a); return { m: lean, c: -lean * a - s * Math.hypot(1, lean) }; });
  const level = ({ m: lean, c }, u) => lean * u + c, fall = { m, c: rise - m * rim[2] - s * Math.hypot(1, m) };
  const low = [flat(Math.max(-s, ...sides(orth).map((side) => level(side, at)))), ...sides(axis)], floor = axis === 0 ? [flat(rise - s), ...m ? [fall] : []] : [flat(Math.max(rise - s, m ? level(fall, at) : -Infinity))];
  const highest = (lines, u) => Math.max(...lines.map((one) => level(one, u))), all = [...low, ...floor];
  const z = (u) => { const v = Math.min(hi, Math.max(lo, u)); return F + Math.min(highest(low, v), highest(floor, v)); };
  const bends = all.flatMap((a, i) => all.slice(0, i).filter((b) => Math.abs(a.m - b.m) > eps).map((b) => (b.c - a.c) / (a.m - b.m)));
  return [...new Set([outLo, lo, ...bends, hi, outHi])].filter((u) => u >= outLo && u <= outHi).sort((a, b) => a - b).map((u) => [u, z(u)]);
}
