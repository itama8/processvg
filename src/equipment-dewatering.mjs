// Machines that take water out of sludge: a solid-bowl centrifuge, a filter press and a belt press.
// Millimetres. Each is drawn lengthwise with x along the machine and y up.
import { arc, brokenOff, freeze, rect, sheet } from "./equipment-draft.mjs";

// ---------------------------------------------------------------------------------------------------------------------
// Solid-bowl centrifuge, countercurrent. ME-2003:F14-40(a) for the parts. The axis is at y = 0.

let C = freeze({ bowl: 250, wall: 18, left: -900, cone: 480, right: 1180, small: 138, hub: 118, hubWall: 14, pond: 168, pitch: 150, shaft: 62, feed: 34, cover: 390,
  base: -760, length: 2990, coverLeft: -1050, coverRight: 1270 });
const bowlAt = (x) => x <= C.cone ? C.bowl : C.bowl + (C.small - C.bowl) * (x - C.cone) / (C.right - C.cone);
/** Where the cone comes up out of the liquid. */
const beach = () => C.cone + (C.bowl - C.pond) / (C.bowl - C.small) * (C.right - C.cone);

function centrifugeSection() {
  const s = sheet(), { wall, left, right, cone, hub, hubWall, pond, shaft, feed, cover, coverLeft, coverRight, base } = C, port = [1060, 1130];
  // The scroll behind the cut: each turn as far as the hub does not hide it.
  const starts = Array.from({ length: Math.floor((right - left - 60) / C.pitch) }, (_, i) => left + 40 + i * C.pitch);
  for (const x0 of starts) {
    for (const upper of [true, false]) {
      const points = Array.from({ length: 13 }, (_, i) => { const a = (upper ? i / 12 : 1 - i / 12) * 75 * Math.PI / 180, x = x0 + C.pitch * (upper ? a : Math.PI - a) / (2 * Math.PI); return [x, (upper ? 1 : -1) * (bowlAt(x) - 6) * Math.cos(a)]; }).filter(([, y]) => Math.abs(y) > hub);
      if (points.length > 1 && points.every(([x]) => x < right)) s.line("scroll", points, "secondary");
    }
  }
  for (const k of [1, -1]) {
    const m = (points) => points.map(([x, y]) => [x, k * y]);
    // The bowl, in one piece on each side of the openings that the cake leaves by.
    s.cut("bowl", m([[left, C.bowl], [cone, C.bowl], [port[0], bowlAt(port[0])], [port[0], bowlAt(port[0]) + wall], [cone, C.bowl + wall], [left, C.bowl + wall]]));
    s.cut("bowl", m([[port[1], bowlAt(port[1])], [right, C.small], [right, shaft + 16], [right + 200, shaft + 16], [right + 200, shaft + 30], [right + 22, shaft + 30], [right + 22, C.small + wall], [port[1], bowlAt(port[1]) + wall]]));
    // The end that the centrate leaves by. Its weir plate sets how deep the liquid stands.
    s.cut("bowl", m([[left, C.bowl + wall + 30], [left - 34, C.bowl + wall + 30], [left - 34, 222], [left, 222]]));
    s.cut("bowl", m([[left, 128], [left - 34, 128], [left - 34, shaft + 30], [left - 250, shaft + 30], [left - 250, shaft + 16], [left, shaft + 16]]));
    s.shape("weir", m(rect(left - 48, pond, left - 34, 238)));
    s.shape("bolt", m(rect(left - 58, 226, left - 48, 236)), "secondary");
    // The hub of the scroll has openings where the feed comes out of it.
    s.cut("hub", m([[left + 20, hub - hubWall], [360, hub - hubWall], [360, hub], [left + 20, hub]]), -1);
    s.cut("hub", m([[450, hub - hubWall], [right - 16, hub - hubWall], [right - 16, hub], [450, hub]]), -1);
    s.cut("hub", m([[left + 20, hub - hubWall], [left + 20, 0], [left + 40, 0], [left + 40, hub - hubWall]]), -1);
    s.line("hub", m([[300, feed + 12], [300, hub - hubWall]])); s.line("hub", m([[520, feed + 12], [520, hub - hubWall]]));
    for (const [i, x0] of starts.entries()) {
      const x = x0 + (k > 0 ? 0 : C.pitch / 2);
      if (x > right - 40 || x > port[0] - 20 && x < port[1] + 20) continue;
      s.cut("scroll", m([[x - 4, hub], [x + 4, hub], [x + 4, bowlAt(x + 4) - 5], [x - 4, bowlAt(x - 4) - 5]]));
    }
    s.line("shaft", m([[left - 480, 44], [left + 20, 44]]));
    s.line("feed", m([[430, feed], [right + 680, feed]])); s.line("feed", m([[430, feed], [430, feed + 8], [right + 680, feed + 8], [right + 680, feed]]));
    // Where the bowl turns: a bearing at each end, outside the cover.
    for (const x of [left - 230, right + 110]) { s.shape("bearing", m(rect(x, shaft + 30, x + 70, shaft + 74))); s.circle("bearing", x + 35, k * (shaft + 52), 18); }
    s.flow(m([[left, pond], [left, C.bowl], [cone, C.bowl], [beach(), pond]]));
  }
  for (const x of [left - 250, right + 90]) s.shape("bearing", rect(x, base + 190, x + 110, -92));
  for (const x of [left - 250, right + 90]) s.shape("bearing", rect(x, 92, x + 110, 160));
  // The gearbox lets the scroll turn a little slower than the bowl.
  s.shape("gearbox", rect(left - 480, -150, left - 260, 150)); s.shape("gearbox", rect(left - 500, -120, left - 480, 120));
  for (const y of [-100, -50, 50, 100]) s.line("gearbox", [[left - 470, y], [left - 270, y]], "secondary");
  s.shape("sheave", rect(right + 230, -190, right + 330, 190)); for (const x of [255, 280, 305]) s.line("sheave", [[right + x, -190], [right + x, 190]], "secondary");
  // Cover, with a chamber at each end for what leaves there.
  const coneRim = bowlAt(1020) + wall + 14, under = base + 190;
  s.line("cover", [[coverLeft, 95], [coverLeft, cover], [coverRight, cover], [coverRight, 95]]);
  s.line("cover", [[coverLeft, -95], [coverLeft, base + 30], [-840, base + 30], [-840, -cover], [1020, -cover], [1020, base + 30], [coverRight, base + 30], [coverRight, -95]]);
  s.line("cover", [[-840, cover], [-840, C.bowl + wall + 12]]); s.line("cover", [[-840, -cover], [-840, -C.bowl - wall - 12]]);
  s.line("cover", [[1020, cover], [1020, coneRim]]); s.line("cover", [[1020, -cover], [1020, -coneRim]]);
  for (const [a, b] of [[-1500, coverLeft], [-840, 1020], [coverRight, 1620]]) { s.shape("base", rect(a, base + 40, b, under)); s.line("base", [[a, base + 56], [b, base + 56]], "secondary"); s.line("base", [[a, under - 16], [b, under - 16]], "secondary"); }
  for (const x of [-1420, -560, 740, 1480]) { s.shape("mount", rect(x, base, x + 90, base + 40)); }
  s.line("floor", [[-1560, base], [coverLeft, base]], "section"); s.line("floor", [[-840, base], [1020, base]], "section"); s.line("floor", [[coverRight, base], [1860, base]], "section");
  s.flow(rect(430, -feed, right + 680, feed));
  return s.done();
}
/** Across the cylinder, seen towards the cone. */
function centrifugeAcross() {
  const s = sheet(), { bowl, wall, hub, hubWall, pond, feed, cover } = C, ringOf = (r) => arc(0, 0, r, 0, 357.5);
  for (const [r, role] of [[bowl + wall, "section"], [bowl, "section"], [hub, "section"], [hub - hubWall, "section"], [feed + 8, "section"], [feed, "section"], [pond, "secondary"]]) s.circle(r === pond ? "pond" : "bowl", 0, 0, r, role);
  s.line("scroll", ringOf(bowl - 6).slice(0, 100), "secondary");
  s.line("cover", [[-cover, -cover], ...arc(0, 0, cover, 180, 0), [cover, -cover], [-cover, -cover]]);
  s.line("cover", [[-cover - 40, 0], [-cover, 0]]); s.line("cover", [[cover, 0], [cover + 40, 0]]);
  s.line("turn", arc(0, 0, 325, 60, 120), "secondary"); s.line("turn", [[-150, 298], [-162.5, 281.5], [-141, 278]], "secondary");
  const view = s.done();
  view.materials.push({ id: "bowl", rings: [ringOf(bowl + wall), ringOf(bowl)], lean: 1 }, { id: "hub", rings: [ringOf(hub), ringOf(hub - hubWall)], lean: -1 });
  // A ring of liquid, held against the bowl by its turning. The solids lie against the wall.
  for (let i = 0; i < 24; i++) { const a = [0, 1].map((k) => (i + k) * 15); view.fluid.push([...arc(0, 0, bowl, a[0], a[1]), ...arc(0, 0, pond, a[1], a[0])]); }
  view.fluid.push(ringOf(feed));
  return view;
}

