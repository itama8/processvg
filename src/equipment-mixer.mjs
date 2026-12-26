// Top-entry mixer: a gear motor on the bridge turns a long shaft with a pitched-blade impeller.
// ME-2003:F5-15(b) for the impeller, T5-11 for what it is good at. x runs along the bridge, z up from the top of its deck.
import { brokenOff, freeze, inMetres, rect, sheet, turned } from "./equipment-draft.mjs";

let M = freeze({ shaft: 50, hub: 85, impeller: 600, blade: 240, thick: 12, driveHeight: 350, driveRadius: 250, long: 3000 });
const RISE = M.blade / 2 * Math.SQRT1_2;
/** The impeller for anything it is put in, in metres. */
export const MIXER_ENVELOPE = freeze({ shaftM: M.shaft / 1000, impellerM: M.impeller / 1000, halfHeightM: (RISE + 5) / 1000, driveHeightM: M.driveHeight / 1000 });

/** The motor lies along the bridge, beside its gears. Everything that sits on the deck. */
export function gearMotor(s, z = 0, simple = false) {
  const up = (points) => points.map(([x, y]) => [x, y + z]);
  s.shape("drive", up(rect(-190, 0, 190, 18)));
  s.shape("drive", up([[-150, 18], [150, 18], [140, 60], [-140, 60]]));
  s.shape("drive", up(rect(-140, 60, 140, 340)));
  s.shape("motor", up(rect(140, 90, 158, 310)));
  s.shape("motor", up(rect(158, 110, 430, 290)));
  s.shape("motor", up([[430, 118], [488, 118], [500, 130], [500, 270], [488, 282], [430, 282]]));
  if (simple) return;
  s.shape("drive", up(rect(-60, 340, 60, 352)));
  s.shape("motor", up(rect(230, 290, 320, 335)));
  for (let y = 126; y < 290; y += 16) s.line("motor", up([[166, y], [424, y]]), "secondary");
  for (const x of [452, 466, 480]) s.line("motor", up([[x, 126], [x, 274]]), "secondary");
  for (const y of [84, 316]) s.line("drive", up([[-140, y], [140, y]]), "secondary");
  for (const x of [-170, 170]) s.shape("bolt", up(rect(x - 9, 18, x + 9, 32)), "secondary");
}

/** The impeller from beside, at a height. The blade that points at the reader is seen on edge, at its pitch. */
function impeller(s, z, simple = false) {
  s.both((m) => {
    s.shape("blade", m(rect(M.hub, z - RISE, M.impeller, z + RISE)));
    if (simple) return;
    s.line("blade", m([[M.hub, z - 58], [175, z - 58], [175, z + 58], [M.hub, z + 58]]), "secondary");
    for (const dz of [-30, 30]) s.circle("bolt", m([[135, 0]])[0][0], z + dz, 9, "secondary");
  });
}

function mixerSection() {
  const s = sheet(), I = -790;
  // The gears: a hollow shaft carries the bevel wheel, and the mixer's own shaft goes up through it.
  s.cut("drive", [[-108, 60], [-140, 60], [-140, 340], [-72, 340], [-72, 326], [-108, 326], [-108, 292], [-126, 292], [-126, 110], [-108, 110]]);
  s.cut("drive", [[108, 60], [140, 60], [140, 150], [126, 150], [126, 110], [108, 110]]);
  s.cut("drive", [[140, 340], [72, 340], [72, 326], [108, 326], [108, 292], [126, 292], [126, 250], [140, 250]]);
  s.both((m) => {
    s.cut("drive", m(rect(72, 60, 108, 74)), -1);
    s.cut("gear", m([[50, 76], [68, 76], [68, 120], [118, 120], [118, 158], [84, 178], [68, 178], [68, 324], [50, 324]]), -1);
    for (const z of [76, 292]) { s.shape("bearing", m(rect(68, z, 108, z + 32))); s.circle("bearing", m([[88, 0]])[0][0], z + 16, 11); }
    // The base sits on the deck, over a hole that lets the coupling through.
    s.cut("base", m([[70, 0], [190, 0], [190, 18], [150, 18], [140, 60], [122, 60], [130, 18], [70, 18]]));
    s.cut("deck", m([[150, -14], [560, -14], [560, 0], [150, 0]]), -1);
    s.shape("bolt", m(rect(161, -26, 179, 32)), "secondary");
    s.line("deck", m([[150, -14], [150, -150], [560, -150]]), "secondary");
    s.line("deck", m([[150, -138], [560, -138]]), "secondary");
    // Two flanges below the deck.
    s.cut("coupling", m([[50, -110], [78, -110], [78, -168], [135, -168], [135, -194], [50, -194]]));
    s.cut("coupling", m([[50, -278], [78, -278], [78, -220], [135, -220], [135, -194], [50, -194]]), -1);
    s.shape("bolt", m(rect(99, -234, 115, -154)));
    s.cut("hub", m([[50, I - 90], [M.hub, I - 90], [M.hub, I + 90], [50, I + 90]]));
    s.line("shaft", m([[50, -194], [50, -400]]));
    s.line("shaft", m([[50, -470], [50, I - 90]]));
  });
  s.shape("pinion", [[84, 178], [118, 158], [118, 242], [84, 222]]);
  s.shape("pinion", rect(118, 184, 140, 216));
  s.shape("motor", rect(140, 90, 158, 310));
  s.shape("motor", rect(158, 110, 430, 290));
  s.shape("motor", [[430, 118], [488, 118], [500, 130], [500, 270], [488, 282], [430, 282]]);
  s.shape("motor", rect(230, 290, 320, 335));
  for (let z = 126; z < 290; z += 16) s.line("motor", [[166, z], [424, z]], "secondary");
  for (const x of [452, 466, 480]) s.line("motor", [[x, 126], [x, 274]], "secondary");
  s.shape("shaft", [[-50, -194], [50, -194], [50, 340], [-50, 340]]);
  s.shape("drive", rect(-60, 340, 60, 352));
  for (const z of [-400, -470]) s.line("shaft", brokenOff([-78, z], [78, z], 18));
  s.shape("cap", rect(-70, I - 106, 70, I - 90));
  s.shape("cap", rect(-20, I - 122, 20, I - 106));
  impeller(s, I);
  return s.done();
}

