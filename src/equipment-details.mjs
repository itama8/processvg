// Close-ups of equipment: small places in a section, drawn again with what is too fine to show there. Millimetres, and the
// same axes as the section. The finer parts are how such parts commonly go together, and not one maker's product.
import { arc, rect, sheet } from "./equipment-draft.mjs";

const inside = ([x, y], [cx, cy], r) => Math.hypot(x - cx, y - cy) <= r;

/** The pieces of a line that lie inside a circle. */
function piecesIn(points, centre, r) {
  const pieces = [];
  let open;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]], d = [b[0] - a[0], b[1] - a[1]], f = [a[0] - centre[0], a[1] - centre[1]];
    const A = d[0] ** 2 + d[1] ** 2, B = f[0] * d[0] + f[1] * d[1], under = B * B - A * (f[0] ** 2 + f[1] ** 2 - r * r);
    if (!A) continue;
    if (under <= 0) { open = undefined; continue; }
    const from = Math.max(0, (-B - Math.sqrt(under)) / A), to = Math.min(1, (-B + Math.sqrt(under)) / A);
    if (from >= to) { open = undefined; continue; }
    const at = (t) => [a[0] + d[0] * t, a[1] + d[1] * t];
    if (!open || from > 0) pieces.push(open = [at(from)]);
    open.push(at(to));
    if (to < 1) open = undefined;
  }
  return pieces;
}
/** A closed outline cut down to a circle. Where the circle cuts it, it is closed along the circle. */
function ringIn(ring, [cx, cy], r) {
  const round = arc(cx, cy, r, 0, 360).slice(0, -1);
  return round.reduce((points, a, i) => {
    const b = round[(i + 1) % round.length], side = ([x, y]) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
    return points.flatMap((q, k) => {
      const p = points.at(k - 1), [sp, sq] = [side(p), side(q)], t = sp / (sp - sq), cross = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      return sp >= 0 ? sq >= 0 ? [q] : [cross] : sq >= 0 ? [cross, q] : [];
    });
  }, ring);
}
/** What a round window shows of a view, with the edge of the window round it. */
export function closeUp({ primitives, materials, fluid }, { centre, radius, without }) {
  const seen = primitives.flatMap((one) => {
    if (one.id === without) return [];
    if (one.type === "circle") {
      const away = Math.hypot(one.centre[0] - centre[0], one.centre[1] - centre[1]);
      if (away + one.radius <= radius) return [one];
      if (away - one.radius >= radius) return [];
    }
    const points = one.type === "circle" ? arc(...one.centre, one.radius, 0, 360) : one.points;
    if (one.type !== "circle" && points.every((point) => inside(point, centre, radius))) return [one];
    return piecesIn(one.closed ? [...points, points[0]] : points, centre, radius).map((piece) => ({ id: one.id, type: "path", role: one.role, points: piece, closed: false }));
  });
  const rings = (all) => all.map((ring) => ringIn(ring, centre, radius)).filter((ring) => ring.length > 2);
  return { primitives: [...seen, { id: "window", type: "circle", role: "secondary", centre, radius }],
    materials: materials.map((one) => ({ ...one, rings: rings(one.rings) })).filter((one) => one.rings.length), fluid: rings(fluid) };
}

/** The two rings of a ball bearing with the ball between them. */
function ballBearing(s, m, [x0, x1, z0, z1], ball) {
  const x = (x0 + x1) / 2, z = (z0 + z1) / 2, groove = ball + 0.5, land = ball * 0.75, up = Math.acos(land / groove) * 180 / Math.PI;
  s.cut("race", m([[x0, z0], [x - land, z0], ...arc(x, z, groove, 180 + up, 180 - up), [x - land, z1], [x0, z1]]));
  s.cut("race", m([[x1, z0], [x + land, z0], ...arc(x, z, groove, -up, up), [x + land, z1], [x1, z1]]));
  s.circle("race", ...m([[x, z]])[0], ball);
}