function centrifugeElevation() {
  const s = sheet(), { left, right, cover, coverLeft, coverRight, base } = C, under = base + 190;
  s.shape("cover", [[coverLeft, -60], [coverLeft, cover - 60], ...arc(coverLeft + 60, cover - 60, 60, 180, 90).slice(1), ...arc(coverRight - 60, cover - 60, 60, 90, 0), [coverRight, -60]]);
  s.shape("cover", [[coverLeft, -60], [coverRight, -60], [coverRight, under], [coverLeft, under]]);
  for (const x of [-840, 1020]) s.line("cover", [[x, cover], [x, under]], "secondary");
  for (const x of [-900, -300, 300, 900]) s.shape("handle", rect(x, -72, x + 60, -48));
  for (const x of [left - 250, right + 90]) { s.shape("bearing", rect(x, under, x + 110, -40)); s.shape("bearing", [[x, -40], [x, 60], [x + 20, 130], [x + 90, 130], [x + 110, 60], [x + 110, -40]]); }
  s.shape("gearbox", rect(left - 480, -150, left - 260, 150)); s.shape("gearbox", rect(left - 500, -120, left - 480, 120)); s.line("gearbox", [[left - 260, -30], [left - 250, -30]]);
  s.shape("guard", rect(right + 215, under, right + 345, 215));
  s.shape("feed", rect(right + 345, -42, right + 680, 42)); s.shape("feed", rect(right + 660, -80, right + 684, 80));
  for (const [x0, x1] of [[coverLeft, -840], [1020, coverRight]]) { s.shape("chute", rect(x0 + 10, base - 90, x1 - 10, base + 40)); }
  s.shape("base", rect(-1500, base + 40, 1620, under)); for (const y of [base + 56, under - 16]) s.line("base", [[-1500, y], [1620, y]], "secondary");
  for (const x of [-1420, -560, 740, 1480]) s.shape("mount", rect(x, base, x + 90, base + 40));
  s.line("floor", [[-1600, base], [coverLeft, base]], "section"); s.line("floor", [[-840, base], [1020, base]], "section"); s.line("floor", [[coverRight, base], [1880, base]], "section");
  const view = s.done();
  view.materials.push(...[[-1600, coverLeft], [-840, 1020], [coverRight, 1880]].map(([a, b]) => ({ id: "floor", rings: [rect(a, base - 90, b, base)], lean: 1, pitch: 1.3 })));
  return view;
}
function centrifugePlan() {
  const s = sheet(), { left, right, cover, coverLeft, coverRight } = C;
  s.shape("cover", rect(coverLeft, -cover, coverRight, cover));
  for (const y of [-120, 120]) s.line("cover", [[coverLeft, y], [coverRight, y]], "secondary");
  for (const x of [-840, 1020]) s.line("cover", [[x, -cover], [x, cover]], "secondary");
  for (const x of [left - 250, right + 90]) s.shape("bearing", rect(x, -190, x + 110, 190));
  s.shape("gearbox", rect(left - 480, -150, left - 260, 150)); s.shape("gearbox", rect(left - 500, -120, left - 480, 120));
  s.line("base", [[coverLeft, -480], [-1500, -480], [-1500, 480], [coverLeft, 480]]); s.line("base", [[coverLeft, 480], [1620, 480], [1620, 215]]); s.line("base", [[1620, -900], [1620, -930], [560, -930], [560, -480], [-1500, -480]]);
  // The motor stands beside the bowl, and turns it by belts.
  s.shape("guard", rect(right + 215, -900, right + 345, 215));
  s.shape("motor", rect(760, -850, 1280, -560)); s.shape("motor", rect(690, -820, 760, -590)); s.shape("motor", rect(1280, -745, 1395, -665)); for (let y = -830; y <= -580; y += 25) s.line("motor", [[780, y], [1260, y]], "secondary");
  s.shape("feed", rect(right + 345, -42, right + 680, 42)); s.shape("feed", rect(right + 660, -80, right + 684, 80));
  return s.done();
}

