// Equipment drawn as assets, each once, in millimetres. An asset has its views, what each part is, and where that
// comes from. The same geometry serves the asset's own sheet and, with less detail, the structure it stands in.
//
// Parts and how they go together follow CPHEEO (SEW-2013-A) and Metcalf & Eddy, 4th edition (ME-2003), as named at each.
// Neither gives a product's sizes, so every size here is assumed and illustrative unless a part says otherwise.

import { MIXER } from "./equipment-mixer.mjs";
import { DECANTER } from "./equipment-decanter.mjs";
import { FLIGHT_SCRAPER, ROTARY_SCRAPER } from "./equipment-scrapers.mjs";
import { BELT_PRESS, CENTRIFUGE, FILTER_PRESS } from "./equipment-dewatering.mjs";
import { CARBON_FILTER, MEMBRANE_SKID, SAND_FILTER } from "./equipment-filters.mjs";
import { DETAILS, closeUp, fineDiffuser, finePump } from "./equipment-details.mjs";
import { arc, curve, freeze, inMetres, mirror, rad, rect, sheet } from "./equipment-draft.mjs";

// ---------------------------------------------------------------------------------------------------------------------
// Submersible sewage pump on its coupling foot. SEW-2013-A:5.12.3.18 for the parts, WS-2024-A:F5.9(a) for the assembly.
// x runs from the shaft towards the delivery pipe, z up from the floor of the well.

let P = Object.freeze({ lift: 0, apart: 0, clearance: 120, outlet: 230, bore: 150, wall: 12, top: 850, motorRadius: 200, flange: 130,
  riser: 540, riserRadius: 82, riserFlange: 125, rail: 390, railRadius: 20, railSpread: 90, eye: 75, impeller: 130 });
const BEND = [P.riser - 150, P.outlet + 150];

/** The size of the pump for anything it is put in, in metres. */
export const PUMP_ENVELOPE = Object.freeze({ radiusM: 0.26, voluteM: 0.184, motorRadiusM: P.motorRadius / 1000, heightM: (P.top - P.clearance) / 1000,
  standM: P.clearance / 1000, riserOffsetM: P.riser / 1000, riserM: 2 * P.riserRadius / 1000, elbowTopM: 0.42 });

const casingLeft = [[-128, 120], [-128, 134], [-112, 134], [-112, 150], [-135, 164], ...arc(-150, 230, 66, 270, 135), [-205, 284], [-205, 304]];
const casingUnder = [[128, 120], [128, 134], [112, 134], [112, 146], [170, 141], [300, 141], [312, 130], [312, 100], [332, 100]];
const casingOver = [[205, 304], [300, 319], [312, 332], [312, 360]];
const elbowInside = arc(...BEND, 63, 0, -90), elbowOutside = arc(...BEND, 237, -90, 0);