function mixerElevation() {
  const s = sheet(), I = -M.long;
  gearMotor(s);
  s.shape("deck", rect(-600, -150, 700, 0));
  s.line("deck", [[-600, -14], [700, -14]], "secondary");
  s.line("deck", [[-600, -138], [700, -138]], "secondary");
  s.both((m) => {
    s.line("coupling", m([[50, -150], [78, -150], [78, -168], [135, -168], [135, -220], [78, -220], [78, -278], [50, -278]]));
    s.line("shaft", m([[50, -278], [50, I + 90]]));
  });
  s.line("coupling", [[-135, -194], [135, -194]]);
  s.line("coupling", [[-50, -278], [50, -278]]);
  impeller(s, I);
  s.line("hub", [[-M.hub, I - 90], [-M.hub, I + 90], [M.hub, I + 90], [M.hub, I - 90]]);
  s.shape("cap", rect(-70, I - 106, 70, I - 90));
  s.line("hub", [[-M.hub, I - 90], [M.hub, I - 90]]);
  s.shape("blade", turned(rect(-M.blade / 2, -M.thick / 2, M.blade / 2, M.thick / 2), 45, [0, I]));
  return s.done();
}

function mixerPlan() {
  const s = sheet();
  s.line("deck", [[-420, 300], [620, 300]]);
  s.line("deck", [[-420, -300], [620, -300]]);
  s.line("drive", [[-190, -190], [190, -190], [190, -95]]);
  s.line("drive", [[190, 95], [190, 190], [-190, 190], [-190, -190]]);
  s.shape("drive", rect(-140, -140, 140, 140));
  s.shape("motor", rect(140, -110, 158, 110));
  s.shape("motor", rect(158, -90, 430, 90));
  s.shape("motor", [[430, -82], [488, -82], [500, -70], [500, 70], [488, 82], [430, 82]]);
  s.shape("motor", rect(230, -55, 320, 55));
  for (let y = -80; y <= 80; y += 16) for (const [a, b] of Math.abs(y) < 55 ? [[166, 230], [320, 424]] : [[166, 424]]) s.line("motor", [[a, y], [b, y]], "secondary");
  for (const x of [452, 466, 480]) s.line("motor", [[x, -74], [x, 74]], "secondary");
  s.circle("drive", 0, 0, 60);
  for (const x of [-120, 120]) for (const y of [-120, 120]) s.circle("bolt", x, y, 8, "secondary");
  for (const x of [-168, 168]) for (const y of [-168, 168]) s.circle("bolt", x, y, 11, "secondary");
  return s.done();
}

/** From above, with the shaft cut. Each blade is as wide as its pitch lets it look. */
function impellerPlan(simple = false) {
  const s = sheet();
  const inner = Math.sqrt(M.hub ** 2 - 58 ** 2);
  for (const turn of [0, 90, 180, 270]) {
    const at = (points) => turned(points, turn);
    const root = Math.sqrt(M.hub ** 2 - RISE ** 2);
    s.line("blade", at([[root, -RISE], [M.impeller, -RISE], [M.impeller, RISE], [root, RISE]]));
    if (simple) continue;
    s.line("blade", at([[inner, -58], [175, -58], [175, 58], [inner, 58]]), "secondary");
    s.line("blade", at([[M.hub + 4, RISE - 9], [M.impeller, RISE - 9]]), "secondary");
    for (const y of [-30, 30]) s.circle("bolt", ...at([[135, y]])[0], 9, "secondary");
  }
  s.circle("hub", 0, 0, M.hub);
  if (simple) return s.done();
  s.circle("shaft", 0, 0, M.shaft, "section");
  const view = s.done();
  view.materials.push({ id: "shaft", rings: [Array.from({ length: 48 }, (_, i) => [M.shaft * Math.cos(i * Math.PI / 24), M.shaft * Math.sin(i * Math.PI / 24)])], lean: 1 });
  return view;
}