const spin = "ME-2003:F14-40", turn = "ME-2003:14-13/1";
export const CENTRIFUGE = {
  about: {
    name: "Dewatering centrifuge",
    summary: "The bowl spins fast, so the solids settle on its wall. A scroll inside turns a little slower and pushes them up the cone and out, while the liquid runs over a weir at the other end.",
    unit: "mm",
    parts: [
      ["bowl", "Bowl", "A cylinder with a cone at one end, turned at high speed", spin],
      ["scroll", "Scroll", "Moves the cake along the wall", spin],
      ["hub", "Scroll hub", "Hollow. The feed leaves it where the cone begins", turn],
      ["feed", "Feed pipe", "Stands still inside the turning parts", spin],
      ["weir", "Weir plates", "Changed or turned to set how deep the liquid stands", spin],
      ["gearbox", "Gearbox", "Makes the small difference in speed between bowl and scroll", spin],
      ["sheave", "Drive sheave", "The motor's belts turn the bowl here", spin],
      ["bearing", "Main bearings", "One at each end of the bowl"],
      ["cover", "Cover", "Still. It keeps cake and centrate apart", spin],
      ["base", "Base on mounts", "Rubber mounts keep the shaking out of the floor"],
    ],
    notes: ["Tinted: the sludge going in, and the ring of liquid held against the bowl.", "This one is countercurrent: solids and liquid leave at opposite ends. In a cocurrent one they travel the same way first (ME-2003:F14-40).", "Below: the same machine across its cylinder, larger."],
  },
  sizes: C,
  views: { section: centrifugeSection, across: centrifugeAcross, elevation: centrifugeElevation, plan: centrifugePlan },
  adjust: {
    // The liquid has to stay below the cake's way out, or it would leave with the cake.
    settings: [{ key: "liquid", name: "Liquid", unit: "mm", min: 40, max: 110, step: 2, value: 82, on: "section", along: "y" },
      { key: "pitch", name: "Scroll pitch", unit: "mm", min: 100, max: 240, step: 5, value: 150, on: "section", along: "x" }],
    resize: ({ liquid, pitch }) => ({ pond: C.bowl - liquid, pitch }), put: (sizes) => { C = sizes; },
  },
  table: () => [["Bowl inside", "⌀ 500 mm"], ["Bowl length", "2080 mm"], ["Liquid ring", `${C.bowl - C.pond} mm deep`], ["Scroll pitch", `${C.pitch} mm`], ["Base", "3120 mm long"]],
  layout: () => ({
    section: { placements: [["section", 0.142, [262, 116]], ["across", 0.21, [280, 336]]],
      callouts: [["right", [255, -45], 330, 1], ["top", [C.pitch * Math.round(1050 / C.pitch) - 860, 215]], ["top", [560, 112]], ["top", [1700, 0]], ["left", [-945, Math.max(200, C.pond + 10)], 60], ["left", [-1300, 60], 100], ["right", [1460, 60], 66], ["left", [-1095, 125], 26], ["top", [820, 390]], ["left", [-1250, -650], 206]],
      columns: { top: 24 },
      arrows: [{ from: [1960, 0], to: [1880, 0] }, { from: [-945, -500], to: [-945, -900] }, { from: [1145, -500], to: [1145, -900] }] },
    outside: {
      title: "In its cover, from beside and from above", placements: [["elevation", 0.12, [256, 104]], ["plan", 0.12, [256, 298]]],
      axes: [[0, [-1500, 0], [2000, 0]], [1, [-1580, 0], [2000, 0]]],
      dimensions: [
        { axis: "y", from: [1880, -760], to: [1270, 390], position: 526, text: "1150", beside: true },
        { on: 1, axis: "x", from: [-1500, -480], to: [1620, -930], position: 428, text: "3120", beside: true },
      ],
      labels: [{ at: [-945, -1010], text: "Centrate" }, { at: [1145, -1010], text: "Cake" }, { at: [2010, 110], text: "Sludge" }],
    },
  }),
};

