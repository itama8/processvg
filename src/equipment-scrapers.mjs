// Sludge scrapers. Chain and flights for a rectangular tank (ME-2003:5-7/1, F8-41(a)), and turning arms for a round one
// (SEW-2013-A:5.7.4.2.6.3, ME-2003:F5-42). z is up from the floor, or in a round tank from the bottom of its hopper.
import { arc, bar, brokenOff, freeze, rad, rect, sheet, turned } from "./equipment-draft.mjs";
import { gearMotor } from "./equipment-mixer.mjs";

// ---------------------------------------------------------------------------------------------------------------------
// Chain and flights. x runs along the tank from the shaft over the hopper, y across it.

let C = freeze({ sprocket: 250, axle: 400, shaft: 45, teeth: 12, pitch: 3000, low: 24, high: 128, thick: 60, chain: 400, wall: 200, width: 6000 });
/** The flights for anything they are put in, in metres. */
export const FLIGHT_ENVELOPE = freeze({ pitchM: C.pitch / 1000, sprocketM: C.sprocket / 1000, axleM: C.axle / 1000, lowM: C.low / 1000, highM: C.high / 1000, thickM: C.thick / 1000,
  shaftM: C.shaft / 1000, chainFromWallM: C.chain / 1000, wallGapM: C.wall / 1000 });
const LINK = 2 * C.sprocket * Math.sin(Math.PI / C.teeth), TOP = C.axle + C.sprocket, BOTTOM = C.axle - C.sprocket;

function link(s, a, b, wide) {
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, long = Math.hypot(b[0] - a[0], b[1] - a[1]), half = wide ? 22 : 16;
  s.shape("chain", turned([...arc(long, 0, half, -90, 90), ...arc(0, 0, half, 90, 270)], angle, a), wide ? "primary" : "secondary");
}
/** A flight from its end: a channel, with a shoe that slides on the strip in the floor. `over` hangs it above the chain. */
function flight(s, x, z, over, how = "cut") {
  const at = (points) => points.map(([u, v]) => [x + u, over ? z - v : z + v]);
  s[how]("flight", at([[0, C.low], [60, C.low], [60, 32], [8, 32], [8, 120], [60, 120], [60, C.high], [0, C.high]]));
  s.shape("shoe", at(rect(4, 8, 56, C.low)));
  s.shape("attachment", at([[8, 52], [18, 52], [18, C.high], [44, 150], [8, 150]]));
}

function flightSection() {
  const s = sheet(), end = 2480;
  s.shape("sprocket", Array.from({ length: C.teeth }, (_, i) => 15 + i * 30).flatMap((a) =>
    [[a - 10, 238], [a - 5, 274], [a + 5, 274], [a + 10, 238], [a + 15, 229]].map(([b, r]) => [r * Math.cos(rad(b)), C.axle + r * Math.sin(rad(b))])));
  s.circle("sprocket", 0, C.axle, 200, "secondary");
  s.circle("sprocket", 0, C.axle, 85);
  for (let a = 0; a < 360; a += 60) s.circle("sprocket", 143 * Math.cos(rad(a)), C.axle + 143 * Math.sin(rad(a)), 38, "secondary");
  const axle = Array.from({ length: 48 }, (_, i) => [C.shaft * Math.cos(rad(i * 7.5)), C.axle + C.shaft * Math.sin(rad(i * 7.5))]);
  s.cut("shaft", axle);
  s.shape("shaft", rect(-10, C.axle + C.shaft - 8, 10, C.axle + C.shaft + 10));
  const around = Array.from({ length: 7 }, (_, i) => [C.sprocket * Math.cos(rad(-90 - i * 30)), C.axle + C.sprocket * Math.sin(rad(-90 - i * 30))]);
  const run = Math.floor((end - 40) / LINK), pins = [...Array.from({ length: run }, (_, i) => [(run - i) * LINK, BOTTOM]), ...around, ...Array.from({ length: run }, (_, i) => [(i + 1) * LINK, TOP])];
  for (let i = 1; i < pins.length; i++) link(s, pins[i - 1], pins[i], i % 2 === 0);
  for (const [x, z] of pins) s.circle("chain", x, z, 8, "secondary");
  flight(s, 760, 0, false);
  flight(s, 2100, C.axle * 2, true);
  // The return run slides on a rail along the wall.
  s.line("rail", [[420, TOP - 24], [end, TOP - 24]], "secondary");
  s.line("rail", [[420, TOP - 60], [end, TOP - 60]], "secondary");
  s.line("rail", [[420, TOP - 24], [420, TOP - 60]], "secondary");
  s.line("strip", [[-160, 8], [end, 8]]);
  s.line("floor", [[-300, -242], [-160, 0], [end, 0]], "section");
  s.line("break", brokenOff([end, -130], [end, 830], 40), "secondary");
  const view = s.done();
  view.materials.push({ id: "floor", rings: [[[-300, -242], [-160, 0], [end, 0], [end, -130], [-90, -130], [-155, -242]]], lean: 1, pitch: 1.5 });
  return view;
}