const simple = (draw) => { const s = sheet(); draw(s); return inMetres(s.done()); };
/** As much of it as can be read at the size of a whole tank. `along` is seen along the bridge's side, `end` from the end of it. */
export const MIXER_SHAPES = {
  drive: { along: simple((s) => gearMotor(s, 0, true)),
    end: simple((s) => { s.shape("drive", rect(-190, 0, 190, 18)); s.shape("drive", [[-150, 18], [150, 18], [140, 60], [140, 340], [-140, 340], [-140, 60]]); s.circle("motor", 0, 200, 90); }),
    plan: simple((s) => { s.shape("drive", rect(-190, -190, 190, 190)); s.shape("drive", rect(-140, -140, 140, 140)); s.shape("motor", rect(190, -90, 500, 90)); }) },
  impeller: { side: simple((s) => {
    impeller(s, 0, true);
    s.shape("hub", rect(-M.hub, -90, M.hub, 90));
    s.shape("blade", turned(rect(-M.blade / 2, -M.thick / 2, M.blade / 2, M.thick / 2), 45));
  }), plan: inMetres(impellerPlan(true)) },
};

const eddy = "ME-2003:F5-15";
export const MIXER = {
  about: {
    name: "Top-entry mixer",
    summary: "A gear motor on the bridge turns a long shaft slowly. Four pitched blades push the water down and keep the solids moving.",
    unit: "mm",
    parts: [
      ["motor", "Motor", "Lies along the bridge, out of the way of the walkway"],
      ["gear", "Bevel gears", "Turn the drive through a corner and slow it down"],
      ["bearing", "Bearings", "Two; they carry the weight and the pull of the impeller"],
      ["base", "Base", "Bolted to the deck of the bridge"],
      ["coupling", "Flange coupling", "The shaft comes away below it, and the drive stays"],
      ["shaft", "Shaft", "As long as the tank needs; no bearing under water"],
      ["hub", "Hub", "Held up by the cap at the end of the shaft"],
      ["blade", "Pitched blades", "Four, set at 45°. They push along the shaft", eddy],
    ],
    notes: ["The shaft is broken in the section, and whole beside it.", "A pitched blade suits keeping solids in suspension (ME-2003:T5-11)."],
  },
  sizes: M,
  views: { section: mixerSection, elevation: mixerElevation, plan: mixerPlan, impeller: impellerPlan },
  adjust: {
    settings: [{ key: "impeller", name: "Impeller", unit: "mm", min: 800, max: 1400, step: 20, value: 1200, on: "section", along: "x" },
      { key: "long", name: "Depth", unit: "mm", min: 1500, max: 5000, step: 50, value: 3000, on: "outside", along: "y" }],
    resize: ({ impeller, long }) => ({ impeller: impeller / 2, long }), put: (sizes) => { M = sizes; },
  },
  table: () => [["Impeller", `⌀ ${2 * M.impeller} mm`], ["Blade pitch", "45°", "ME-2003:F5-15, typical"], ["Shaft", "⌀ 100 mm"], ["Deck to impeller", `${M.long} mm here`], ["Drive above the deck", "350 mm"]],
  layout: () => ({
    section: { placements: [["section", 0.285, [245, 130]]], callouts: [["right", [360, 230]], ["left", [-95, 145]], ["left", [-88, 308]], ["left", [-160, 9]], ["left", [-112, -180]],
      ["right", [20, -340]], ["right", [68, -745]], ["left", [-0.7 * M.impeller, -790]]],
      arrows: [{ from: [350, -540], to: [350, -665] }, { from: [350, -915], to: [350, -1030] }] },
    outside: {
      title: "The whole of it from beside, the drive and the impeller from above",
      placements: [["elevation", 0.112 * Math.min(1, 3420 / (M.long + 420)), [130, 60]], ["plan", 0.24, [360, 100]], ["impeller", 0.155 * Math.min(1, 600 / M.impeller), [385, 300]]],
      axes: [[0, [0, -M.long - 200], [0, 420]], [1, [-460, 0], [650, 0]], [1, [0, -340], [0, 340]], [2, [-M.impeller - 80, 0], [M.impeller + 80, 0]], [2, [0, -M.impeller - 40], [0, M.impeller + 80]]],
      dimensions: [
        { axis: "y", from: [-600, -M.long], to: [-600, 0], position: 36, text: String(M.long) },
        { on: 2, axis: "x", from: [-M.impeller, -RISE], to: [M.impeller, -RISE], position: 420, text: `⌀ ${2 * M.impeller}` },
        { on: 1, axis: "y", from: [620, -300], to: [620, 300], position: 530, text: "600", after: true },
      ],
    },
  }),
};