// ---------------------------------------------------------------------------------------------------------------------
// Recessed-plate filter press. ME-2003:14-13/3, figures 14-43 for the machine and 14-44 for a plate, SEW-2013-A:6.7.8 for how it works.

let F = freeze({ open: 0, plate: 1000, thick: 60, recess: 15, rim: 90, eye: 60, ports: 32, count: 20, head: 120, axis: 1350, bracket: 2500, ram: 60, stroke: 700, length: 3250 });
/** Along the press: the first plate, the end of the last, the moving head as it stands now, and where that is when closed. */
const along = () => { const last = F.head + F.count * F.thick; return { first: F.head, last, moving: last + F.open + F.head, closed: last + F.head }; };

/** Three plates and the ends of two more, cut through the middle of the feed eye and one corner. Two bands of the height are shown. */
function plateSection() {
  const s = sheet(), { thick, recess, rim, eye, ports } = F, half = F.plate / 2, cloth = 4;
  // The upper band is around the eye. The lower one, at the edge, is moved up to it.
  const bands = [[-190, 210, 0], [-half - 14, -half + 230, 60]];
  for (const [low, high, lift] of bands) {
    const at = (points) => points.map(([x, y]) => [x, y + lift]);
    const edge = low < -half;
    for (let i = 0; i < 4; i++) {
      const x0 = (i - 2) * thick, x1 = x0 + thick, m = (a, b) => at([[x0 + recess, a], [x1 - recess, a], [x1 - recess, b], [x0 + recess, b]]);
      if (!edge) {
        s.cut("plate", m(eye, high), i % 2 ? 1 : -1); s.cut("plate", m(low, -eye), i % 2 ? 1 : -1);
        for (const k of [-1, 1]) for (const [a, b] of [[eye, high], [low, -eye]]) { const x = k < 0 ? x0 + recess - cloth : x1 - recess + cloth; s.line("cloth", at([[x, a], [x, b]]), "hidden"); }
        for (const y of [-eye, eye]) s.line("cloth", at([[x0 + recess - cloth, y], [x1 - recess + cloth, y]]), "hidden");
        for (const y of [-eye, eye]) s.line("plate", at([[x0 + recess, y], [x1 - recess, y]]));
      } else {
        // The rims meet and seal, with the cloth between them. Below the chamber a corner port takes the filtrate along.
        const top = -half + rim, port = -half + 45;
        s.cut("plate", at([[x0, port + ports / 2], [x1, port + ports / 2], [x1, top - 12], [x1 - recess, top + 14], [x1 - recess, high], [x0 + recess, high], [x0 + recess, top + 14], [x0, top - 12]]), i % 2 ? 1 : -1);
        s.cut("plate", at([[x0, -half], [x1, -half], [x1, port - ports / 2], [x0, port - ports / 2]]), i % 2 ? 1 : -1);
        for (const [x, k] of [[x0 + recess - cloth, 1], [x1 - recess + cloth, -1]]) s.line("cloth", at([[x, high], [x, top + 16], [x - k * (recess - cloth), top - 8]]), "hidden");
        s.line("drainage", at([[x0 + thick / 2 - 4, top + 50], [x0 + thick / 2 - 4, port + ports / 2]]), "secondary"); s.line("drainage", at([[x0 + thick / 2 + 4, top + 50], [x0 + thick / 2 + 4, port + ports / 2]]), "secondary");
        for (const y of [top + 50, top + 80, top + 110]) s.line("drainage", at([[x0 + recess, y], [x1 - recess, y]]), "secondary");
      }
    }
    // Sludge fills the chambers between the plates, and what stays there is the cake.
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * thick, r = recess - cloth;
      if (!edge) { s.flow(at(rect(x - r, eye, x + r, high))); s.flow(at(rect(x - r, low, x + r, -eye))); }
      else s.flow(at([[x - r, high], [x + r, high], [x + r, -half + rim + 14], [x, -half + rim - 6], [x - r, -half + rim + 14]]));
    }
    if (!edge) s.flow(at(rect(-2 * thick + recess - cloth, -eye, 2 * thick - recess + cloth, eye)));
  }
  s.line("break", brokenOff([-2 * thick - 30, 210], [2 * thick + 30, 210], 8), "secondary");
  s.line("break", brokenOff([-2 * thick - 30, -190], [2 * thick + 30, -190], 8), "secondary");
  s.line("break", brokenOff([-2 * thick - 30, -half + 290], [2 * thick + 30, -half + 290], 8), "secondary");
  return s.done();
}
/** One plate from the front. */
function plateFace() {
  const s = sheet(), half = F.plate / 2, { rim, eye, ports } = F, inner = half - rim;
  s.shape("plate", rect(-half, -half, half, half)); s.shape("plate", rect(-inner, -inner, inner, inner));
  s.circle("eye", 0, 0, eye);
  for (const x of [-1, 1]) for (const y of [-1, 1]) s.circle("port", x * (half - 45), y * (half - 45), ports / 2);
  // Cloth over the recess, with a corner folded back to show the pips below it.
  s.line("cloth", [[-inner, -inner + 330], [-inner + 330, -inner]]); s.line("cloth", [[-inner, -inner + 330], [-inner + 300, -inner + 300], [-inner + 330, -inner]]);
  for (let x = -inner + 30; x < -inner + 300; x += 45) for (let y = -inner + 30; y < -inner + 300 - (x + inner); y += 45) s.circle("pip", x, y, 11, "secondary");
  for (let v = -inner + 60; v < inner; v += 60) {
    const from = Math.max(-inner, v < -inner + 300 ? -inner + 300 : -inner), hole = Math.abs(v) < eye + 14 ? Math.sqrt((eye + 14) ** 2 - v * v) : 0;
    for (const flip of [false, true]) for (const [a, b] of hole ? [[from, -hole], [hole, inner]] : [[from, inner]]) s.line("weave", flip ? [[v, a], [v, b]] : [[a, v], [b, v]], "secondary");
  }
  for (const k of [-1, 1]) { s.shape("handle", rect(Math.min(k * half, k * (half + 110)), 20, Math.max(k * half, k * (half + 110)), 90)); }
  return s.done();
}