/** The pump's section with its finer parts. `fluid` is given apart: the oil in its chamber, and the sewage. */
export function finePump(base) {
  const s = sheet(), coarse = new Set(["seal", "bearing", "ring", "claw", "winding"]), solid = new Set([...coarse, "stator", "rotor"]);
  s.keep(base.primitives.filter(({ id }) => !coarse.has(id)));
  s.both((m) => {
    ballBearing(s, m, [22, 62, 406, 434], 9);
    ballBearing(s, m, [22, 46, 714, 740], 7);
    // Two seals back to back, pushed apart by one spring. Each has a ring that stands still in its plate and one that turns.
    for (const [z0, up, bore] of [[289, 1, 40], [403, -1, 42]]) {
      const block = (x0, from, x1, to) => m(rect(x0, z0 + up * from, x1, z0 + up * to));
      s.cut("cup", m([[27, 0], [bore, 0], [bore, 15], [37, 15], [37, 2], [27, 2]].map(([x, t]) => [x, z0 + up * t])), -1);
      s.cut("seat", block(27, 2, 37, 14));
      s.cut("face", block(24, 14, 36, 22), -1);
      s.shape("spring", block(22, 22, 37, 25));
    }
    for (let z = 319; z <= 373; z += 9) s.circle("spring", m([[30, 0]])[0][0], z, 2.8);
    // Stator and rotor are stacks of sheets. The ends of the windings stand out of the stack, set in resin.
    for (let z = 498; z < 670; z += 8) { s.line("sheets", m([[97, z], [170, z]]), "secondary"); s.line("rotor", m([[22, z], [91, z]]), "secondary"); }
    for (const [z, up] of [[670, 1], [490, -1]]) {
      s.shape("winding", m([[106, z], [106, z + up * 18], [118, z + up * 30], [148, z + up * 30], [160, z + up * 18], [160, z]]));
      for (const [row, xs] of [[6, 6], [14, 6], [22, 4]]) for (let i = 0; i < xs; i++) s.circle("winding", m([[133 + (i - (xs - 1) / 2) * 7.8, 0]])[0][0], z + up * row, 2.9, "secondary");
    }
    for (const z of [476, 670]) s.cut("endring", m(rect(60, z, 91, z + 14)), -1);
    s.cut("wear", m(rect(87.5, 150, 96, 171)));
    s.shape("key", m(rect(16, 240, 28, 276)), "secondary");
  });
  s.cut("screw", rect(-21.5, 214, 21.5, 236));
  s.shape("screw", rect(-7, 214, 7, 272), "hidden");
  s.circle("solid", 112, 230, 37.5, "hidden");
  // The claw narrows upwards inside, so its weight draws the pump's flange against the foot. The ring closes what is left.
  s.cut("claw", [[312, 360], [312, 398], [384, 398], [384, 360], [369, 360], [364.5, 373], [332, 373], [332, 360]], -1);
  for (const at of [(z) => z, (z) => 460 - z]) s.cut("lip", [[332, 306], [338, 306], [342, 301], [346, 301], [346, 308], [342, 311], [340, 320], [332, 320]].map(([x, z]) => [x, at(z)]), -1);
  const { primitives, materials } = s.done(), wall = [[40, 306], [144, 306], [144, 388], [42, 388], [37, 388], [37, 381], [37, 378], [22, 378], [22, 314], [37, 314], [37, 304], [40, 304]];
  return { primitives, materials: [...base.materials.filter(({ id }) => !solid.has(id)), ...materials], oil: [wall, wall.map(([x, z]) => [-x, z])], sewage: base.fluid };
}