/** The pump from beside, as outlines. `simple` leaves out what cannot be read at the size of a whole tank. */
function pumpElevation(simple = false) {
  const s = sheet();
  s.shape("casing", [...casingLeft, ...casingOver, [332, 360], ...casingUnder.slice().reverse()]);
  s.shape("motor", [[-205, 304], [-205, 322], [-160, 322], [-160, 388], [-205, 388], [-205, 422], [-200, 430], [-200, 766], [-170, 772], [-120, 786],
    [120, 786], [170, 772], [200, 766], [200, 430], [205, 422], [205, 388], [160, 388], [160, 322], [205, 322], [205, 304]]);
  s.shape("foot", [[346, 100], [346, 372], [364, 372], [364, 317], [BEND[0], 317], ...elbowInside.slice().reverse(), [453, 384], [415, 384], [415, 402],
    [665, 402], [665, 384], [627, 384], ...elbowOutside.slice().reverse(), [364, 143], [364, 100]]);
  const under = (x) => BEND[1] - Math.sqrt(237 ** 2 - (x - BEND[0]) ** 2);
  s.line("foot", [[470, under(470)], [470, 18], [400, 18], [400, 0], [690, 0], [690, 18], [610, 18], [610, under(610)]]);
  if (simple) return s.done();

  // Cooling fins are evenly spaced round the motor, so they close up towards its sides.
  for (let a = -80; a <= 80; a += 10) s.line("fin", [[200 * Math.sin(rad(a)), 440], [200 * Math.sin(rad(a)), 734]], "secondary");
  for (const z of [430, 440, 734, 750, 766]) s.line("motor", [[-200, z], [200, z]], "secondary");
  s.line("motor", [[-205, 406], [205, 406]], "secondary");
  s.line("casing", [[-205, 284], [205, 284], [205, 304]], "secondary");
  for (const x of [-120, 0, 120]) s.shape("motor-bolt", rect(x - 9, 322, x + 9, 332), "secondary");
  s.line("casing", [[312, 130], [312, 332]], "secondary");
  s.line("handle", [[-62, 786], [-62, 836], ...arc(-48, 836, 14, 180, 90), ...arc(48, 836, 14, 90, 0), [62, 786]]);
  s.line("handle", [[-48, 786], [-48, 836], [48, 836], [48, 786]]);
  cable(s);
  claw(s, "shape");
  rubber(s, "secondary");
  riserPipe(s);
  s.line("foot", [[470, 18], [610, 18]], "secondary");
  floorLine(s);
  return raised(s.done());
}
const STAYS = new Set(["foot", "riser", "rail", "bolt", "floor", "anchor"]);
/** How far the topmost part goes up: with the pump on its rails, and with its parts drawn off each other. */
const risen = () => P.lift + 358 * P.apart;
/** Where each part of the section goes when it is taken apart, in millimetres. The casing stays, and `side` is -1 or 1. */
export function pumpApart(id, side = 1, top = false) {
  if (STAYS.has(id)) return id === "floor" ? [0, 0] : [160 * P.apart, 0];
  const [x, z] = { casing: [0, 0], claw: [0, 0], ring: [60, 0], handle: [0, 358], gland: [0, 358], cable: [0, 358], bracket: [0, 292],
    motor: top ? [0, 358] : [145 * side, 226], fin: [145 * side, 226], stator: [72 * side, 226], winding: [72 * side, 226], chamber: [128 * side, 226] }[id] ?? [0, 226];
  return [x * P.apart, z * P.apart + P.lift];
}
/** The pump part of the way up its rails, or in parts. What is fixed to the well stays on the floor, and with the joint open nothing flows. */
function raised(view, apart = 0) {
  if (!P.lift && !apart) return view;
  const mover = (id, points) => {
    const xs = points.map(([x]) => x), [dx, dz] = apart ? pumpApart(id, Math.min(...xs) + Math.max(...xs) < 0 ? -1 : 1, points.every(([, z]) => z >= 749)) : STAYS.has(id) ? [0, 0] : [0, P.lift];
    return ([x, z]) => [x + dx, z + dz];
  };
  return { primitives: view.primitives.map((one) => one.points ? { ...one, points: one.points.map(mover(one.id, one.points)) } : { ...one, centre: mover(one.id, [one.centre])(one.centre) }),
    materials: view.materials.map((one) => ({ ...one, rings: one.rings.map((ring) => ring.map(mover(one.id, ring))) })), fluid: [] };
}
const claw = (s, how) => s[how]("claw", [[312, 360], [312, 398], [384, 398], [384, 360], [370, 360], [366, 378], [332, 378], [332, 360]], ...how === "cut" ? [-1] : []);
const rubber = (s, role) => { for (const z of [140, 306]) s.shape("ring", rect(332, z, 346, z + 14), role); };
function cable(s) {
  s.shape("gland", rect(-126, 786, -94, 804));
  s.shape("gland", rect(-121, 804, -99, 822));
  for (const r of [8, -8]) s.line("cable", [[-110 + r, 822], [-110 + r, 850], ...curve([-110 + r, 850], [-110 + r, 890], [-150 + r, 890], [-150 + r, 940])], "secondary");
}
function riserPipe(s) {
  for (const r of [-1, 1]) s.line("riser", [[P.riser + r * P.riserRadius, 420], [P.riser + r * P.riserRadius, 940 + P.lift]]);
  s.shape("riser", rect(P.riser - 125, 402, P.riser + 125, 420));
  for (const x of [-105, 105]) s.shape("bolt", rect(P.riser + x - 8, 374, P.riser + x + 8, 430), "secondary");
  for (const r of [-1, 1]) s.line("rail", [[P.rail + r * P.railRadius, 398], [P.rail + r * P.railRadius, 940 + P.lift]], "secondary");
}
function floorLine(s) {
  s.line("floor", [[-300, 0], [760, 0]], "section");
  for (const x of [425, 665]) s.line("anchor", [[x, 30], [x, -56]], "secondary");
}