/** One flight on the floor, close to. */
function flightDetail() {
  const s = sheet();
  flight(s, 0, 0, false);
  s.cut("strip", rect(-190, 0, 250, 8), -1);
  for (const z of [74, 100]) { s.shape("bolt", rect(-5, z - 5, 0, z + 5)); s.shape("bolt", rect(18, z - 6, 26, z + 6)); }
  for (const x of [-LINK * 1 + 26, 26]) link(s, [x, 150], [x + LINK, 150], x > 0);
  for (const x of [26 - LINK, 26, 26 + LINK]) s.circle("chain", x, 150, 8);
  s.line("floor", [[-190, 0], [250, 0]], "section");
  const view = s.done();
  view.materials.push({ id: "floor", rings: [rect(-190, -60, 250, 0)], lean: 1, pitch: 2 });
  return view;
}

function flightAcross() {
  const s = sheet(), W = C.width, chains = [C.chain, W - C.chain];
  s.line("wall", [[0, 900], [0, 0], [W, 0], [W, 900]], "section");
  s.shape("flight", rect(C.wall, C.low, W - C.wall, C.high));
  s.shape("flight", rect(C.wall, 672, W - C.wall, 776));
  for (const z of [32, 120, 680, 768]) s.line("flight", [[C.wall, z], [W - C.wall, z]], "secondary");
  const edges = [120, ...chains.flatMap((y) => [y - 60, y + 60]), W - 120];
  for (let i = 0; i < edges.length; i += 2) for (const side of [-1, 1]) s.line("shaft", [[edges[i], C.axle + side * C.shaft], [edges[i + 1], C.axle + side * C.shaft]]);
  for (const y of [0, W - 120]) { s.shape("bearing", rect(y, 310, y + 120, 490)); s.line("bearing", [[y, C.axle], [y + 120, C.axle]], "secondary"); }
  for (const y of chains) {
    s.shape("sprocket", rect(y - 60, 315, y + 60, 485));
    for (const [a, b] of [[C.high, 315], [485, 672]]) s.shape("sprocket", rect(y - 20, a, y + 20, b));
    s.shape("shoe", rect(y - 60, 8, y + 60, C.low));
    s.shape("strip", rect(y - 80, 0, y + 80, 8), "secondary");
    const wall = y < W / 2 ? 0 : W, near = y < W / 2 ? y - 70 : y + 70;
    s.line("rail", [[wall, 590], [near, 590], [near, 626], [wall, 626]], "secondary");
  }
  const view = s.done();
  view.materials.push({ id: "floor", rings: [[[-260, 900], [0, 900], [0, 0], [W, 0], [W, 900], [W + 260, 900], [W + 260, -260], [-260, -260]]], lean: 1, pitch: 1.5 });
  return view;
}

/** From above. The way along the tank runs down the page, so that it lines up with the view across. */
function flightPlan() {
  const s = sheet(), W = C.width, end = -4000, at = (points) => points.map(([y, x]) => [y, -x]);
  for (const y of [0, W]) s.line("wall", [[y, 420], [y, end]], "section");
  const flights = [[700, "secondary"], [700 + C.pitch / 2, "primary"], [700 + C.pitch, "secondary"]];
  for (const [x, role] of flights) s.shape("flight", at(rect(C.wall, x, W - C.wall, x + C.thick)), role);
  for (const y of [C.chain, W - C.chain]) {
    s.shape("sprocket", at(rect(y - 20, -274, y + 20, 274)));
    s.shape("sprocket", at(rect(y - 60, -85, y + 60, 85)));
    const stops = [274, ...flights.flatMap(([x]) => [x, x + C.thick]), -end];
    for (let i = 0; i < stops.length; i += 2) for (const side of [-22, 22]) s.line("chain", at([[y + side, stops[i]], [y + side, stops[i + 1]]]), "secondary");
  }
  const edges = [120, C.chain - 60, C.chain + 60, W - C.chain - 60, W - C.chain + 60, W - 120];
  for (let i = 0; i < edges.length; i += 2) for (const side of [-1, 1]) s.line("shaft", at([[edges[i], side * C.shaft], [edges[i + 1], side * C.shaft]]));
  for (const y of [0, W - 120]) s.shape("bearing", at(rect(y, -100, y + 120, 100)));
  const view = s.done();
  for (const [a, b] of [[-260, 0], [W, W + 260]]) view.materials.push({ id: "wall", rings: [rect(a, end, b, 420)], lean: 1, pitch: 1.5 });
  return view;
}