function pressElevation() {
  const s = sheet(), press = along(), { axis, plate, thick, count, head, bracket } = F, half = plate / 2, low = axis - half, high = axis + half;
  s.shape("head", rect(0, low - 60, head, high + 60)); s.line("head", [[head - 24, low - 60], [head - 24, high + 60]], "secondary");
  for (let i = 0; i < count; i++) { const x = press.first + i * thick; s.shape("plate", rect(x, low, x + thick, high)); s.shape("handle", rect(x + 15, axis + 62, x + thick - 15, axis + 100), "secondary"); }
  s.shape("moving-head", rect(press.last + F.open, low - 40, press.moving, high + 40));
  s.shape("beam", rect(head, axis - 40, bracket, axis + 60));
  s.shape("ram", rect(press.moving, axis - F.ram - 20, bracket, axis - 40)); s.shape("ram", rect(press.moving, axis + 60, bracket, axis + F.ram + 20));
  s.shape("bracket", rect(bracket, low - 60, bracket + 110, high + 60));
  s.shape("cylinder", rect(bracket + 110, axis - 150, bracket + 700, axis + 150)); s.shape("cylinder", rect(bracket + 700, axis - 175, bracket + 740, axis + 175));
  s.shape("feed", rect(-190, axis - 55, 0, axis + 55)); s.shape("feed", rect(-216, axis - 95, -190, axis + 95));
  for (const y of [low + 45, high - 45]) { s.shape("filtrate", rect(-190, y - 30, 0, y + 30)); s.shape("filtrate", rect(-216, y - 60, -190, y + 60)); }
  for (const x of [0, bracket]) { s.shape("leg", rect(x + 10, 24, x + 100, low - 60)); s.shape("leg", rect(x - 40, 0, x + 150, 24)); }
  // The cake falls between the plates when they are drawn apart, one after another.
  s.shape("chute", [[head + 30, low - 90], [press.closed + 620, low - 90], [press.closed + 160, 420], [head + 420, 420]]);
  s.shape("conveyor", rect(head + 330, 200, press.closed + 250, 420)); s.shape("conveyor", rect(head + 400, 0, head + 460, 200)); s.shape("conveyor", rect(press.closed + 120, 0, press.closed + 180, 200));
  s.line("floor", [[-300, 0], [bracket + 800, 0]], "section");
  const view = s.done();
  view.materials.push({ id: "floor", rings: [rect(-300, -90, bracket + 800, 0)], lean: 1, pitch: 1.3 });
  return view;
}
function pressPlan() {
  const s = sheet(), press = along(), { plate, thick, count, head, bracket } = F, half = plate / 2;
  s.shape("head", rect(0, -half - 110, head, half + 110));
  for (let i = 0; i < count; i++) { const x = press.first + i * thick; s.shape("plate", rect(x, -half, x + thick, half)); }
  s.shape("moving-head", rect(press.last + F.open, -half - 20, press.moving, half + 20));
  for (const k of [-1, 1]) { const y = k * (half + 60); s.shape("beam", rect(head, y - 35, bracket, y + 35)); }
  s.shape("ram", rect(press.moving, -F.ram - 20, bracket, F.ram + 20));
  s.shape("bracket", rect(bracket, -half - 110, bracket + 110, half + 110));
  s.shape("cylinder", rect(bracket + 110, -150, bracket + 700, 150)); s.shape("cylinder", rect(bracket + 700, -175, bracket + 740, 175));
  for (const [y, r] of [[0, 55], [-half + 45, 30], [half - 45, 30]]) { s.shape(y ? "filtrate" : "feed", rect(-190, y - r, 0, y + r)); s.shape(y ? "filtrate" : "feed", rect(-216, y - r - 35, -190, y + r + 35)); }
  return s.done();
}