const pumpSection = () => raised(pumpCut(), P.apart);
function pumpCut() {
  const s = sheet();
  // The casing. The two sides differ, because the volute grows on its way round to the outlet.
  s.cut("casing", [...casingLeft, [-145, 304], [-145, 282], [-150, 282], ...arc(-150, 230, 52, 90, 270), [-96, 178], [-96, 148], [-75, 148], [-75, 135], [-84, 120]]);
  s.cut("casing", [[84, 120], ...casingUnder, [332, 155], [200, 155], [150, 172], [96, 178], [96, 148], [75, 148], [75, 135]]);
  s.cut("casing", [[145, 304], ...casingOver, [332, 360], [332, 305], [300, 305], [200, 293], [150, 290], [145, 290]]);
  s.both((m) => {
    s.cut("impeller", m([[22, 214], [22, 286], [38, 286], [44, 278], [130, 278], [130, 268], [75, 264], [50, 248], [38, 214]]), -1);
    s.cut("impeller", m([[75, 151], [86, 151], [86, 172], [96, 182], [130, 182], [130, 192], [100, 192], [82, 186], [75, 174]]), -1);
    s.line("vane", m(curve([50, 248], [58, 226], [66, 206], [82, 186])), "secondary");
    s.line("vane", m([[130, 192], [130, 268]]), "secondary");
    // The oil chamber, with a seal at each end of it. The upper plate also carries the lower bearing.
    s.cut("chamber", m([[40, 288], [144, 288], [144, 304], [205, 304], [205, 322], [160, 322], [160, 388], [205, 388], [205, 406], [78, 406], [78, 440], [63, 440], [63, 404],
      [42, 404], [42, 388], [144, 388], [144, 306], [40, 306]]), -1);
    for (const [z0, z1, r] of [[290, 304, 38], [304, 314, 34], [380, 394, 38], [370, 380, 34]]) s.shape("seal", m(rect(22, z0, r, z1)));
    s.line("seal", m([[22, 314], [33, 321], [22, 328], [33, 335], [22, 342], [33, 349], [22, 356], [33, 363], [22, 370]]), "secondary");
    s.shape("bearing", m(rect(22, 406, 62, 434)));
    s.circle("bearing", m([[42, 0]])[0][0], 420, 9);
    s.shape("bearing", m(rect(22, 714, 46, 740)));
    s.circle("bearing", m([[34, 0]])[0][0], 727, 7);
    s.cut("motor", m([[205, 406], [205, 422], [184, 430], [184, 726], [200, 734], [200, 750], [170, 750], [170, 406]]));
    s.line("fin", m([[184, 440], [200, 440], [200, 734]]), "secondary");
    s.cut("stator", m(rect(97, 490, 170, 670)), -1);
    for (const [z, up] of [[670, 1], [490, -1]]) s.line("winding", m([[106, z], [106, z + up * 18], [118, z + up * 30], [148, z + up * 30], [160, z + up * 18], [160, z]]));
    s.cut("rotor", m(rect(22, 490, 91, 670)));
    for (const z of [476, 670]) s.shape("rotor", m(rect(60, z, 91, z + 14)));
  });
  s.shape("shaft", [[-22, 236], [22, 236], [22, 742], [-22, 742]]);
  s.shape("impeller", [[-30, 214], ...arc(0, 214, 30, 180, 360, 20)], "primary");
  s.cut("bracket", [[-170, 750], [170, 750], [170, 734], [63, 728], [63, 712], [47, 712], [47, 742], [-47, 742], [-47, 712], [-63, 712], [-63, 728], [-170, 734]], -1);
  s.cut("motor", [[-200, 750], [-200, 766], [-170, 772], [-120, 786], [120, 786], [170, 772], [200, 766], [200, 750], [150, 750], [138, 762], [108, 773], [-108, 773], [-138, 762], [-150, 750]]);
  s.line("handle", [[-62, 786], [-62, 836], ...arc(-48, 836, 14, 180, 90), ...arc(48, 836, 14, 90, 0), [62, 786]]);
  s.line("handle", [[-48, 786], [-48, 836], [48, 836], [48, 786]]);
  cable(s);
  // The foot: its face takes the pump's flange, its bend turns up into the riser.
  s.cut("foot", [[346, 305], [346, 372], [364, 372], [364, 317], [BEND[0], 317], ...elbowInside.slice().reverse(), [453, 384], [415, 384], [415, 402], [465, 402], [465, 380],
    ...arc(...BEND, 75, 0, -90), [BEND[0], 305]], -1);
  s.cut("foot", [[346, 155], [346, 100], [364, 100], [364, 143], [BEND[0], 143], ...elbowOutside, [627, 384], [665, 384], [665, 402], [615, 402], [615, 380],
    ...arc(...BEND, 225, 0, -90), [BEND[0], 155]], -1);
  const under = (x) => BEND[1] - Math.sqrt(237 ** 2 - (x - BEND[0]) ** 2);
  for (const x of [470, 610]) s.line("foot", [[x, 18], [x, under(x)]]);
  s.shape("foot", rect(400, 0, 690, 18));
  claw(s, "cut");
  for (const z of [140, 306]) { s.shape("ring", rect(332, z, 346, z + 14)); s.line("ring", [[332, z], [346, z + 14]], "secondary"); }
  for (const [x0, x1] of [[415, 465], [615, 665]]) s.cut("riser", [[x0, 402], [x1, 402], [x1, 420], [x0, 420]]);
  for (const x of [-1, 1]) for (const r of [75, 82]) s.line("riser", [[P.riser + x * r, 420], [P.riser + x * r, 940 + risen()]], "section");
  for (const x of [-105, 105]) s.shape("bolt", rect(P.riser + x - 8, 374, P.riser + x + 8, 430), "secondary");
  for (const r of [-1, 1]) s.line("rail", [[P.rail + r * P.railRadius, 398], [P.rail + r * P.railRadius, 940 + risen()]], "secondary");
  floorLine(s);

  // The sewage on its way through, in one piece from the eye of the impeller to the riser.
  s.flow([[-84, 120], [84, 120], [75, 135], [75, 174], [82, 186], [100, 192], [130, 192], [130, 175], [150, 172], [200, 155], [BEND[0], 155], ...arc(...BEND, 225, -90, 0),
    [615, 940], [465, 940], ...arc(...BEND, 75, 0, -90), [300, 305], [200, 293], [150, 290], [130, 290], [130, 268], [75, 264], [50, 248], [38, 214], [30, 214],
    ...arc(0, 214, 30, 360, 180, 20), [-38, 214], [-50, 248], [-75, 264], [-130, 268], [-130, 282], [-150, 282], ...arc(-150, 230, 52, 90, 270), [-130, 178], [-130, 192],
    [-100, 192], [-82, 186], [-75, 174], [-75, 135]]);
  const view = s.done();
  view.materials.push({ id: "floor", rings: [rect(-300, -56, 760, 0)], lean: 1, pitch: 2 });
  return view;
}