const flights = "ME-2003:5-7/1", manual = "SEW-2013-A:5.7.4.2.6.3";
export const FLIGHT_SCRAPER = {
  about: {
    name: "Chain and flight scraper",
    summary: "Two endless chains pull boards along the floor of a rectangular tank. They push the sludge to the hopper and come back above.",
    unit: "mm",
    parts: [
      ["sprocket", "Sprocket", "Two on each shaft, one for each chain"],
      ["shaft", "Shaft", "Across the tank, in bearings on the walls"],
      ["chain", "Chain", "A pair, of alloy steel, cast iron or plastic", flights],
      ["rail", "Return rail", "Carries the flights on their way back"],
      ["flight", "Flight", "Wood or fibreglass, the full width of the tank", flights],
      ["attachment", "Attachment link", "Bolts the flight to the chain"],
      ["shoe", "Wearing shoe", "Slides, and is changed when it is worn"],
      ["strip", "Floor strip", "Flat bar set in the floor for the shoes"],
    ],
    notes: ["The drive stands above the water and is not shown.", "Below the section is one flight, nearer.", "A floor that falls 1% to the hopper is recommended (SEW-2013-A:5.7.4.2.6.3). It is drawn level."],
  },
  sizes: C,
  views: { section: flightSection, detail: flightDetail, elevation: flightAcross, plan: flightPlan },
  adjust: {
    settings: [{ key: "width", name: "Tank width", unit: "mm", min: 3000, max: 6000, step: 100, value: 6000, on: "outside", along: "x" },
      { key: "pitch", name: "Spacing", unit: "mm", min: 2000, max: 3200, step: 50, value: 3000, on: "outside", along: "y" }],
    resize: (values) => values, put: (sizes) => { C = sizes; },
  },
  table: () => [["Flight to flight", `${C.pitch} mm`, "ME-2003:5-7/1 gives about 3 m"], ["Flight", `${C.width - 2 * C.wall} × 104 mm`], ["Chain speed", "0.010 to 0.015 m/s at most", manual]],
  layout: () => ({
    section: { placements: [["section", 0.175, [92, 190]], ["detail", 0.72, [262, 380]]],
      callouts: [["top", [-150, 560]], ["top", [0, 400]], ["top", [1100, 650]], ["top", [1650, 608]], ["right", [4, 76], 330, 1], ["left", [13, 130], 262, 1], ["right", [30, 16], 366, 1], ["left", [-120, 4], 378, 1]],
      columns: { top: 26 }, arrows: [{ from: [1500, 95], to: [1150, 95] }, { from: [1250, 760], to: [1600, 760] }] },
    outside: {
      title: "Across the tank, and from above",
      placements: [["elevation", 0.066, [82, 100]], ["plan", 0.066, [82, 158]]],
      axes: [],
      dimensions: [
        { axis: "x", from: [C.wall, 776], to: [C.width - C.wall, 776], position: 26, text: String(C.width - 2 * C.wall) },
        { on: 1, axis: "y", from: [C.width + 260, -700], to: [C.width + 260, -700 - C.pitch], position: 520 - (6000 - C.width) * 0.066, text: String(C.pitch), after: true },
      ],
    },
  }),
};

// ---------------------------------------------------------------------------------------------------------------------
// Turning arms. The same arms are drawn on the sheet and, in metres, in a round tank of any size.

