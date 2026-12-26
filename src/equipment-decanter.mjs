// Floating decanter: a draw tube under a float, on a pipe that swings with the water. SEW-2013-A:F5.78, the hydraulic float
// arrangement, for its parts and their names. x runs towards the outlet, z up from the hinge.
import { arc, bar, brokenOff, curve, freeze, rad, rect, sheet, turned } from "./equipment-draft.mjs";

let T = freeze({ now: 900, swing: 28, tube: 110, wall: 6, float: 150, floatUp: 270, level: 300, pipe: 100, hinge: 900, arm: 3000, span: 3000, outlet: 700, twl: 2400, bwl: 900 });
/** The decanter for anything it is put in, in metres. */
export const DECANTER_ENVELOPE = freeze({ tubeM: T.tube / 1000, floatM: T.float / 1000, floatUpM: T.floatUp / 1000, belowWaterM: T.level / 1000, pipeM: T.pipe / 1000, hingeFromWallM: T.outlet / 1000, spanM: T.span / 1000 });

/** The end of the arm with its float level, for a height of the draw tube over the hinge. */
const armAt = (rise) => [-Math.sqrt(T.arm ** 2 - rise ** 2), rise];

/** Across the draw tube, with the valves that keep the solids out of it. */
function tubeSection() {
  const s = sheet(), { tube, wall, float, floatUp, level } = T, gap = 12, ways = [225, 315];
  // The wall of the tube between its holes.
  const run = (a, b) => [...arc(0, 0, tube, a, b), ...arc(0, 0, tube - wall, b, a)];
  s.cut("tube", run(315 + gap, 360 + 225 - gap));
  s.cut("tube", run(225 + gap, 315 - gap));
  for (const way of ways) {
    const at = (points) => turned(points, way);
    // Shown open. The spring shuts it when the outlet valve does, and so it stays shut while the tank is aerated.
    s.cut("plug", at([[116, -32], [124, -36], [130, -30], [130, 30], [124, 36], [116, 32]]), -1);
    s.shape("plug", at(rect(52, -4, 116, 4)));
    s.shape("plug", at(rect(46, -14, 52, 14)));
    s.line("plug", at([[52, -12], [60, 12], [68, -12], [76, 12], [84, -12], [92, 12], [98, -12]]), "secondary");
    s.line("plug", at([[98, -24], [98, 24]]), "secondary");
  }
  const skin = (r) => arc(0, floatUp, r, 0, 357.5);
  s.shape("float", skin(float), "section");
  s.shape("float", skin(float - 6), "section");
  s.shape("strap", [[-46, 100], [46, 100], [46, 127], [-46, 127]]);
  for (const x of [-30, 30]) s.shape("bolt", rect(x - 6, 92, x + 6, 136), "secondary");
  s.line("water", [[-300, level], [-Math.sqrt(float ** 2 - (level - floatUp) ** 2), level]], "secondary");
  s.line("water", [[Math.sqrt(float ** 2 - (level - floatUp) ** 2), level], [300, level]], "secondary");
  const view = s.done();
  view.materials.push({ id: "foam", rings: [skin(float - 6)], lean: -1, pitch: 1.6 });
  const dip = Math.asin((level - floatUp) / float) * 180 / Math.PI;
  view.fluid.push([[-300, level], ...arc(0, floatUp, float, 180 - dip, 270), [0, tube], ...arc(0, 0, tube, 90, 450), [0, tube], ...arc(0, floatUp, float, 270, 360 + dip), [300, level], [300, -190], [-300, -190]],
    arc(0, 0, tube - wall, 0, 357.5));
  return view;
}