function pumpPlan(simple = false) {
  const s = sheet();
  // The volute grows evenly from its tongue to where it leaves for the outlet. Only what the motor does not cover is seen.
  const spiral = Array.from({ length: 41 }, (_, i) => { const a = 141 + i * 4; const r = 216 + (a - 180) * 0.28; return [r * Math.cos(rad(a)), r * Math.sin(rad(a))]; });
  const [ex, ey] = spiral.at(-1), t = rad(301 + 90);
  s.line("casing", [...spiral, ...curve([ex, ey], [ex + 90 * Math.cos(t), ey + 90 * Math.sin(t)], [235, -89], [300, -89]), [312, -89]]);
  s.line("casing", [[Math.sqrt(205 ** 2 - 89 ** 2), 89], [312, 89]]);
  s.circle("motor", 0, 0, simple ? 200 : 205);
  // The claw lies over the middle of both flanges, and the feet of the rails over the sides of the bend.
  const hidden = simple ? 0 : 45, meet = P.riser - Math.sqrt((simple ? P.riserRadius : 125) ** 2 - (simple ? 75 : 87) ** 2);
  for (const k of [-1, 1]) {
    s.line("casing", [[312, k * hidden], [312, k * 130], [332, k * 130], [332, k * hidden]]);
    s.line("foot", [[346, k * hidden], [346, k * 130], [364, k * 130], [364, k * hidden]]);
    s.line("foot", simple ? [[364, k * 75], [meet, k * 75]] : [[416, k * 87], [meet, k * 87]]);
  }
  s.circle("riser", P.riser, 0, simple ? P.riserRadius : 125);
  if (simple) return s.done();
  s.circle("riser", P.riser, 0, P.riserRadius);
  s.circle("riser", P.riser, 0, 75, "secondary");
  s.circle("motor", 0, 0, 200, "secondary");
  s.circle("motor", 0, 0, 120, "secondary");
  for (let a = 22.5; a < 360; a += 45) s.circle("bolt", 185 * Math.cos(rad(a)), 185 * Math.sin(rad(a)), 8, "secondary");
  for (let a = 22.5; a < 360; a += 45) s.circle("bolt", P.riser + 105 * Math.cos(rad(a)), 105 * Math.sin(rad(a)), 8, "secondary");
  s.shape("handle", rect(-62, -9, 62, 9));
  s.circle("gland", -110, 0, 16);
  s.circle("cable", -110, 0, 8, "secondary");
  s.shape("claw", rect(312, -45, 384, 45));
  for (const y of [-P.railSpread, P.railSpread]) {
    s.circle("rail", P.rail, y, P.railRadius);
    s.shape("claw", rect(364, y - 32, 364 + 52, y + 32), "secondary");
  }
  s.line("foot", [[415, -87], [400, -87], [400, -150], [690, -150], [690, 150], [400, 150], [400, 87]], "hidden");
  for (const y of [-128, 128]) for (const x of [425, 665]) s.circle("anchor", x, y, 9, "secondary");
  return s.done();
}

// ---------------------------------------------------------------------------------------------------------------------
// Membrane disc diffuser on its air pipe. ME-2003:F5-56(d) for the disc, F5-56(c) for how one is held to the pipe.
// The middle of the pipe is at zero.

let D = Object.freeze({ apart: 0, air: 1, radius: 135, pipe: 55, bore: 49.7, plate: 104, top: 122, pitch: 600, aboveFloor: 300 });
/** The size of the disc for anything it is put in, in metres. */
export const DIFFUSER_ENVELOPE = Object.freeze({ radiusM: D.radius / 1000 });

/** The underside of the membrane, blown up by the air below it. With no air it lies on its disc. */
const membrane = (r) => 106 + (blown(r) - 106) * D.air;
const blown = (r) => r <= 24 ? 112 : r <= 78 ? 112 + 10 * Math.sin(rad(90 * (r - 24) / 54)) : 122 - 12 * ((r - 78) / 52) ** 2;