const every = (pitch, start, end) => Array.from({ length: Math.max(0, Math.floor((end - start) / pitch + 1e-6) + 1) }, (_, i) => start + i * pitch);
/** Metres. A plough is 0.7 m long at 45 degrees, so it clears half a metre. The two arms take turns, and miss nothing between them. */
export const ARM = freeze({ ploughM: 0.7, clearsM: 0.7 * Math.SQRT1_2, pitchM: 1, heightM: 0.18, gapM: 0.02, chordM: 0.25, wallGapM: 0.1, halfWidthM: 0.2, shaftM: 0.08 });
/** One arm, by distance from the middle: where its ploughs are, and its lower and upper chords over a floor. */
export function scraperArm(radius, floorAt, second = false, roof = Infinity) {
  const end = radius - ARM.wallGapM, half = ARM.clearsM / 2, from = Math.min(0.9, end * 0.5);
  const ploughs = every(ARM.pitchM, second ? 1.5 : 1, end - half);
  const low = (r) => floorAt(Math.max(r, from)) + ARM.chordM, start = ARM.shaftM;
  // The truss is flatter where something hangs low over it.
  const rise = [Math.min(0.75, roof - low(from)), Math.min(0.2, roof - low(end))].map((v) => Math.max(0.06, v));
  const high = (r) => low(from) + rise[0] + (low(end) + rise[1] - low(from) - rise[0]) * (r - start) / (end - start);
  return { end, from, ploughs, low, high, posts: [...every(ARM.pitchM, from, end - 0.4), end] };
}

const hopperOf = (radius) => [[0, 0], [500, 0], [900, 700], [radius, 1000]];
let R = 4500, TOP_OF_WALL = 4800, HOPPER = hopperOf(R);
const floorOf = (r) => { const i = Math.max(1, HOPPER.findIndex(([v]) => v >= r)); const [[a, za], [b, zb]] = [HOPPER[i - 1], HOPPER[i]]; return za + (zb - za) * (r - a) / (b - a); };
const armOf = (second) => scraperArm(R / 1000, (r) => floorOf(r * 1000) / 1000, second);
const mm = (points) => points.map(([a, b]) => [a * 1000, b * 1000]);

function rotarySection() {
  const s = sheet(), cutOff = -1450, top = TOP_OF_WALL, water = top - 850, well = 0.2 * R;
  const side = ([x, z]) => [-x, z];
  // The tank, as far as it is needed to see what the arms do.
  s.line("floor", [[cutOff, floorOf(-cutOff)], ...HOPPER.slice(1, 3).reverse().map(side), [-100, 0]], "section");
  s.line("floor", [[100, 0], ...HOPPER.slice(1), [R, top], [R + 300, top], [R + 300, 600], [R, 600], [1100, 317], [700, -400], [100, -400], [100, 0]], "section");
  s.line("floor", [[-100, 0], [-100, -400], [-700, -400], [-1100, 317], [cutOff, 346]], "section");
  s.line("break", brokenOff([cutOff, 260], [cutOff, top + 200], 70), "secondary");
  s.line("water", [[cutOff, water], [R, water]], "secondary");
  s.shape("bridge", rect(cutOff, top, R + 300, top + 150));
  s.line("bridge", [[cutOff, top + 136], [R + 300, top + 136]], "secondary");
  s.line("bridge", [[cutOff, top + 14], [R + 300, top + 14]], "secondary");
  gearMotor(s, top + 150);
  // The feed well hangs from the bridge, and the shaft turns inside it.
  for (const x of [-well, well]) { s.line("feedwell", [[x, top - 1950], [x, top - 700]]); s.line("feedwell", [[x, top - 700], [x, top]], "secondary"); }
  const shaft = ARM.shaftM * 1000, arm = armOf(false), { low, high, end, from, posts, ploughs } = arm;
  s.shape("shaft", rect(-shaft, 330, shaft, top));
  const tube = (id, a, b, half = 30, role = "primary") => s.shape(id, bar(...mm([a, b]), half), role);
  tube("arm", [ARM.shaftM, low(from)], [from, low(from)]);
  tube("arm", [from, low(from)], [end, low(end)]);
  tube("arm", [ARM.shaftM, high(ARM.shaftM)], [end, high(end)]);
  for (const [i, r] of posts.entries()) {
    tube("arm", [r, low(r) + 0.03], [r, high(r) - 0.03], 18, "secondary");
    const q = posts[i + 1];
    if (q) s.line("arm", mm([[r, high(r)], [q, low(q)]]), "secondary");
  }
  s.line("arm", mm([[ARM.shaftM, high(ARM.shaftM)], [from, low(from)]]), "secondary");
  s.line("tie", mm([[ARM.shaftM, high(0) + 0.9], [posts[2], high(posts[2])]]), "secondary");
  s.line("arm", mm([[-ARM.shaftM, low(from)], [cutOff / 1000, low(-cutOff / 1000)]]));
  s.line("arm", mm([[-ARM.shaftM, high(0)], [cutOff / 1000, high(-cutOff / 1000)]]));
  for (const r of ploughs) {
    const half = ARM.clearsM / 2, z = (u, up) => floorOf(u * 1000) / 1000 + up;
    s.shape("plough", mm([[r - half, z(Math.max(r - half, 0.9), ARM.gapM + 0.04)], [r + half, z(r + half, ARM.gapM + 0.04)], [r + half, z(r + half, ARM.gapM + ARM.heightM)], [r - half, z(Math.max(r - half, 0.9), ARM.gapM + ARM.heightM)]]));
    s.line("squeegee", mm([[r - half, z(Math.max(r - half, 0.9), ARM.gapM)], [r + half, z(r + half, ARM.gapM)]]));
  }
  // Small blades at the end of the shaft keep the hopper from setting.
  for (const x of [-1, 1]) s.shape("stirrer", [[x * shaft, 360], [x * 420, 360], [x * 330, 200], [x * shaft, 200]]);
  const view = s.done();
  view.materials.push({ id: "floor", rings: [[[100, 0], ...HOPPER.slice(1), [R, top], [R + 300, top], [R + 300, 600], [R, 600], [1100, 317], [700, -400], [100, -400]],
    [[-100, 0], [-100, -400], [-700, -400], [-1100, 317], [cutOff, 346], [cutOff, floorOf(-cutOff)], [-900, 700], [-500, 0]]], lean: 1, pitch: 1.3 });
  view.fluid.push([[cutOff, water], [cutOff, floorOf(-cutOff)], [-900, 700], [-500, 0], [500, 0], [900, 700], [R, 1000], [R, water]]);
  return view;
}