/** The outlet end from beside: valve, wall, spool, hinge and the hose across it. */
function hingeView(s, angle, { long = 1150, simple = false } = {}) {
  const { pipe } = T, up = (points) => turned(points, 180 - angle);
  // A pipe that bends as the arm swings: straight at both ends, and evenly curved between them.
  const c = [Math.cos(rad(180 - angle)), Math.sin(rad(180 - angle))], reach = 210;
  const side = (k) => curve([reach, k * pipe], [reach * 0.45, k * pipe], [c[0] * reach * 0.45 + k * c[1] * pipe, c[1] * reach * 0.45 - k * c[0] * pipe], [c[0] * reach + k * c[1] * pipe, c[1] * reach - k * c[0] * pipe]);
  const [over, under] = [side(1), side(-1)];
  s.line("hose", over); s.line("hose", under);
  if (!simple) for (let i = 2; i < 16; i += 2) s.line("hose", [over[i], under[i]], "secondary");
  for (const x of [reach, reach + 24]) s.shape("spool", rect(x, -140, x + 20, 140));
  for (const x of [reach, reach + 24]) s.shape("arm", up(rect(x, -140, x + 20, 140)));
  for (const y of [-pipe, pipe]) s.line("arm", up([[reach + 44, y], [long, y]]));
  if (simple) return;
  // The brace carries the arm, so that the hose only has to bend.
  s.shape("brace", [...arc(0, 0, 38, 90, 270), [330, -38], [330, 38]]);
  s.shape("brace", up([...arc(0, 0, 38, 90, 270), [330, -38], [330, 38]]));
  s.circle("brace", 0, 0, 18);
  for (const x of [290]) { s.circle("bolt", x, 0, 9, "secondary"); s.circle("bolt", ...up([[x, 0]])[0], 9, "secondary"); }
}
function outlet(s, wall = true) {
  const { pipe, outlet: at } = T;
  for (const y of [-pipe, pipe]) { s.line("spool", [[254, y], [at, y]]); s.line("spool", [[at + 300, y], [at + 420, y]]); s.line("spool", [[at + 690, y], [at + 820, y]]); }
  if (wall) for (const [a, b] of [[pipe, 520], [-pipe, -T.hinge]]) s.line("wall", [[at, b], [at, a], [at + 300, a], [at + 300, b]], "section");
  for (const x of [at + 420, at + 670]) s.shape("valve", rect(x, -140, x + 20, 140));
  s.shape("valve", [[at + 440, -100], [at + 555, 0], [at + 670, -100], [at + 670, 100], [at + 555, 0], [at + 440, 100]]);
  s.line("valve", [[at + 555, 0], [at + 555, 190]]);
  s.shape("valve", rect(at + 490, 190, at + 620, 340));
}
function hingeSection() {
  const s = sheet(), { hinge, outlet: at } = T;
  hingeView(s, T.swing, { long: 1000 });
  outlet(s);
  const c = turned([[1000, -150], [1000, 150]], 180 - T.swing);
  s.line("break", brokenOff(...c, 26), "secondary");
  s.shape("stand", [[430, -hinge + 20], [430, -118], [410, -118], [410, -100], [510, -100], [510, -118], [490, -118], [490, -hinge + 20]]);
  s.shape("stand", rect(370, -hinge, 550, -hinge + 20));
  s.line("floor", [[-900, -hinge], [at, -hinge]], "section");
  const view = s.done();
  view.materials.push({ id: "wall", rings: [rect(at, 100, at + 300, 520), [[-900, -hinge], [at, -hinge], [at, -100], [at + 300, -100], [at + 300, -hinge - 160], [-900, -hinge - 160]]], lean: 1, pitch: 1.3 });
  return view;
}