function diffuserCut() {
  const s = sheet();
  // A ring with one hole through the top of it, for the air.
  const gap = Math.asin(8 / D.pipe) * 180 / Math.PI, gapIn = Math.asin(8 / D.bore) * 180 / Math.PI;
  const ring = [...arc(0, 0, D.pipe, 90 - gap, -270 + gap), ...arc(0, 0, D.bore, -270 + gapIn, 90 - gapIn)];
  s.cut("pipe", ring);
  s.cut("wedge", [...arc(0, 0, 55, -5, -175), ...arc(0, 0, 60, -175, -5)], -1);
  s.both((m) => {
    // The saddle carries the threaded boss. A wedge each side draws the strap below up to it.
    s.cut("saddle", m([[8, 54.4], ...arc(0, 0, 55, 81.6, 8), ...arc(0, 0, 60, 8, 62), [26, 58], [26, 84], [13, 84], [13, 66], [8, 66]]), -1);
    s.shape("wedge", m([[55, 9], [76, 5], [76, -1], [55, -5]]));
    s.line("wedge", m([[55, 2], [76, 2]]), "secondary");
    // The spigot screws into the boss. Slots above it let the air out below the membrane.
    s.cut("thread", m([[8, 67], [12.5, 67], [12.5, 88], [22, 88], [22, 100], [8, 100]]));
    for (const z of [70, 74, 78, 82]) s.line("thread", m([[12.5, z], [15, z + 2], [12.5, z + 4]]), "secondary");
    s.cut("disc", m([[22, 88], [28, 88], [30, 102], [122, 102], [124, 90], [130, 90], [130, 106], [22, 106]]), -1);
    s.line("disc", m([[30, 93], [52, 93], [64, 98], [110, 98], [120, 93], [124, 93]]), "secondary");
    const rs = [0, 24, ...Array.from({ length: 27 }, (_, i) => 26 + i * 4)].filter((r) => r <= 130);
    const under = rs.map((r) => [r, membrane(r)]);
    s.line("membrane", m([...under, [131, 106], [131, 92]]), "section");
    s.line("membrane", m([...under.map(([r, z]) => [r, z + 2.6]), [133.6, 107], [133.6, 92], [131, 92]]), "section");
    for (let r = 34; r <= 124; r += 6) s.line("slit", m([[r, membrane(r)], [r, membrane(r) + 2.6]]), "secondary");
    s.cut("clamp", m([[133.6, 93], [138, 93], [138, 104], [133.6, 104]]));
    s.flow(m([[0, 100], [22, 100], [22, 106], [130, 106], ...under.slice().reverse()]));
  });
  // The limiter goes up and down with the membrane.
  const z = membrane(0) - 112;
  s.shape("limiter", [[-24, z + 114.6], [24, z + 114.6], [20, z + 118.5], [-20, z + 118.5]]);
  s.shape("limiter", rect(-7, z + 118.5, 7, z + 123));
  s.shape("limiter", [[-3.5, z + 114.6], [-3.5, z + 92], [3.5, z + 92], [3.5, z + 114.6]]);
  s.shape("limiter", rect(-6, z + 87, 6, z + 92));
  s.flow([...arc(0, 0, D.bore, 90 + gapIn, 450 - gapIn), [8, 100], [-8, 100]]);
  // What rises off it. The bubbles are a sign of where the air leaves, not a number of them.
  for (const [i, r] of [34, 52, 70, 88, 106, 124].entries()) for (const side of [-1, 1]) for (const [k, up] of [9, 20, 33].slice(0, Math.ceil(3 * D.air)).entries()) {
    const wide = (k * 7 + i * 5 + (side > 0 ? 2 : 0)) % 5 - 2;
    s.circle("bubble", side * r + wide, membrane(r) + up + (i % 2) * 5, 1.1 + k * 0.45, "secondary");
  }
  s.shape("stand", rect(-9, -84, 9, -60));
  for (const x of [-5, 5]) s.line("stand", [[x, -84], [x, -100]]);
  return s.done();
}
function diffuserSection() {
  const view = diffuserCut();
  if (!D.apart) return view;
  const up = (id) => ([x, z]) => [x, z + diffuserApart(id)];
  return { primitives: view.primitives.filter(({ id }) => id !== "bubble").map((one) => one.points ? { ...one, points: one.points.map(up(one.id)) } : { ...one, centre: up(one.id)(one.centre) }),
    materials: view.materials.map((one) => ({ ...one, rings: one.rings.map((ring) => ring.map(up(one.id))) })), fluid: [] };
}
/** How far up each part of the disc goes when it is taken apart. */
export const diffuserApart = (id) => D.apart * { clamp: 135, membrane: 100, slit: 100, limiter: 63, disc: 36, thread: 36, saddle: 5, pipe: -30, wedge: -85, stand: -104 }[id];

/** A short run of pipe with two discs, from beside. */
function diffuserElevation() {
  const s = sheet(), floor = D.top + 2 - D.aboveFloor;
  for (const z of [-D.pipe, D.pipe]) for (const [a, b] of [[-230, -60], [60, D.pitch / 2 - 12], [D.pitch / 2 + 12, D.pitch - 60], [D.pitch + 60, D.pitch + 230]]) s.line("pipe", [[a, z], [b, z]]);
  for (const x of [0, D.pitch]) {
    s.shape("saddle", [[x - 60, -61], [x + 60, -61], [x + 60, 61], [x + 26, 61], [x + 26, 84], [x - 26, 84], [x - 26, 61], [x - 60, 61]]);
    for (const side of [-1, 1]) s.line("thread", [[x + side * 22, 84], [x + side * 22, 90]]);
    s.line("wedge", [[x - 60, -5], [x + 60, 5]], "secondary");
    s.line("wedge", [[x - 60, -12], [x + 60, -2]], "secondary");
    s.shape("disc", [[x - 130, 90], [x + 130, 90], [x + 130, 92], [x + 124, 92], [x - 124, 92], [x - 130, 92]], "secondary");
    s.shape("clamp", rect(x - 138, 93, x + 138, 104));
    const top = Array.from({ length: 65 }, (_, i) => -128 + i * 4).map((r) => [x + r, membrane(Math.abs(r)) + 2.6]);
    s.line("membrane", [[x - 133, 104], ...top, [x + 133, 104]]);
    s.shape("limiter", rect(x - 7, membrane(0) + 2.6, x + 7, membrane(0) + 11), "secondary");
  }
  const x = D.pitch / 2;
  s.shape("stand", rect(x - 12, -61, x + 12, 61));
  for (const r of [-6, 6]) s.line("stand", [[x + r, -61], [x + r, floor + 8]]);
  s.shape("stand", rect(x - 50, floor, x + 50, floor + 8));
  s.line("floor", [[-230, floor], [D.pitch + 230, floor]], "section");
  const view = s.done();
  view.materials.push({ id: "floor", rings: [rect(-230, floor - 34, D.pitch + 230, floor)], lean: 1, pitch: 2 });
  return view;
}