/** Both arms from above, turning clockwise. `to` cuts them off at a radius, where something lies over them. */
function rotaryPlan() {
  const s = sheet();
  s.circle("wall", 0, 0, R, "section");
  s.circle("wall", 0, 0, R + 300, "section");
  s.circle("hopper", 0, 0, 900, "secondary");
  s.circle("hopper", 0, 0, 500, "secondary");
  for (const second of [false, true]) {
    const { end, posts, ploughs } = armOf(second), way = second ? -1 : 1, w = ARM.halfWidthM, place = (points) => mm(points).map(([x, y]) => [x * way, y * way]);
    for (const y of [-w, w]) s.shape("arm", place(rect(0.18, y - 0.03, end, y + 0.03)));
    for (const [i, r] of posts.entries()) {
      s.line("arm", place([[r, -w + 0.03], [r, w - 0.03]]), "secondary");
      if (posts[i + 1]) s.line("arm", place([[r, (i % 2 ? 1 : -1) * (w - 0.03)], [posts[i + 1], (i % 2 ? -1 : 1) * (w - 0.03)]]), "secondary");
    }
    // They turn clockwise, and the inner end of a plough trails, so the sludge slides in along it.
    for (const r of ploughs) s.shape("plough", place(turned(rect(-ARM.ploughM / 2, -0.012, ARM.ploughM / 2, 0.012), -45, [r, 0])));
  }
  s.circle("shaft", 0, 0, 180);
  s.circle("shaft", 0, 0, 80);
  const view = s.done();
  const ring = (r) => Array.from({ length: 120 }, (_, i) => [r * Math.cos(rad(i * 3)), r * Math.sin(rad(i * 3))]);
  view.materials.push({ id: "wall", rings: [ring(R + 300), ring(R)], lean: 1, pitch: 1.2 });
  return view;
}

/** A plough cut across, on the floor. */
function ploughDetail() {
  const s = sheet();
  s.cut("plough", rect(-5, 45, 5, 200));
  s.cut("squeegee", rect(5, 20, 15, 110), -1);
  s.shape("squeegee", rect(15, 60, 20, 104));
  s.shape("bolt", rect(20, 76, 32, 92));
  s.shape("bolt", rect(-15, 76, -5, 92));
  s.shape("arm", rect(-30, 250, 30, 310));
  s.line("arm", [[-25, 255], [25, 255], [25, 305], [-25, 305], [-25, 255]], "secondary");
  s.shape("plough", [[-14, 250], [-14, 140], [-5, 140], [-5, 200], [5, 200], [5, 250]]);
  for (const z of [160, 184]) s.shape("bolt", rect(-24, z - 6, -14, z + 6), "secondary");
  s.line("floor", [[-170, 0], [170, 0]], "section");
  const view = s.done();
  view.materials.push({ id: "floor", rings: [rect(-170, -50, 170, 0)], lean: 1, pitch: 1.6 });
  return view;
}