/** Where it goes: up at the top water level, down at the bottom one, and at rest when the tank is empty. */
function decanterElevation() {
  const s = sheet(), { tube, float, floatUp, level, hinge, outlet: at } = T;
  for (const [rise, role] of [[T.now, null], [T.twl, "hidden"], [0, "hidden"]]) {
    const [x, z] = armAt(rise), part = sheet();
    hingeView(part, Math.asin(rise / T.arm) * 180 / Math.PI, { long: T.arm - tube, simple: true });
    part.circle("tube", x, z, tube);
    part.circle("float", x, z + floatUp, float);
    part.shape("strap", rect(x - 40, z + tube - 5, x + 40, z + floatUp - float + 5));
    s.keep(part.done().primitives.filter(({ id }) => !(role && id === "spool")).map((one) => ({ ...one, role: role ?? one.role })));
    if (rise) s.line("water", [[-3500, z + level], [at, z + level]], role ?? "secondary");
  }
  if (T.now !== T.bwl) s.line("water", [[-3500, T.bwl + level], [at, T.bwl + level]], "hidden");
  outlet(s);
  s.circle("brace", 0, 0, 40);
  s.line("swing", arc(0, 0, T.arm, 180, 180 - Math.asin(T.twl / T.arm) * 180 / Math.PI), "centerline");
  s.shape("rest", [[-T.arm - 60, -hinge], [-T.arm - 60, -tube - 20], [-T.arm - 100, -tube - 20], [-T.arm - 100, -tube], [-T.arm + 100, -tube], [-T.arm + 100, -tube - 20], [-T.arm + 60, -tube - 20], [-T.arm + 60, -hinge]]);
  s.shape("stand", [[430, -hinge], [430, -100], [490, -100], [490, -hinge]]);
  s.line("floor", [[-3500, -hinge], [at, -hinge]], "section");
  s.line("wall", [[at, 520], [at, T.twl + level + 420], [at + 300, T.twl + level + 420], [at + 300, 520]], "section");
  const view = s.done();
  view.materials.push({ id: "wall", rings: [rect(at, 100, at + 300, T.twl + level + 420), [[-3500, -hinge], [at, -hinge], [at, -100], [at + 300, -100], [at + 300, -hinge - 300], [-3500, -hinge - 300]]], lean: 1, pitch: 1.2 });
  return view;
}

function decanterPlan() {
  const s = sheet(), { tube, float, span, pipe, outlet: at } = T, [x] = armAt(T.now), half = span / 2;
  s.shape("float", rect(x - float, -half, x + float, half));
  for (const y of [-half + 80, half - 80]) s.line("float", [[x - float, y], [x + float, y]], "secondary");
  for (const y of [-1000, -500, 500, 1000]) s.shape("strap", rect(x - float, y - 30, x + float, y + 30), "secondary");
  for (const k of [-1, 1]) { s.line("tube", [[x - tube, k * half], [x - tube, k * (half + 60)], [x + tube, k * (half + 60)], [x + tube, k * half]]); }
  const c = Math.cos(Math.asin(T.now / T.arm));
  for (const y of [-pipe, pipe]) { s.line("arm", [[x + float, y], [-254 * c, y]]); s.line("hose", [[-210 * c, y], [210, y]]); s.line("spool", [[254, y], [at, y]]); s.line("spool", [[at + 300, y], [at + 420, y]]); s.line("spool", [[at + 690, y], [at + 820, y]]); }
  for (const u of [-254 * c, 210]) s.shape("spool", rect(u, -140, u + 44, 140));
  for (let u = -150; u < 200; u += 50) s.line("hose", [[u, -pipe], [u, pipe]], "secondary");
  for (const k of [-1, 1]) s.shape("brace", rect(-330, k * 165 - 12, 330, k * 165 + 12));
  for (const u of [at + 420, at + 670]) s.shape("valve", rect(u, -140, u + 20, 140));
  s.shape("valve", rect(at + 440, -90, at + 670, 90));
  s.circle("valve", at + 555, 0, 65);
  for (const [a, b] of [[pipe, half + 200], [-half - 200, -pipe]]) { s.line("wall", [[at, a], [at, b]], "section"); s.line("wall", [[at + 300, a], [at + 300, b]], "section"); }
  const view = s.done();
  view.materials.push({ id: "wall", rings: [rect(at, pipe, at + 300, half + 200), rect(at, -half - 200, at + 300, -pipe)], lean: 1, pitch: 1.2 });
  return view;
}