function diffuserPlan() {
  const s = sheet();
  const edge = (y) => Math.sqrt(138 ** 2 - y ** 2);
  for (const y of [-D.pipe, D.pipe]) for (const [a, b] of [[-230, -edge(y)], [edge(y), D.pitch / 2 - 12], [D.pitch / 2 + 12, D.pitch - edge(y)], [D.pitch + edge(y), D.pitch + 230]]) s.line("pipe", [[a, y], [b, y]]);
  for (const x of [0, D.pitch]) {
    s.circle("clamp", x, 0, 138);
    s.circle("membrane", x, 0, 131, "secondary");
    s.circle("limiter", x, 0, 24);
    s.circle("limiter", x, 0, 7, "secondary");
    // Rings of slits, turned against each other so that no two open in line.
    for (let ring = 0, r = 36; r <= 122; ring++, r += 9.5) {
      const count = Math.round(2 * Math.PI * r / 17);
      for (let i = 0; i < count; i++) {
        const a = 360 * (i + (ring % 2) / 2) / count, half = 5 / r * 180 / Math.PI;
        s.line("slit", [a - half, a + half].map((b) => [x + r * Math.cos(rad(b)), r * Math.sin(rad(b))]), "secondary");
      }
    }
  }
  s.shape("stand", rect(D.pitch / 2 - 12, -61, D.pitch / 2 + 12, 61));
  s.shape("stand", rect(D.pitch / 2 - 50, -70, D.pitch / 2 + 50, 70), "hidden");
  return s.done();
}

const cpheeo = "SEW-2013-A:5.12.3.18", eddy = "ME-2003:F5-56";

const others = { "mixer-top-entry": MIXER, "scraper-flight": FLIGHT_SCRAPER, "scraper-rotary": ROTARY_SCRAPER, "decanter-floating": DECANTER,
  "pressure-sand-filter": SAND_FILTER, "activated-carbon-filter": CARBON_FILTER, "ultrafiltration-skid": MEMBRANE_SKID,
  "dewatering-centrifuge": CENTRIFUGE, "filter-press": FILTER_PRESS, "belt-press": BELT_PRESS };
const each = (key) => Object.fromEntries(Object.entries(others).map(([id, asset]) => [id, asset[key]]));

/** Equipment that can be looked at by itself. A part is `[primitive id, name, what is known of it, source]`; no source means assumed. */
export const EQUIPMENT = freeze({
  "pump-submersible": {
    name: "Submersible sewage pump",
    summary: "The motor and pump are one block. It slides down two rails and seals itself against a foot that stays in the well.",
    unit: "mm",
    parts: [
      ["handle", "Lifting handle", "Takes the lifting chain"],
      ["gland", "Cable gland", "Watertight", cpheeo],
      ["bearing", "Bearings", "Greased for life", cpheeo],
      ["motor", "Motor housing", "Watertight; the sewage round its fins cools it", cpheeo],
      ["stator", "Stator", "Windings set in resin, class F", cpheeo],
      ["seal", "Shaft seals", "Silicon carbide faces; two, in an oil chamber", cpheeo],
      ["impeller", "Impeller", "Non-clog, passes solids up to 75 mm", cpheeo],
      ["casing", "Volute casing", "Suction from below, outlet to the side"],
      ["rail", "Guide rails", "Two, up to the cover of the well"],
      ["claw", "Coupling claw", "Hangs the pump on the foot, with no bolts to undo", cpheeo],
      ["ring", "Rubber ring", "Pressed tight by the weight of the pump", cpheeo],
      ["foot", "Coupling foot", "Fixed to the floor, turns the flow up", "WS-2024-A:F5.9"],
    ],
    notes: ["The two sides of the casing differ because the volute grows on its way round to the outlet.", "Tinted: the way of the sewage from the suction to the riser."],
  },
  "diffuser-disc": {
    name: "Membrane disc diffuser",
    summary: "Air lifts a rubber membrane off its disc and leaves through hundreds of slits. With the air off, the membrane lies flat and shuts them.",
    unit: "mm",
    parts: [
      ["membrane", "Membrane", "Punched slits that open with the air", eddy],
      ["clamp", "Clamping ring", "Stainless steel", eddy],
      ["thread", "Threaded connection", "Screws the disc into the saddle", eddy],
      ["saddle", "Saddle", "Sits over one hole in the pipe"],
      ["wedge", "Strap and wedge", "Holds the saddle to the pipe", eddy],
      ["limiter", "Lift limiter and backflow valve", "Stainless steel", eddy],
      ["disc", "Support disc", "Polypropylene", eddy],
      ["pipe", "Air pipe", "Carries a row of discs"],
      ["stand", "Pipe stand", "Holds the pipe off the floor"],
    ],
    notes: ["The membrane is shown lifted, with the air on.", "Tinted: the way of the air.",
      "Slits and bubbles are a texture, not a number of them."],
  },
  ...each("about"),
});

export const EQUIPMENT_VIEWS = {
  "pump-submersible": { section: pumpSection, elevation: pumpElevation, plan: pumpPlan },
  "diffuser-disc": { section: diffuserSection, elevation: diffuserElevation, plan: diffuserPlan },
  ...each("views"),
};
export const EQUIPMENT_SIZES = freeze({ "pump-submersible": P, "diffuser-disc": D, ...each("sizes") });