/** The disc's section with its finer parts. `under` is the underside of the membrane at each distance from the middle. */
export function fineDiffuser(base, under, air) {
  const s = sheet(), coarse = new Set(["membrane", "slit", "thread", "saddle"]);
  s.keep(base.primitives.filter(({ id }) => !coarse.has(id)));
  const teeth = [[12.5, 67], ...[67, 71, 75, 79].flatMap((z) => [[15, z + 2], [12.5, z + 4]])];
  const rs = Array.from({ length: 66 }, (_, i) => Math.max(3.5, i * 2)).slice(1), thick = 2.6;
  s.both((m) => {
    s.cut("thread", m([[8, 67], ...teeth, [12.5, 88], [22, 88], [22, 100], [8, 100]]));
    s.cut("saddle", m([[8, 54.4], ...arc(0, 0, 55, 81.6, 8), ...arc(0, 0, 60, 8, 62), [26, 58], [26, 84], [12.5, 84], ...teeth.slice().reverse(), [12.5, 66], [8, 66]]), -1);
    s.cut("gasket", m(rect(14, 84, 22, 88)));
    s.circle("gasket", ...m([[57.5 * Math.cos(1.2), 57.5 * Math.sin(1.2)]])[0], 2.2);
    // The stem of the valve goes through the middle of the membrane, which goes over the rim and in under it.
    s.cut("membrane", m([...rs.map((r) => [r, under(r)]), [130.4, 106], [130.4, 89.6], [125, 89.6], [125, 87], [132.6, 87], [133.6, 88], [133.6, 107], ...rs.map((r) => [r, under(r) + thick]).reverse()]), -1);
    for (let r = 34; r <= 124; r += 6) for (const half of air ? [-0.5 * air, 0.5 * air] : [0]) s.line("slit", m([[r + half, under(r)], [r + half, under(r) + thick]]));
    s.cut("pad", m(rect(3.5, under(0) - 6, 13, under(0))));
    s.cut("stop", m(rect(4.4, 92.4, 8, 95.4)), -1);
  });
  const { primitives, materials } = s.done();
  return { primitives, materials: [...base.materials.filter(({ id }) => !coarse.has(id)), ...materials], air: base.fluid };
}

const cpheeo = "SEW-2013-A:5.12.3.18", eddy = "ME-2003:F5-56";

/**
 * The close-ups of each asset. `pieces` go on from the numbers of the asset's parts: `[primitive id, name, what is known of it, source,
 * the part it is a piece of]`. A callout is `[part or piece, side, point]`, and `stays` says that a close-up stays where it is when the pump goes up.
 */