const chamber = "SEW-2013-A:6.7.8", plates = "ME-2003:14-13/3", inside = "ME-2003:14-13/3";
/** A longer press is drawn smaller, to fit the sheet. */
const pressScale = () => 0.115 * Math.min(1, 3456 / (F.bracket + 956));
export const FILTER_PRESS = {
  about: {
    name: "Filter press",
    summary: "Hollowed plates are pressed together so that chambers form between them. Sludge is pumped in, water leaves through the cloths, and the cake falls out when the plates are drawn apart.",
    unit: "mm",
    parts: [
      ["plate", "Recessed plate", "Hollowed on both faces, with a rim that seals", plates],
      ["cloth", "Filter cloth", "Over both faces of every plate", chamber],
      ["eye", "Feed eye", "Joins all the chambers in one line", inside],
      ["cake", "Chamber", "Two recesses face to face. The cake is as thick as they are deep", chamber],
      ["drainage", "Drainage face", "Water runs down behind the cloth", inside],
      ["port", "Filtrate port", "In the corners. Together they make a pipe through the stack", inside],
      ["handle", "Handles", "Hang the plate on the two side beams", plates],
    ],
    notes: ["Left: three chambers, cut through the feed eye above and through a corner below. The height between is left out.", "Right: one plate from the front, with a corner of the cloth folded back.", "Tinted: the sludge.", "The volume here is fixed. In a variable one a membrane then squeezes the cake (SEW-2013-A:6.7.8)."],
  },
  sizes: F,
  views: { section: plateSection, face: plateFace, elevation: pressElevation, plan: pressPlan },
  adjust: {
    settings: [{ key: "chamber", name: "Chamber", unit: "mm", min: 25, max: 40, step: 1, value: 30, on: "section", along: "x" },
      { key: "plates", name: "Plates", unit: "", min: 8, max: 40, step: 1, value: 20, whole: true, on: "outside", along: "x" },
      { key: "open", name: "Opened", unit: "mm", min: 0, max: 700, step: 10, value: 0, on: "outside", along: "x" }],
    resize: ({ chamber, plates: count, open }) => { const bracket = 2 * F.head + count * F.thick + 1060; return { recess: chamber / 2, count, open, bracket, length: bracket + 750 }; }, put: (sizes) => { F = sizes; },
  },
  table: () => [["Plate", "1000 × 1000 × 60 mm"], ["Plates", `${F.count}, ${F.open ? `with the moving head drawn back ${F.open} mm` : "closed"}`], ["Chamber", `${2 * F.recess} mm`], ["Feed eye", "⌀ 120 mm"], ["Opening stroke", "at least 700 mm"], ["Overall", `${F.bracket + 956} mm`]],
  layout: () => ({
    section: { placements: [["section", 0.5, [164, 146]], ["face", 0.19, [396, 210]]],
      callouts: [["left", [-90, 150]], ["left", [-64 - F.recess, -130]], ["left", [-90, 34]], ["left", [0, -245], 262], ["left", [-90, -300], 306], ["left", [-60, -395], 350], ["right", [560, 55], undefined, 1]],
      arrows: [{ from: [-175, -24], to: [-60, -24] }, { from: [130, -395], to: [205, -395] }] },
    outside: {
      title: `The press, ${F.open ? "opened" : "closed"}, from beside and from above`, placements: [["elevation", pressScale(), [92, 252]], ["plan", pressScale(), [92, 350]]],
      axes: [[0, [-300, 1350], [F.bracket + 880, 1350]], [1, [-300, 0], [F.bracket + 880, 0]]],
      dimensions: [
        { axis: "x", from: [120, 1850], to: [along().last, 1850], position: 22, text: String(F.count * F.thick) },
        { axis: "y", from: [F.bracket + 800, 0], to: [F.bracket + 110, 1910], position: 132.5 + (F.bracket + 800) * pressScale(), text: "1910", beside: true },
      ],
      labels: [{ at: [-30, 1490], text: "Sludge", align: "end" }, { at: [-30, 1040], text: "Filtrate", align: "end" }, { at: [along().closed + 480, 260], text: "Cake" }],
    },
  }),
};

// ---------------------------------------------------------------------------------------------------------------------
// Belt press. SEW-2013-A:F6.17 and ME-2003:F14-41 for the zones, the rollers and what keeps the belts clean and straight.

let B = freeze({ wrap: 130, width: 1500, body: 1900, length: 4300, high: 2150, belt: 14 });
/** A roller: where, how large, and on which side the belt goes round it (1: over the top, going right). */
const rollers = ({ wrap }) => ({ lower: [["drive", 330, 1330, 130, 1], ["table", 1500, 1395, 65, 1], ["press", 2010, 1290, 170, 1], ["press", 2400, 1290 - wrap, 145, -1], ["press", 2760, 1290, 125, 1], ["press", 3080, 1290 - wrap * 110 / 130, 105, -1], ["press", 3370, 1290, 90, 1],
  ["drive", 3820, 1210, 130, 1], ["return", 3560, 700, 65, 1], ["steer", 2650, 600, 65, 1], ["tension", 1500, 760, 65, -1], ["return", 700, 640, 65, 1]],
  upper: [["return", 1700, 1810, 100, -1], ["press", 2010, 1290, 170, 1], ["press", 2400, 1290 - wrap, 145, -1], ["press", 2760, 1290, 125, 1], ["press", 3080, 1290 - wrap * 110 / 130, 105, -1], ["press", 3370, 1290, 90, 1],
  ["drive", 3800, 1580, 120, -1], ["return", 3560, 1960, 65, -1], ["steer", 2900, 1900, 65, 1], ["tension", 2300, 1960, 65, -1]] });

/** The line of a belt round its rollers. Where two belts share a roller, the outer one lies on the inner one. */
function beltPath(rollers, extra) {
  const n = rollers.length, ends = [];
  const at = (i) => { const [, x, y, r, side] = rollers[(i + n) % n]; return { x, y, side, r: r + extra(rollers[(i + n) % n]) }; };
  for (let i = 0; i < n; i++) {
    const a = at(i), b = at(i + 1), dx = b.x - a.x, dy = b.y - a.y, way = Math.atan2(dy, dx) - Math.asin((a.side * a.r - b.side * b.r) / Math.hypot(dx, dy));
    ends.push({ out: [a.x - Math.sin(way) * a.side * a.r, a.y + Math.cos(way) * a.side * a.r], into: [b.x - Math.sin(way) * b.side * b.r, b.y + Math.cos(way) * b.side * b.r] });
  }
  return rollers.flatMap((_, i) => {
    const { x, y, r, side } = at(i), from = ends[(i + n - 1) % n].into, to = ends[i].out;
    const a = Math.atan2(from[1] - y, from[0] - x) * 180 / Math.PI;
    let b = Math.atan2(to[1] - y, to[0] - x) * 180 / Math.PI;
    if (side > 0) while (b > a + 1e-6) b -= 360; else while (b < a - 1e-6) b += 360;
    return [from, ...arc(x, y, r, a, b), to];
  });
}
const shared = ([id, , , , side], own) => id === "press" ? (side === own ? 0 : B.belt) : 0;
const belts = (sizes) => { const { lower, upper } = rollers(sizes); return { lower, upper, LOWER: beltPath(lower, (one) => shared(one, 1)), UPPER: beltPath(upper, (one) => shared(one, -1)) }; };
let { lower, upper, LOWER, UPPER } = belts(B);