/** How the assets that bring their own sheet are laid out on it, and their table of sizes. Each is made for the sizes in use. */
export const EQUIPMENT_SHEETS = freeze(Object.fromEntries(Object.entries(others).map(([id, { layout, table }]) => [id, { layout, table }])));

/**
 * What can be changed on each asset. `settings` are what a reader changes, `resize` turns them into the asset's sizes, and `put`
 * gives those to its drawings. `known` and `notes` replace what the sheet says where a setting makes that untrue.
 */
const ADJUST = {
  "pump-submersible": {
    settings: [{ key: "lift", name: "Raised", unit: "mm", min: 0, max: 600, step: 20, value: 0, on: "section", along: "y" },
      { key: "apart", name: "Taken apart", unit: "%", min: 0, max: 100, step: 1, value: 0, on: "section", along: "x" }],
    resize: ({ lift, apart }) => ({ lift, apart: apart / 100 }), put: (sizes) => { P = sizes; },
    notes: () => P.apart ? [EQUIPMENT["pump-submersible"].notes[0], "Taken apart to show how the parts fit. It is not the order to service them in."] : P.lift ? [EQUIPMENT["pump-submersible"].notes[0], "Raised on its rails: the claw has left the foot, and no bolt had to be undone."] : undefined,
  },
  "diffuser-disc": {
    settings: [{ key: "air", name: "Air", unit: "%", min: 0, max: 100, step: 5, value: 100, on: "section", along: "y" },
      { key: "apart", name: "Taken apart", unit: "%", min: 0, max: 100, step: 1, value: 0, on: "section", along: "x" },
      { key: "pitch", name: "Disc to disc", unit: "mm", min: 400, max: 900, step: 10, value: 600, on: "outside", along: "x" },
      { key: "aboveFloor", name: "Above floor", unit: "mm", min: 300, max: 600, step: 10, value: 300, on: "outside", along: "y" }],
    resize: ({ air, apart, pitch, aboveFloor }) => ({ apart: apart / 100, air: air / 100, pitch, aboveFloor }), put: (sizes) => { D = sizes; },
    notes: () => D.apart ? ["Taken apart to show how the parts fit.", EQUIPMENT["diffuser-disc"].notes[2]] : D.air < 1 ? [D.air ? "The membrane is shown partly lifted, with less air." : "The air is off: the membrane lies on its disc and its slits are shut.", ...EQUIPMENT["diffuser-disc"].notes.slice(1)] : undefined,
  },
  ...each("adjust"),
};
/** The settings of each asset: `{ key, name, unit, min, max, step, value }`, and the drawing and the way along it that each changes most. */
export const EQUIPMENT_SETTINGS = freeze(Object.fromEntries(Object.entries(ADJUST).map(([id, { settings }]) => [id, settings])));

/** Smaller pieces that belong to a numbered part. */
const BELONGS = {
  "pump-submersible": { vane: "impeller", fin: "motor", "motor-bolt": "motor", winding: "stator", cable: "gland" }, "diffuser-disc": { slit: "membrane" },
  "mixer-top-entry": { pinion: "gear", cap: "hub" }, "scraper-rotary": { motor: "drive", squeegee: "plough" }, "decanter-floating": { strap: "float", foam: "float" },
  "pressure-sand-filter": { deflector: "distributor" }, "activated-carbon-filter": { deflector: "distributor" },
  "ultrafiltration-skid": { ring: "clamp", skin: "membrane", module: "shell", header: "permeate" }, "dewatering-centrifuge": { mount: "base", guard: "sheave" },
  "filter-press": { pip: "drainage", weave: "cloth" }, "belt-press": { tension: "tension-arm" },
};
/** What is tinted in the views of each. */
const FLUIDS = { "pump-submersible": "sewage", "diffuser-disc": "air", "decanter-floating": "water", "scraper-rotary": "water", "pressure-sand-filter": "water",
  "activated-carbon-filter": "water", "ultrafiltration-skid": "feed", "dewatering-centrifuge": "process-liquid", "filter-press": "sludge", "belt-press": "sludge" };
/** How the marks of an asset are named in its SVG: every one with its own ID as `data-feature`, and those of a numbered part also with `data-part`. A close-up has pieces of parts too. */
export function equipmentMarks(id, detail = false) {
  const parts = new Set(EQUIPMENT[id].parts.map(([part]) => part)), belongs = { ...BELONGS[id], ...detail && Object.fromEntries(DETAILS[id].pieces.map(([piece, , , , part]) => [piece, parts.has(part) ? part : undefined])) };
  return { fluid: FLUIDS[id], identify: ({ id: feature }) => ({ feature, part: parts.has(feature) ? feature : belongs[feature] }) };
}
/** The number of every piece that only the close-ups show. They go on from the parts. */
const pieceNumbers = (id) => Object.fromEntries((DETAILS[id]?.pieces ?? []).map(([piece], i) => [piece, EQUIPMENT[id].parts.length + i + 1]));
/** The part number of every primitive ID of an asset that belongs to a part. In a close-up a piece has its own number, and then its part's. */
export function partNumbers(id, detail = false) {
  const numbers = Object.fromEntries(EQUIPMENT[id].parts.map(([part], i) => [part, i + 1])), pieces = pieceNumbers(id);
  const own = detail ? Object.fromEntries((DETAILS[id]?.pieces ?? []).map(([piece, , , , part]) => [piece, [pieces[piece], numbers[part] ?? pieces[part]].filter(Boolean).join(" ")])) : {};
  return { ...numbers, ...Object.fromEntries(Object.entries(BELONGS[id] ?? {}).map(([piece, part]) => [piece, numbers[part]])), ...own };
}