export const DETAILS = {
  "pump-submersible": {
    pieces: [
      ["race", "Ball bearing", "Balls between an inner ring that turns and an outer one that does not", undefined, "bearing"],
      ["sheets", "Stator sheets", "A stack of thin steel sheets, which keeps down the heat", undefined, "stator"],
      ["winding", "Winding", "Wire, set in resin; class F", cpheeo, "stator"],
      ["rotor", "Rotor", "Turned by the field of the stator, across a narrow gap"],
      ["endring", "Rotor end ring", "Joins the bars in the rotor", undefined, "rotor"],
      ["shaft", "Shaft", "Carries the rotor and the impeller"],
      ["chamber", "Oil chamber", "Keeps the sewage two seals away from the motor. Water in its oil means that the lower seal leaks"],
      ["seat", "Fixed seal ring", "Silicon carbide; stands still in its plate", cpheeo, "seal"],
      ["face", "Turning seal ring", "Silicon carbide; turns with the shaft and runs on the fixed one", cpheeo, "seal"],
      ["spring", "Seal spring", "Keeps the rings of both seals pressed together", undefined, "seal"],
      ["cup", "Rubber cup", "Seals the fixed ring into its plate", undefined, "seal"],
      ["wear", "Wear ring", "Keeps the gap round the impeller’s eye small, and can be changed", undefined, "casing"],
      ["key", "Key", "Turns the impeller with the shaft", undefined, "impeller"],
      ["screw", "Impeller screw", "Holds the impeller on the end of the shaft", undefined, "impeller"],
      ["solid", "Largest solid", "A ball of 75 mm goes through", cpheeo],
      ["lip", "Lip", "Lies against the foot and closes the gap between the two faces", undefined, "ring"],
    ],
    views: [
      { id: "motor", name: "Motor", centre: [100, 640], radius: 128, fluid: () => [], note: "Sheets and wires are a texture, not a number of them.",
        callouts: () => [["race", "left", [34, 727]], ["shaft", "left", [8, 690]], ["endring", "left", [68, 678]], ["rotor", "left", [50, 590]], ["winding", "right", [148, 684]], ["sheets", "right", [150, 610]], ["motor", "right", [178, 560]]] },
      { id: "seals", name: "Seal chamber", centre: [84, 350], radius: 95, without: "solid", fluid: ({ oil }) => oil, note: "Tinted: the oil.", tint: "oil", labels: [{ at: [94, 344], text: "Oil" }],
        callouts: () => [["shaft", "left", [10, 390]], ["face", "left", [29, 385]], ["spring", "left", [30, 346]], ["seat", "left", [31, 297]], ["cup", "left", [38.5, 293]], ["race", "right", [56, 424]], ["chamber", "right", [152, 350]], ["impeller", "right", [110, 273]]] },
      { id: "impeller", name: "Impeller", centre: [62, 215], radius: 125, fluid: ({ sewage }) => sewage, note: "Tinted: the way of the sewage.",
        arrows: ({ lift }) => lift ? [] : [{ from: [0, 114], to: [0, 172] }],
        callouts: () => [["shaft", "left", [-8, 300]], ["key", "left", [18, 262]], ["screw", "left", [-14, 225]], ["wear", "right", [92, 160]], ["impeller", "right", [115, 273]], ["solid", "right", [146, 246]], ["casing", "right", [150, 158]]] },
      { id: "coupling", name: "Coupling", centre: [350, 350], radius: 80, stays: true, fluid: ({ sewage }) => sewage, note: "Tinted: the way of the sewage.",
        callouts: ({ lift }) => [["claw", "right", [376, 385 + lift]], ["foot", "right", [355, 340]], ["casing", "left", [322, 345 + lift]], ["lip", "left", [335, 316 + lift]], ["rail", "left", [370, 415]]] },
    ],
  },
  "diffuser-disc": {
    pieces: [
      ["slit", "Slit", "The air opens it by stretching the membrane, and it shuts without air", eddy, "membrane"],
      ["pad", "Valve pad", "Comes down on the hole when the air stops, so that no water runs back into the pipe", eddy, "limiter"],
      ["stop", "Stop", "Lets the valve rise only so far. Air goes past beside it", undefined, "thread"],
      ["gasket", "Rubber seals", "One on the pipe round its hole, one under the disc"],
    ],
    views: [
      { id: "rim", name: "Rim", centre: [115, 104], radius: 27, note: "Tinted: the way of the air.", fluid: ({ air }) => air,
        arrows: ({ air }) => air > 0.6 ? [{ from: [97, 110], to: [112, 110] }] : [],
        callouts: (_, under) => [["membrane", "right", [128.5, under(128) + 1.3]], ["clamp", "right", [136, 98]], ["disc", "left", [112, 104]], ["slit", "left", [106, under(106) + 1.3]]] },
      { id: "valve", name: "Valve", centre: [0, 104], radius: 30, note: "Tinted: the way of the air.", fluid: ({ air }) => air,
        arrows: ({ air }) => air > 0.6 ? [-1, 1].map((k) => ({ from: [k * 9, 103], to: [k * 23, 103] })) : [],
        callouts: (_, under) => [["limiter", "right", [14, under(0) + 4.4]], ["pad", "left", [-10, under(0) - 3]], ["stop", "right", [6.2, 94]], ["thread", "left", [-15, 94]], ["membrane", "left", [-26, under(26) + 1.3]], ["disc", "right", [27, 104]]] },
      { id: "saddle", name: "Saddle", centre: [28, 44], radius: 62, note: "Tinted: the way of the air.", fluid: ({ air }) => air, arrows: () => [{ from: [0, -6], to: [0, 40] }],
        callouts: () => [["thread", "left", [-10, 76]], ["saddle", "right", [42, 40]], ["gasket", "right", [18, 86]], ["wedge", "right", [68, 3]], ["pipe", "left", [-20, 48.4]], ["disc", "right", [60, 104]]] },
    ],
  },
};