function beltSection() {
  const s = sheet();
  s.shape("lower-belt", LOWER); s.shape("upper-belt", UPPER);
  for (const [id, x, y, r] of [...lower, ...upper.filter(([id]) => id !== "press")]) {
    s.circle(id, x, y, r - 7); s.circle(id, x, y, r > 80 ? 28 : 20, "secondary");
    if (id === "drive") s.circle(id, x, y, r - 24, "secondary");
  }
  // The belt runs on a grid of bars while water drains through it by its own weight. Ploughs turn the sludge over.
  s.shape("grid", rect(500, 1392, 1400, 1412), "secondary"); for (let x = 540; x < 1400; x += 80) s.shape("grid", rect(x, 1412, x + 26, 1444), "secondary");
  for (const x of [900, 1080, 1260]) { s.shape("plough", [[x, 1476], [x + 16, 1476], [x + 16, 1590], [x, 1590]]); s.line("plough", [[x + 8, 1590], [x + 8, 1660]]); }
  s.line("plough", [[840, 1660], [1360, 1660]]);
  // Sludge and polymer meet before the belt, in a small tank with a slow mixer.
  s.line("floc", [[130, 1560], [130, 2050]]); s.line("floc", [[130, 1560], [420, 1560]]); s.line("floc", [[470, 1950], [470, 2050]]); s.line("floc", [[420, 1560], [470, 1610], [470, 1950], [690, 1800], [690, 1560]]);
  s.line("floc", [[300, 1640], [300, 2110]]); s.shape("floc", rect(215, 1660, 385, 1690)); s.shape("floc", rect(240, 2110, 360, 2250));
  s.line("feed", [[-60, 1700], [130, 1700]]); s.line("feed", [[-60, 1780], [130, 1780]]); s.shape("feed", rect(-86, 1665, -60, 1815));
  // Trays carry off the water that comes through, and what washed the belts.
  s.line("tray", [[470, 1330], [470, 1250], [1480, 1210], [1480, 1330]]); s.line("tray", [[1720, 1040], [1720, 930], [2700, 880], [3500, 930], [3500, 1040]]);
  for (const x of [2660, 2740]) s.line("drain", [[x, 884], [x, 810]], "secondary"); s.line("drain", [[1420, 1212], [1420, 1130], [1760, 1010]], "secondary");
  for (const [x, y] of [[1040, 640], [3230, 1900]]) {
    s.shape("wash", [[x - 130, y - 100], [x + 130, y - 100], [x + 130, y + 130], [x - 130, y + 130]]);
    s.circle("wash", x, y - 60, 22); for (const dx of [-60, 0, 60]) s.line("wash", [[x, y - 36], [x + dx, y + 20]], "secondary");
  }
  // Blades lie against both belts where they part, and the cake drops from them.
  s.shape("blade", [[3942, 1266], [4092, 1184], [4100, 1196], [3948, 1280]]); s.shape("blade", [[3914, 1524], [4070, 1446], [4078, 1460], [3920, 1538]]);
  s.shape("chute", [[4040, 1080], [4300, 1080], [4240, 860], [4100, 860]]);
  for (const x of [1500, 2300]) { const y = x === 1500 ? 760 : 1960; s.shape("tension-arm", rect(x - 250, y - 24, x - 95, y + 24)); s.line("tension-arm", [[x - 95, y], [x - 20, y]]); }
  s.line("floor", [[-100, 0], [4350, 0]], "section");
  // The sludge: deep where it lands, thinner as the water leaves it, and at last a cake between the belts.
  s.flow([[134, 1564], [420, 1564], [466, 1612], [466, 1920], [134, 1920]]);
  s.flow([[470, 1920], [690, 1772], [690, 1620], [1700, 1520], [1800, 1470], [1640, 1460], [470, 1460]]);
  const view = s.done();
  view.materials.push({ id: "floor", rings: [rect(-100, -90, 4350, 0)], lean: 1, pitch: 1.3 });
  return view;
}