/** Runs `draw` with an asset's settings in place of its own, and then puts its own back. Answers what `draw` does. */
export function withSettings(id, given = {}, draw) {
  if (!Object.hasOwn(EQUIPMENT, id)) throw new RangeError(`Unknown equipment ${id}`);
  const { settings, resize, put, known, notes } = ADJUST[id], own = EQUIPMENT_SIZES[id];
  for (const [key, value] of Object.entries(given)) {
    const one = settings.find((setting) => setting.key === key);
    if (!one) throw new RangeError(`Unknown setting ${key} of ${id}. It has ${settings.map((setting) => setting.key).join(", ")}`);
    if (!Number.isFinite(value) || value < one.min || value > one.max) throw new RangeError(`${key} of ${id} must be from ${one.min} to ${one.max} ${one.unit}`);
    if (one.whole && !Number.isInteger(value)) throw new RangeError(`${key} of ${id} must be a whole number`);
  }
  const changed = settings.some(({ key, value }) => given[key] !== undefined && given[key] !== value);
  const sizes = changed ? freeze({ ...own, ...resize({ ...Object.fromEntries(settings.map(({ key, value }) => [key, value])), ...given }) }) : own;
  put(sizes);
  try { return draw({ sizes, known: known?.() ?? {}, notes: notes?.() ?? EQUIPMENT[id].notes }); } finally { put(own); }
}

/** The close-ups of each asset that has them: `{ id, name }`. */
export const EQUIPMENT_DETAILS = freeze(Object.fromEntries(Object.keys(EQUIPMENT).map((id) => [id, (DETAILS[id]?.views ?? []).map(({ id: view, name }) => ({ id: view, name }))])));
/** What the close-ups show besides the numbered parts, with the numbers that go on from theirs. */
export const equipmentPieces = (id) => (DETAILS[id]?.pieces ?? []).map(([piece, name, known, source, part]) => ({ number: pieceNumbers(id)[piece], id: piece, name, known, source, ...(part && { of: part }) }));
/**
 * One close-up with the settings in use: its view, its callouts and arrows, and `place`, the circle in the section that it shows.
 * It is always drawn whole. A pump on its way up takes its close-ups with it, except the one of what it leaves behind.
 */
export function equipmentDetail(id, name) {
  const one = DETAILS[id]?.views.find((view) => view.id === name);
  if (!one) throw new RangeError(`Unknown close-up ${name} of ${id}. It has ${(DETAILS[id]?.views ?? []).map((view) => view.id).join(", ") || "none"}`);
  const pump = id === "pump-submersible", sizes = pump ? P : D, fine = pump ? finePump(pumpCut()) : fineDiffuser(diffuserCut(), membrane, D.air);
  const whole = { ...fine, fluid: one.fluid(fine) }, { centre, radius } = one, up = pump && !one.stays ? P.lift : 0, numbers = partNumbers(id, true), { identify } = equipmentMarks(id, true);
  return { ...one, view: closeUp(one.stays ? raised(whole) : whole, one), arrows: P.lift && one.stays ? [] : one.arrows?.(sizes) ?? [],
    callouts: one.callouts(sizes, membrane).filter(([, , [x, z]]) => Math.hypot(x - centre[0], z - centre[1]) < radius)
      .map(([part, side, at]) => ({ number: Number.parseInt(numbers[part], 10), side, at, part: identify({ id: part }).part, data: { feature: part } })),
    place: sizes.apart ? undefined : { centre: [centre[0], centre[1] + up], radius } };
}

/** One view of an asset: `primitives` with their Plotter roles, `materials` to hatch and the `fluid` going through. */
export function equipmentView(id, view = "section", settings) {
  return withSettings(id, settings, () => {
    if (!Object.hasOwn(EQUIPMENT_VIEWS[id], view)) throw new RangeError(`Unknown view ${view} of ${id}`);
    return EQUIPMENT_VIEWS[id][view]();
  });
}

const pumpEnd = () => {
  // From the side of the outlet, cut through the shaft. The volute stands out further on the side it grows round.
  const s = sheet();
  s.shape("casing", [[-128, 120], [128, 120], [128, 134], [112, 134], [112, 150], [140, 164], [190, 200], [205, 284], [205, 304], [-205, 304], [-205, 284],
    ...arc(-175, 230, 66, 120, 270), [-112, 150], [-112, 134], [-128, 134]]);
  s.shape("motor", [[-205, 304], [-205, 322], [-160, 322], [-160, 388], [-205, 388], [-205, 422], [-200, 430], [-200, 766], [-120, 786],
    [120, 786], [200, 766], [200, 430], [205, 422], [205, 388], [160, 388], [160, 322], [205, 322], [205, 304]]);
  return s.done();
};
export const PUMP_OUTLINE = freeze({ elevation: inMetres(pumpElevation(true)), plan: inMetres(pumpPlan(true)), end: inMetres(pumpEnd()) });