const figure = "SEW-2013-A:F5.78";
export const DECANTER = {
  about: {
    name: "Floating decanter",
    summary: "The draw tube hangs under a float, so it always takes water from just below the surface and follows it down. Neither scum nor sludge gets in.",
    unit: "mm",
    parts: [
      ["float", "Float", "Fibreglass filled with foam, as long as the tube", figure],
      ["tube", "Draw tube", "Below the scum, above the sludge", figure],
      ["plug", "Solids-excluding valve", "A spring shuts it while the tank is aerated", figure],
      ["arm", "Discharge pipe", "Swings with the water", figure],
      ["brace", "Hinged brace", "Carries the pipe, and lets it move one way only", figure],
      ["hose", "Flexible connector", "Rubber with steel in it. It bends at the hinge", figure],
      ["stand", "Stand", "Carries the outlet pipe and the hinge"],
      ["valve", "Decant valve", "Outside the tank. How far it opens sets the rate", figure],
    ],
    notes: ["Solid: at the bottom water level. Dashed: at the top water level, and at rest with the tank empty.", "Tinted: the water.",
      "Mechanically driven decanters, with a weir that a motor lowers, are another type (SEW-2013-A:5.18.12.1)."],
  },
  sizes: T,
  views: { section: tubeSection, detail: hingeSection, elevation: decanterElevation, plan: decanterPlan },
  adjust: {
    settings: [{ key: "water", name: "Water", unit: "mm", min: 2100, max: 3600, step: 50, value: 2100, on: "outside", along: "y" },
      { key: "span", name: "Float", unit: "mm", min: 2400, max: 3200, step: 50, value: 3000, on: "outside", along: "x" }],
    // The hinge is drawn a little further round than the arm is at the bottom level, so that its bend can be seen.
    resize: ({ water, span }) => { const now = water - T.hinge - T.level; return { now, span, swing: 28 + 25 * (now - T.bwl) / (T.twl - T.bwl) }; }, put: (sizes) => { T = sizes; },
    notes: () => T.now === T.bwl ? undefined : [`Solid: with ${T.now + T.hinge + T.level} mm of water. Dashed: at the top water level, and at rest with the tank empty.`, ...DECANTER.about.notes.slice(1)],
  },
  table: () => [["Draw tube", `⌀ 220 × ${T.span + 120} mm`], ["Float", "⌀ 300 mm"], ["Tube below the water", "300 mm to its middle"], ["Arm", "3000 mm"], ["Hinge above the floor", "900 mm"]],
  layout: () => ({
    section: { placements: [["section", 0.3, [280, 140]], ["detail", 0.135, [235, 290]]],
      callouts: [["left", [-105, 320], 40], ["right", [107, 20], 110], ["left", [-88, -88], 166], ["left", [Math.round(-792.7 * Math.cos(rad(T.swing))), Math.round(792.7 * Math.sin(rad(T.swing)))], 240, 1], ["left", [-60, 10], 312, 1], ["right", [130, 70], 236, 1], ["left", [440, -560], 374, 1], ["right", [1255, 0], 312, 1]],
      arrows: [{ from: [-190, -30], to: [-130, -70] }, { from: [190, -30], to: [130, -70] }] },
    outside: {
      title: "How far it swings, and from above",
      placements: [["elevation", 0.052, [315, 166]], ["plan", 0.052, [315, 328]]],
      axes: [[1, [-3250, 0], [1600, 0]]],
      dimensions: [
        { on: 1, axis: "y", from: [Math.round((armAt(T.now)[0] - T.float) / 10) * 10, -T.span / 2], to: [Math.round((armAt(T.now)[0] - T.float) / 10) * 10, T.span / 2], position: 112, text: String(T.span) },
        { axis: "y", from: [-3500, -900], to: [-60, 0], position: 112, text: "900" },
      ],
      labels: [{ at: [-3230, 2790], text: "TWL" }, { at: [-3230, 1290], text: "BWL" }],
    },
  }),
};