/** Points for the numbers: on the tie, and on the plough that is last but one. */
const tieAt = (x) => { const { high, posts } = armOf(false), a = [ARM.shaftM, high(0) + 0.9], b = [posts[2], high(posts[2])]; return [x, Math.round((a[1] + (b[1] - a[1]) * (x / 1000 - a[0]) / (b[0] - a[0])) * 100) * 10]; };
const ploughAt = () => { const x = armOf(false).ploughs.at(-2) * 1000; return [x, floorOf(x) + 90]; };

export const ROTARY_SCRAPER = {
  about: {
    name: "Rotating sludge scraper",
    summary: "Two arms turn once or twice an hour, just above the floor of a round tank. Their ploughs stand at an angle and work the sludge in to the hopper.",
    unit: "mm",
    parts: [
      ["drive", "Drive", "On the bridge, still at the middle of the tank", manual],
      ["bridge", "Bridge", "Spans the whole tank, up to 9 m across", manual],
      ["feedwell", "Feed well", "15 to 20% of the tank across. Hangs from the bridge", "ME-2003:5-7/1"],
      ["shaft", "Shaft", "Hangs from the drive and turns the arms"],
      ["tie", "Tie", "Holds up the arm"],
      ["arm", "Truss arm", "Two, opposite each other. It follows the fall of the floor", "ME-2003:F5-42"],
      ["plough", "Plough", "Set at an angle, just above the floor", manual],
      ["stirrer", "Hopper blades", "Keep the sludge in the hopper from setting"],
    ],
    notes: ["Only one arm is shown whole in the section. Its ploughs and the other arm’s take turns, so that together they sweep the whole floor.",
      "A bridge over a tank wider than 9 m rests on a pillar in the middle instead (SEW-2013-A:5.7.4.2.6.3).", "The bridge is left out of the view from above.", "Tinted: the water."],
  },
  sizes: freeze({ radius: R, top: TOP_OF_WALL }),
  views: { section: rotarySection, plan: rotaryPlan, detail: ploughDetail },
  adjust: {
    settings: [{ key: "diameter", name: "Tank", unit: "mm", min: 6000, max: 9000, step: 100, value: 9000, on: "section", along: "x" },
      { key: "wall", name: "Wall", unit: "mm", min: 3800, max: 5400, step: 50, value: 4800, on: "section", along: "y" }],
    resize: ({ diameter, wall }) => ({ radius: diameter / 2, top: wall }), put: ({ radius, top }) => { R = radius; TOP_OF_WALL = top; HOPPER = hopperOf(R); },
  },
  table: () => [["Tank", `⌀ ${2 * R / 1000} m here`], ["Speed", "1 to 2 turns an hour", manual], ["Speed at the wall", "2.5 to 4 cm/s", manual], ["Plough", "700 mm long, at 45°"], ["Off the floor", "20 mm"]],
  layout: () => ({
    section: { placements: [["section", 0.0685 * Math.min(1, 5300 / (TOP_OF_WALL + 500)), [170, 396]]], callouts: [["left", [-60, TOP_OF_WALL + 380], 34], ["right", [R * 11 / 15, TOP_OF_WALL + 75], 40], ["left", [-0.2 * R, TOP_OF_WALL - 1300], 150], ["left", [-40, 2400], 230], ["right", tieAt(1300), 190],
      ["right", [armOf(false).posts[2] * 1000, 1290], 270], ["right", ploughAt(), 320], ["left", [-300, 280], 372]] },
    outside: {
      title: "From above, and one plough on the floor",
      placements: [["plan", 0.0345, [186, 190]], ["detail", 0.42, [464, 280]]],
      axes: [[0, [-R - 450, 0], [R + 450, 0]], [0, [0, -R - 450], [0, R + 450]]],
      dimensions: [
        { axis: "x", from: [-R, 0], to: [R, 0], position: 230.75 + R * 0.0345, text: `⌀ ${2 * R}` },
        { on: 1, axis: "y", from: [-14, 20], to: [-14, 200], position: 414, text: "180" },
        { on: 1, axis: "y", from: [30, 0], to: [15, 20], position: 510, text: "20", beside: true },
      ],
      arrows: [1, -1].map((k) => k * R / 4500).map((k) => ({ on: 0, from: [2500 * k, 1500 * k], to: [2900 * k, 700 * k] })),
    },
  }),
};