function beltElevation() {
  const s = sheet(), { length } = B;
  const beams = [[120, 1520, 3960, 1600], [120, 1000, 3960, 1090], [120, 0, 3960, 90]];
  for (const box of beams) s.shape("frame", rect(...box));
  for (const x of [120, 1880, 3860]) { s.shape("frame", rect(x, 90, x + 100, 1000)); s.shape("frame", rect(x, 1090, x + 100, 1520)); if (x > 120) s.shape("frame", rect(x, 1600, x + 100, 2060)); }
  s.shape("frame", rect(1880, 2060, 3960, 2150));
  const solid = (x, y) => beams.some(([x0, y0, x1, y1]) => x > x0 - 60 && x < x1 + 60 && y > y0 - 60 && y < y1 + 60) || [120, 1880, 3860].some((u) => x > u - 60 && x < u + 160);
  for (const [id, x, y, r] of [...lower, ...upper.filter(([id]) => id !== "press")]) {
    s.shape("bearing", rect(x - 62, y - 42, x + 62, y + 42)); s.circle("bearing", x, y, 30);
    if (!solid(x, y) && r > 70) s.circle(id, x, y, r, "secondary");
  }
  s.shape("floc", rect(130, 1600, 470, 2050)); s.shape("floc", rect(240, 2050, 360, 2220));
  s.shape("chute", [[4040, 1080], [length, 1080], [4240, 860], [4100, 860]]);
  s.shape("frame", rect(3960, 1010, 4058, 1044));
  s.shape("feed", rect(-60, 1700, 130, 1780)); s.shape("feed", rect(-86, 1665, -60, 1815));
  s.line("floor", [[-100, 0], [4350, 0]], "section");
  const view = s.done();
  view.materials.push({ id: "floor", rings: [rect(-100, -90, 4350, 0)], lean: 1, pitch: 1.3 });
  return view;
}
function beltPlan() {
  const s = sheet(), half = B.width / 2, side = B.body / 2;
  for (const k of [-1, 1]) s.shape("frame", rect(120, Math.min(k * side, k * (side - 90)), 3960, Math.max(k * side, k * (side - 90))));
  s.shape("lower-belt", rect(200, -half, 1600, half));
  s.shape("upper-belt", rect(1600, -half, 3920, half));
  for (const [x, r] of [[1700, 100], [2300, 65], [2900, 65], [3560, 65], [3800, 120]]) { s.shape("return", rect(x - r, -half - 60, x + r, half + 60)); for (const k of [-1, 1]) s.shape("bearing", rect(x - 55, Math.min(k * side, k * (side - 120)), x + 55, Math.max(k * side, k * (side - 120)))); }
  s.shape("wash", rect(3100, -half - 40, 3360, half + 40));
  s.shape("floc", rect(130, -half, 470, half)); s.shape("floc", rect(470, -half, 690, half));
  // Each row of ploughs stands between those of the row before it.
  for (const [i, x] of [900, 1080, 1260].entries()) for (let y = -half + 110 + (i % 2) * 90; y < half - 60; y += 180) s.shape("plough", [[x, y], [x + 90, y + 45], [x + 90, y + 61], [x, y + 16]]);
  s.shape("chute", rect(4040, -half, B.length, half));
  { const [x, y] = [3800, side]; s.shape("motor", rect(x - 80, -y - 130, x + 80, -y)); s.shape("motor", rect(x - 65, -y - 380, x + 65, -y - 130)); }
  s.shape("feed", rect(-60, -40, 130, 40)); s.shape("feed", rect(-86, -75, -60, 75));
  return s.done();
}

const sekisui = "SEW-2013-A:F6.17", stages = "ME-2003:F14-41", list = "SEW-2013-A:6.7.7";
export const BELT_PRESS = {
  about: {
    name: "Belt press",
    summary: "Sludge first drains by its own weight on a moving belt. A second belt then closes over it, and rollers that get smaller and smaller squeeze the water out.",
    unit: "mm",
    parts: [
      ["floc", "Conditioning tank", "A slow mixer brings polymer and sludge together", stages],
      ["plough", "Gravity zone", "Water drains through the belt while ploughs turn the sludge over", list],
      ["lower-belt", "Lower belt", "Porous cloth, in one loop", list],
      ["upper-belt", "Upper belt", "Closes down in a wedge, and presses lightly at first", sekisui],
      ["press", "Press rollers", "Each smaller than the last, so the pressure grows", list],
      ["drive", "Drive rollers", "Pull the belts at the same speed", list],
      ["blade", "Blades", "Scrape the cake off both belts", list],
      ["wash", "Belt wash", "A spray for each belt on its way back", list],
      ["tension-arm", "Tension rollers", "Pushed out to keep the belts tight", list],
      ["steer", "Steering rollers", "Tilt a little to keep the belts in line", list],
      ["tray", "Trays", "Catch the filtrate and take it to the drain", stages],
    ],
    notes: ["Tinted: the sludge, up to where the belts close on it.", "The belts are drawn thicker than they are, and the frame is left out of the section."],
  },
  sizes: B,
  views: { section: beltSection, elevation: beltElevation, plan: beltPlan },
  adjust: {
    settings: [{ key: "wrap", name: "Roller drop", unit: "mm", min: 40, max: 190, step: 5, value: 130, on: "section", along: "y" },
      { key: "width", name: "Belt width", unit: "mm", min: 1000, max: 2000, step: 50, value: 1500, on: "outside", along: "y" }],
    resize: ({ wrap, width }) => ({ wrap, width, body: width + 400 }), put: (sizes) => { B = sizes; ({ lower, upper, LOWER, UPPER } = belts(B)); },
  },
  table: () => [["Belt width", `${B.width} mm`, "SEW-2013-A:6.7.7, 1 to 2 m is usual"], ["Press rollers", "⌀ 340 to 180 mm"], ["Overall length", "4386 mm"], ["Frame", `3840 × ${B.body} mm`], ["Height of the frame", "2150 mm"]],
  layout: () => ({
    section: { placements: [["section", 0.106, [54, 320]]],
      callouts: [["top", [300, 2180]], ["top", [1088, 1630]], ["bottom", [493, 862]], ["top", [2000, 1978]], ["bottom", [2400, 1290 - B.wrap]], ["bottom", [3820, 1150]], ["top", [4030, 1470]], ["top", [3230, 1840]], ["bottom", [1330, 760]], ["top", [2900, 1900]], ["bottom", [2100, 912]]],
      columns: { top: 60, bottom: 356 },
      arrows: [{ from: [-300, 1740], to: [-110, 1740] }, { from: [4170, 1040], to: [4170, 640] }] },
    outside: {
      title: "In its frame, from beside and from above", placements: [["elevation", 0.087, [74, 216]], ["plan", 0.087 * Math.min(1, 1900 / B.body), [74, 312]]],
      axes: [[1, [-180, 0], [4400, 0]]],
      dimensions: [
        { axis: "y", from: [4350, 0], to: [3960, 2150], position: 494, text: "2150", beside: true },
        { on: 1, axis: "y", from: [4300, -B.width / 2], to: [4300, B.width / 2], position: 494, text: String(B.width), beside: true },
      ],
    },
  }),
};
