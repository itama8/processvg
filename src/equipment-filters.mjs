// Pressure filters, one with sand and one with carbon in the same kind of vessel, and a skid of hollow-fibre membranes.
// WS-2024-B:F5.11 (vertical filter) and ME-2003:F11-21 for the parts of a pressure filter, ME-2003:11-7/5 for carbon.
// x runs towards the pipes, z up from the floor.
import { arc, brokenOff, freeze, rect, sheet } from "./equipment-draft.mjs";

let V = freeze({ valve: 2380, sand: 2200, carbon: 2350, radius: 1600, wall: 14, low: 900, high: 3300, dish: 640, foot: 120, inlet: 2950, outlet: 1010, drain: 150, pipe: 100, top: 4250, manifold: 2080, out: 2830 });

/** Grains spread evenly over a layer, each row set between the grains of the last. `wide` says how far the vessel lets a row go. */
function grains(s, id, [z0, z1], pitch, draw, wide = () => V.radius - V.wall, clear = () => false) {
  const rows = Math.max(1, Math.round((z1 - z0) / pitch));
  for (let i = 0; i < rows; i++) {
    const z = z0 + (i + 0.5) * (z1 - z0) / rows, edge = wide(z) - pitch * 0.45;
    for (let x = -Math.floor(edge / pitch) * pitch + (i % 2) * pitch / 2; x <= edge; x += pitch) if (!clear(x, z)) draw(s, id, x, z, i * 31 + Math.round(x / pitch) * 17);
  }
}
const stone = (radius) => (s, id, x, z, seed) => s.circle(id, x + (seed % 5 - 2) * radius * 0.1, z + (seed % 7 - 3) * radius * 0.08, radius * (0.86 + (Math.abs(seed) % 4) * 0.06), "secondary");
/** Broken carbon has corners, where sand is round. */
const chip = (size) => (s, id, x, z, seed) => { const turn = Math.abs(seed * 37) % 90 * Math.PI / 180; s.shape(id, [0, 1.9, 4.1].map((a) => [x + size * Math.cos(a + turn), z + size * Math.sin(a + turn)]), "secondary"); };

/** How much further out the vessel is than the one that the legs and pipes were drawn for. */
const wider = () => V.radius - 1600;
const shellLine = (r, dish) => [...arc(0, V.high, r, 0, 180, dish), ...arc(0, V.low, r, 180, 360, dish)];
/** The height of the lower dish, inside. */
const dishAt = (x) => V.low - Math.sqrt(1 - (x / (V.radius - V.wall)) ** 2) * (V.dish - V.wall);
const lastStrainer = () => Math.floor((V.radius - 200) / 200) * 200;
/** The laterals stand 180 mm apart. */
const laterals = () => Array.from({ length: Math.floor((2 * V.radius - 500) / 180) + 1 }, (_, i) => 300 - V.radius + 180 * i);

function legs(s) {
  const x = 1330 + wider();
  s.both((m) => {
    s.shape("leg", m([[x - 100, 0], [x + 100, 0], [x + 100, 18], [x + 65, 18], [x + 65, V.low + 60], [x - 65, V.low + 60], [x - 65, 18], [x - 100, 18]]));
    s.line("leg", m([[x, 18], [x, V.low + 60]]), "secondary");
  });
}
/** A flanged branch to the right of `x`, at a height. */
function branch(s, id, x0, x1, z, r = V.pipe, role) {
  for (const k of [-1, 1]) s.line(id, [[x0, z + k * r], [x1 - 26, z + k * r]], role);
  s.shape(id, rect(x1 - 26, z - r - 55, x1, z + r + 55), role);
}
function airValve(s) {
  const z = V.high + V.dish;
  for (const x of [-45, 45]) s.line("air-valve", [[x, z - 6], [x, z + 70]]);
  s.shape("air-valve", rect(-95, z + 70, 95, z + 96));
  s.shape("air-valve", [[-70, z + 96], [70, z + 96], [70, z + 230], ...arc(0, z + 230, 70, 0, 180, 60).slice(1)]);
  s.shape("air-valve", rect(-25, z + 288, 25, V.top + 10));
}
function manhole(s, z, r = 250) {
  const x = -V.radius;
  for (const k of [-1, 1]) s.line("manhole", [[x, z + k * r], [x - 130, z + k * r]]);
  s.shape("manhole", rect(x - 156, z - r - 60, x - 130, z + r + 60));
  s.shape("manhole", rect(x - 186, z - r - 60, x - 156, z + r + 60));
}
/** From the lowest point of the vessel, turned to run along the floor. */
function drainPipe(s, bottom, end) {
  const { drain: z, pipe: r } = V;
  s.line("outlet", [[-r, bottom + 2], [-r, z], ...arc(0, z, r, 180, 270).slice(1), [end, z - r]]);
  s.line("outlet", [[r, bottom + 2], [r, z + r], [end, z + r]]);
}
/** Water comes in through a mouth turned up at the top, so that it does not scour the bed. Backwash leaves the same way. */
function distributor(s) {
  const { inlet: z, pipe: r, radius } = V;
  s.line("distributor", [[radius, z + r], [r + 40, z + r], ...arc(r + 40, z + r + 40, 40, 270, 180).slice(1), [r, z + 230], [260, z + 330]]);
  s.line("distributor", [[radius, z - r], [40, z - r], ...arc(40, z + 40, r + 40, 270, 180).slice(1), [-r, z + 230], [-260, z + 330]]);
  s.line("distributor", [[-260, z + 330], [260, z + 330]]);
  s.shape("deflector", rect(-330, z + 440, 330, z + 456));
  for (const x of [-230, 230]) s.line("deflector", [[x, z + 318], [x, z + 440]], "secondary");
}

function vessel(s, { carbon }) {
  const inner = shellLine(V.radius - V.wall, V.dish - V.wall), d = wider();
  s.shape("shell", shellLine(V.radius, V.dish), "section");
  s.shape("shell", inner, "section");
  legs(s);
  airValve(s);
  manhole(s, 2700);
  distributor(s);
  branch(s, "nozzle", V.radius, V.radius + 220, V.inlet);
  s.line("floor", [[-1950 - d, 0], [2000 + d, 0]], "section");
  const media = [];
  if (carbon) {
    // Strainers screwed into a plate hold the carbon up, let the water down, and spread the backwash.
    const z = 1000;
    s.cut("plate", rect(-V.radius + V.wall, z, V.radius - V.wall, z + 36), -1);
    const last = lastStrainer();
    for (let x = -last; x <= last; x += 200) {
      s.shape("strainer", [[x - 38, z + 36], [x + 38, z + 36], [x + 30, z + 92], [x - 30, z + 92]]);
      s.line("strainer", [[x - 34, z + 62], [x + 34, z + 62]], "secondary");
      s.shape("strainer", rect(x - 14, z - 110, x + 14, z));
    }
    for (const x of [-V.radius / 2, V.radius / 2]) s.shape("plate", rect(x - 25, dishAt(x), x + 25, z), "secondary");
    grains(s, "carbon", [z + 100, V.carbon], 78, chip(17));
    s.line("carbon", [[-V.radius + V.wall, V.carbon], [V.radius - V.wall, V.carbon]]);
    // The outlet is at the lowest point, and turns to the pipes outside.
    const bottom = V.low - V.dish;
    drainPipe(s, bottom, V.radius + 194);
    s.shape("outlet", rect(V.radius + 194, V.drain - V.pipe - 45, V.radius + 220, V.drain + V.pipe + 45));
    // Spent carbon is washed out just over the plate, and new carbon goes in at the top.
    const y = z + 190;
    for (const k of [-1, 1]) s.line("carbon-out", [[-V.radius, y + k * 75], [-V.radius - 160, y + k * 75]]);
    s.shape("carbon-out", rect(-V.radius - 186, y - 125, -V.radius - 160, y + 125));
    s.shape("carbon-out", rect(-V.radius - 212, y - 125, -V.radius - 186, y + 125));
  } else {
    const fill = [...arc(0, V.low, V.radius - V.wall, 180, 360, V.dish - V.wall)];
    media.push({ id: "fill", rings: [fill], lean: -1, pitch: 1.6 });
    s.line("fill", [[-V.radius + V.wall, V.low], [V.radius - V.wall, V.low]], "section");
    s.line("header", [[V.radius, V.outlet + V.pipe], [180 - V.radius, V.outlet + V.pipe], [180 - V.radius, V.outlet - V.pipe], [V.radius, V.outlet - V.pipe]]);
    for (const x of laterals()) s.circle("lateral", x, V.outlet, 32);
    branch(s, "nozzle", V.radius, V.radius + 220, V.outlet);
    const clear = (r) => (x, z) => z < V.outlet + V.pipe + r && x > 180 - V.radius - r;
    grains(s, "gravel", [V.outlet + V.pipe, 1230], 74, stone(30), undefined, clear(0));
    grains(s, "gravel", [1230, 1330], 50, stone(20));
    grains(s, "gravel", [1330, 1400], 35, stone(13));
    grains(s, "sand", [1400, V.sand], 57, (sheet, id, x, z, seed) => sheet.circle(id, x + (seed % 5 - 2) * 4, z + (seed % 7 - 3) * 3, 7, "secondary"));
    for (const z of [1400, V.sand]) s.line("sand", [[-V.radius + V.wall, z], [V.radius - V.wall, z]]);
  }
  s.flow(carbon ? inner : [...arc(0, V.high, V.radius - V.wall, 0, 180, V.dish - V.wall), [-V.radius + V.wall, V.low], [V.radius - V.wall, V.low]]);
  const view = s.done();
  view.materials.push(...media, { id: "floor", rings: [rect(-1950 - d, -90, 2000 + d, 0)], lean: 1, pitch: 1.6 });
  return view;
}

/** A butterfly valve on a pipe that runs along x, or up, with its motor drive standing off it. */
function valve(s, x, z, up) {
  const r = V.pipe, at = (points) => points.map(([a, b]) => up ? [x + b, z + a] : [x + a, z + b]);
  for (const a of [-86, 60]) s.shape("valve", at(rect(a, -r - 55, a + 26, r + 55)));
  s.shape("valve", at(rect(-60, -r - 30, 60, r + 30)));
  s.line("valve", at([[-45, -r], [45, r]]), "secondary");
  // On an upright pipe the drive stands towards the vessel, clear of the valve beside it.
  const k = up ? -1 : 1;
  s.shape("valve", at(rect(-28, k * (r + 30), 28, k * (r + 110))));
  s.shape("valve", at(rect(-85, k * (r + 110), 85, k * (r + 270))));
}
/** The pipes at the face of a filter: four valves let one pair of nozzles both filter and wash. */
function manifold(s, low) {
  const { pipe: r, manifold: x, inlet, out, radius, valve: v } = V;
  for (const [z, bend, way] of [[inlet, inlet - 750, -1], [low, low + 750, 1]]) {
    // From the nozzle to the outside, with a branch that turns away from it.
    const inside = z + way * r;
    s.shape("pipe", rect(radius + 194, z - r - 55, radius + 220, z + r + 55));
    s.line("pipe", [[radius, z - way * r], [v - 86, z - way * r]]); s.line("pipe", [[v + 86, z - way * r], [out, z - way * r]]);
    s.line("pipe", [[radius, inside], [x - r, inside], [x - r, z + way * 290]]); s.line("pipe", [[v - 86, inside], [x + r, inside], [x + r, z + way * 290]]);
    s.line("pipe", [[v + 86, inside], [out, inside]]);
    valve(s, v, z, false); valve(s, x, z + way * 376, true);
    s.line("pipe", [[x - r, z + way * 462], [x - r, bend], ...arc(x, bend, r, 180, 180 + way * -90).slice(1), [out, bend + way * r]]);
    s.line("pipe", [[x + r, z + way * 462], [x + r, bend - way * r], [out, bend - way * r]]);
  }
}
function filterElevation(carbon) {
  const s = sheet();
  s.shape("shell", shellLine(V.radius, V.dish));
  for (const z of [V.low, V.high]) s.line("shell", [[-V.radius, z], [V.radius, z]], "secondary");
  legs(s);
  airValve(s);
  manhole(s, 2700);
  if (carbon) { s.shape("carbon-out", rect(-V.radius - 212, 1065, -V.radius - 160, 1315)); for (const z of [1115, 1265]) s.line("carbon-out", [[-V.radius, z], [-V.radius - 160, z]]); }
  s.circle("gauge", 0, 3000, 75); s.line("gauge", [[0, 3000], [40, 3050]], "secondary"); s.shape("plate-name", rect(-180, 2050, 180, 2280), "secondary");
  if (carbon) drainPipe(s, V.low - V.dish, V.radius);
  manifold(s, carbon ? V.drain : V.outlet);
  s.line("floor", [[-1950 - wider(), 0], [V.out, 0]], "section");
  const view = s.done();
  view.materials.push({ id: "floor", rings: [rect(-1950 - wider(), -110, V.out, 0)], lean: 1, pitch: 1.4 });
  return view;
}
function filterPlan(carbon) {
  const s = sheet(), { radius, pipe: r, out, manifold: x, valve: v } = V, leg = 1330 + wider(), hatch = radius / 1600;
  s.circle("shell", 0, 0, radius);
  s.circle("shell", 0, 0, radius - 90, "secondary");
  s.circle("air-valve", 0, 0, 95); s.circle("air-valve", 0, 0, 45, "secondary");
  for (const k of [-1, 1]) s.line("manhole", [[-Math.sqrt(radius ** 2 - 250 ** 2), k * 250], [-radius - 130, k * 250]]);
  s.shape("manhole", rect(-radius - 186, -310, -radius - 130, 310));
  if (carbon) { for (const size of [150, 205]) s.circle("carbon-in", -820 * hatch, 620 * hatch, size); }
  for (const a of [45, 135, 225, 315]) s.shape("leg", rect(leg * Math.cos(a * Math.PI / 180) - 65, leg * Math.sin(a * Math.PI / 180) - 65, leg * Math.cos(a * Math.PI / 180) + 65, leg * Math.sin(a * Math.PI / 180) + 65), "hidden");
  for (const y of [-r, r]) for (const [a, b] of [[Math.sqrt(radius ** 2 - r ** 2), v - 86], [v + 86, out]]) s.line("pipe", [[a, y], [b, y]]);
  s.shape("pipe", rect(radius + 194, -r - 55, radius + 220, r + 55));
  s.circle("pipe", x, 0, r, "secondary");
  for (const a of [-86, 60]) s.shape("valve", rect(v + a, -r - 55, v + a + 26, r + 55));
  s.shape("valve", rect(v - 60, -r - 30, v + 60, r + 30));
  s.shape("valve", rect(v - 85, -85, v + 85, 85));
  return s.done();
}

const face = "ME-2003:F11-21", stand = "WS-2024-B:F5.11", deep = "ME-2003:11-7/5";
const vesselParts = [["shell", "Vessel", "Steel, with dished ends. It works under pressure", "WS-2024-A:8.7.7"], ["air-valve", "Air release valve", "Lets air out while the vessel fills", face],
  ["distributor", "Inlet distributor", "Turned up under a plate, so that the water does not scour the bed. Backwash leaves through it", face], ["manhole", "Manhole", "To place the media and look at it"]];
const flowing = ["Tinted: the water. The arrows show it while filtering. In a backwash it goes the other way.", "Grains are a texture, not their size or number."];
/** `low` is the height of the lower pipe. */
const outside = (low, [scale, at], d = wider(), k = Math.min(1, 1600 / V.radius)) => ({
  title: "With its valves, from beside and from above", placements: [["elevation", 0.068 * k, [148, 338]], ["plan", scale * k, at]],
  axes: [[0, [0, -130], [0, 4420]], [1, [-1900 - d, 0], [2950 + d, 0]], [1, [0, -1750 - d], [0, 1750 + d]]],
  dimensions: [
    { axis: "x", from: [-V.radius, 900], to: [V.radius, 900], position: 384, text: `⌀ ${2 * V.radius}` },
    { axis: "y", from: [-1950 - d, 0], to: [-V.radius, V.high + V.dish], position: 154.6 - (1950 + d) * 0.068 * k, text: String(V.high + V.dish), beside: true },
  ],
  labels: [["Feed", V.inlet], ["Waste", V.inlet - 750], ["Backwash", low + 750], ["Filtrate", low]].map(([text, z]) => ({ at: [V.out + 110, z - 50], text, align: "start" })),
});

const DIAMETER = { key: "diameter", name: "Vessel", unit: "mm", min: 2400, max: 3600, step: 100, value: 3200, on: "section", along: "x" };
/** The pipes keep their distance from the vessel, and a narrower one has a shallower dish. */
const vesselOf = (diameter) => { const radius = diameter / 2, d = radius - 1600, dish = Math.min(640, 0.4 * radius); return { radius, dish, top: 3300 + dish + 310, manifold: 2080 + d, valve: 2380 + d, out: 2830 + d }; };

export const SAND_FILTER = {
  about: {
    name: "Pressure sand filter",
    summary: "Water is pushed down through sand in a closed steel vessel. Turning four valves sends clean water back up through it, to wash the solids out.",
    unit: "mm",
    parts: [...vesselParts,
      ["sand", "Sand", "800 mm here", stand],
      ["gravel", "Supporting gravel", "Graded, the coarsest at the bottom. 450 to 600 mm is usual under sand", "WS-2024-A:AN8.5"],
      ["header", "Underdrain header", "Takes the filtrate out, and brings the backwash in", face],
      ["lateral", "Laterals", "Pipes with holes, to both sides of the header", face],
      ["fill", "Concrete fill", "Leaves no dead space under the drains", face],
      ["leg", "Legs", "Four"]],
    notes: flowing,
  },
  sizes: V,
  views: { section: () => vessel(sheet(), { carbon: false }), elevation: () => filterElevation(false), plan: () => filterPlan(false) },
  adjust: {
    settings: [DIAMETER, { key: "sand", name: "Sand", unit: "mm", min: 500, max: 1000, step: 10, value: 800, on: "section", along: "y" }],
    resize: ({ diameter, sand }) => ({ ...vesselOf(diameter), sand: 1400 + sand }), put: (sizes) => { V = sizes; },
    known: () => ({ sand: `${V.sand - 1400} mm here` }),
  },
  table: () => [["Vessel", `⌀ ${2 * V.radius} mm`, "ME-2003:11-4 gives up to about 3.7 m for an upright one"], ["Height to the top of the dish", `${V.high + V.dish} mm`], ["Sand", `${V.sand - 1400} mm`], ["Gravel", "500 mm", "WS-2024-A:AN8.5"], ["Pipes", "200 mm bore"]],
  layout: (d = wider()) => ({
    section: { placements: [["section", 0.086, [280, 396]]], callouts: [["left", [-1593 - d, 3250]], ["right", [60, V.top - 150]], ["right", [700, 3050]], ["left", [-1700 - d, 2700]], ["left", [-1150 - d, 1400 + (V.sand - 1400) * 0.5625]], ["left", [-1250 - d, 1260]],
      ["right", [1200 + d, 1090]], ["right", [laterals().at(-4), 1010]], ["left", [-900, 700]], ["right", [1330 + d, 300]]],
      arrows: [{ from: [2350 + d, 2950], to: [1900 + d, 2950] }, { from: [600, 2800], to: [600, V.sand + 180] }, { from: [-600, 2800], to: [-600, V.sand + 180] }, { from: [1900 + d, 1010], to: [2350 + d, 1010] }] },
    outside: outside(V.outlet, [0.036, [442, 344]]),
  }),
};

export const CARBON_FILTER = {
  about: {
    name: "Activated carbon filter",
    summary: "A deep bed of carbon in a closed vessel takes dissolved matter out of filtered water. When it is spent, the carbon is washed out and replaced.",
    unit: "mm",
    parts: [...vesselParts,
      ["carbon", "Granular carbon", "Deeper than a sand bed: the water needs time in it", deep],
      ["strainer", "Strainers", "Slots finer than the carbon. They spread the backwash too"],
      ["plate", "Strainer plate", "Carries the bed, with clear water under it"],
      ["carbon-out", "Carbon outlet", "Just above the plate. New carbon goes in at the top"],
      ["outlet", "Outlet", "At the lowest point, so that the vessel drains"],
      ["leg", "Legs", "Four"]],
    notes: [...flowing, "Down through a fixed bed is the usual way, and two in series let the first be changed while the second works (ME-2003:F11-56)."],
  },
  sizes: V,
  views: { section: () => vessel(sheet(), { carbon: true }), elevation: () => filterElevation(true), plan: () => filterPlan(true) },
  adjust: {
    settings: [DIAMETER, { key: "carbon", name: "Carbon", unit: "mm", min: 900, max: 1400, step: 10, value: 1310, on: "section", along: "y" }],
    resize: ({ diameter, carbon }) => ({ ...vesselOf(diameter), carbon: 1040 + carbon }), put: (sizes) => { V = sizes; },
  },
  table: () => [["Vessel", `⌀ ${2 * V.radius} mm`], ["Height to the top of the dish", `${V.high + V.dish} mm`], ["Carbon", `${V.carbon - 1040} mm`], ["Room above the bed", `${V.high - V.carbon} mm at the side`], ["Pipes", "200 mm bore"]],
  layout: (d = wider()) => ({
    section: { placements: [["section", 0.086, [280, 396]]], callouts: [["left", [-1593 - d, 3250]], ["right", [60, V.top - 150]], ["right", [700, 3050]], ["left", [-1700 - d, 2700]], ["left", [-1150 - d, 1850]], ["right", [lastStrainer() - 200, 1070]],
      ["right", [1520 + d, 1018]], ["left", [-1700 - d, 1190]], ["right", [900, 150]], ["left", [-1330 - d, 300]]],
      arrows: [{ from: [2350 + d, 2950], to: [1900 + d, 2950] }, { from: [600, 2800], to: [600, V.carbon + 130] }, { from: [-600, 2800], to: [-600, V.carbon + 130] }, { from: [1900 + d, 150], to: [2350 + d, 150] }] },
    outside: outside(V.drain, [0.033, [450, 236]]),
  }),
};

// ---------------------------------------------------------------------------------------------------------------------
// Hollow fibres in a tube. The water to clean goes up inside the fibres, and clear water comes out through their walls.
// ME-2003:F11-35 for a module of them, F11-37 for the flow across the membrane.

let U = freeze({ radius: 110, wall: 6, half: 470, resin: 110, cap: 150, port: 30, side: 28, modules: 6, pitch: 340, long: 1800, frame: 2300, wide: 900, high: 2500 });
const FIBRES = Array.from({ length: 9 }, (_, i) => (i - 4) * 21);

function moduleSection() {
  const s = sheet(), { radius: R, wall: w, half: h, resin, port, side } = U, cut = 34;
  for (const k of [-1, 1]) {
    const m = (points) => points.map(([x, y]) => [x, k * y]);
    s.both((n) => {
      const p = (points) => n(m(points));
      const opened = k > 0 && n([[1, 0]])[0][0] > 0;
      // The clear water leaves by one branch at the side, below the upper resin.
      if (opened) { s.cut("shell", p([[R - w, cut], [R, cut], [R, 255], [R - w, 255]])); s.cut("shell", p([[R - w, 255 + 2 * side], [R, 255 + 2 * side], [R, h], [R - w, h]])); } else s.cut("shell", p([[R - w, cut], [R, cut], [R, h], [R - w, h]]));
      s.cut("clamp", p([[R, h - 46], [R + 26, h - 46], [R + 26, h + 40], [R + 8, h + 40], [R + 8, h - 28], [R, h - 28]]), -1);
      s.cut("cap", p([[R + 8, h + 4], [R + 8, h + 34], [port + 14, h + 100], [port + 14, h + U.cap], [port, h + U.cap], [port, h + 92], [R - 12, h + 22], [R - 12, h + 4]]));
      s.circle("ring", ...p([[R - 6, h - 1]])[0], 5);
      s.shape(k > 0 ? "reject" : "feed", p([[port + 14, h + U.cap - 24], [port + 36, h + U.cap - 24], [port + 36, h + U.cap], [port + 14, h + U.cap]]));
    });
    // The ends of the fibres are set in resin, and cut off level with it so that they stay open.
    const edges = [-R + w, ...FIBRES.flatMap((x) => [x - 5, x + 5]), R - w];
    for (let i = 0; i < edges.length; i += 2) s.cut("resin", m(rect(edges[i], h - resin, edges[i + 1], h - 4)), 1);
    for (const x of FIBRES) for (const d of [-5, 5]) s.line("fibre", m([[x + d, cut], [x + d, h - 4]]), "secondary");
    s.line("break", brokenOff([-R - 40, k * cut], [R + 40, k * cut], 12), "secondary");
    s.flow(m([[-port, h + U.cap], [port, h + U.cap], [port, h + 92], [R - 12, h + 22], [R - 12, h - 4], [-R + 12, h - 4], [-R + 12, h + 22], [-port, h + 92]]));
    for (const x of FIBRES) s.flow(m(rect(x - 5, cut, x + 5, h - 4)));
  }
  for (const z of [255, 255 + 2 * side]) s.line("permeate", [[R, z], [R + 90, z]]);
  s.shape("permeate", rect(R + 68, 255 - 24, R + 90, 255 + 2 * side + 24));
  return s.done();
}
/** One fibre a hundred times as large. */
function fibreSection() {
  const s = sheet();
  s.both((m) => { s.cut("membrane", m([[34, -150], [62, -150], [62, 150], [34, 150]])); s.line("skin", m([[28, -150], [28, 150]])); s.line("skin", m([[34, -150], [34, 150]])); });
  for (const z of [-150, 150]) s.line("break", brokenOff([-90, z], [90, z], 9), "secondary");
  for (const [x, z] of [[-10, -60], [9, -20], [-14, 30], [12, 70], [-4, 105], [15, 120], [-17, 85], [4, 48], [16, 14], [-16, -5]]) s.circle("solid", x, z, 4.5, "secondary");
  s.flow(rect(-28, -150, 28, 150));
  return s.done();
}

const at = (i) => (i - (U.modules - 1) / 2) * U.pitch;
function skidElevation() {
  const s = sheet(), { frame, high, long } = U, half = frame / 2, z0 = 420, z1 = z0 + long;
  for (const x of [-half, half - 80]) s.shape("frame", rect(x, 100, x + 80, high));
  s.shape("frame", rect(-half, 0, half, 100));
  s.line("frame", [[-half, 14], [half, 14]], "secondary"); s.line("frame", [[-half, 86], [half, 86]], "secondary");
  for (const z of [z0 + 480, z1 - 470]) for (const [a, b] of [[-half + 80, at(0) - 118], ...Array.from({ length: U.modules - 1 }, (_, i) => [at(i) + 118, at(i + 1) - 118]), [at(U.modules - 1) + 118, half - 80]]) s.shape("frame", rect(a, z, b, z + 60), "secondary");
  for (let i = 0; i < U.modules; i++) {
    const x = at(i);
    s.shape("module", rect(x - 110, z0 + 60, x + 110, z1 - 60));
    for (const [z, k] of [[z0 + 60, -1], [z1 - 60, 1]]) {
      s.shape("clamp", rect(x - 128, Math.min(z, z + k * 60), x + 128, Math.max(z, z + k * 60)));
      s.line("cap", [[x - 110, z + k * 60], [x - 34, z + k * 130], [x - 34, z + k * 190]]); s.line("cap", [[x + 110, z + k * 60], [x + 34, z + k * 130], [x + 34, z + k * 190]]);
    }
    for (const z of [z0 + 480, z1 - 470]) s.shape("strap", rect(x - 118, z, x + 118, z + 60), "secondary");
    s.shape("permeate", rect(x - 40, z1 - 330, x + 40, z1 - 250));
  }
  const pipe = (id, z, r, out) => { s.shape(id, rect(-half + 120, z - r, out - 26, z + r)); s.shape(id, rect(out - 26, z - r - 40, out, z + r + 40)); };
  pipe("feed", z0 - 210, 80, half + 260); pipe("reject", z1 + 210, 80, half + 260); 
  s.shape("header", rect(-half + 120, z1 - 340, half + 234, z1 - 240), "secondary"); s.shape("header", rect(half + 234, z1 - 380, half + 260, z1 - 200));
  s.line("floor", [[-half - 200, 0], [half + 300, 0]], "section");
  const view = s.done();
  view.materials.push({ id: "floor", rings: [rect(-half - 200, -70, half + 300, 0)], lean: 1, pitch: 1.4 });
  return view;
}
function skidEnd() {
  const s = sheet(), half = U.wide / 2, z0 = 420, z1 = z0 + U.long;
  for (const y of [-half, half - 80]) s.shape("frame", rect(y, 100, y + 80, U.high));
  s.shape("frame", rect(-half, 0, half, 100)); s.shape("frame", rect(-half, U.high - 80, half, U.high));
  s.shape("module", rect(-110, z0 + 60, 110, z1 - 60));
  for (const [z, k] of [[z0 + 60, -1], [z1 - 60, 1]]) s.shape("clamp", rect(-128, Math.min(z, z + k * 60), 128, Math.max(z, z + k * 60)));
  for (const [z, id] of [[z0 - 210, "feed"], [z1 + 210, "reject"]]) { s.circle(id, 0, z, 80); s.circle(id, 0, z, 120); }
  s.shape("header", rect(110, z1 - 330, 190, z1 - 250)); s.circle("header", 240, z1 - 290, 50); s.circle("header", 240, z1 - 290, 90);
  s.line("floor", [[-half - 120, 0], [half + 120, 0]], "section");
  const view = s.done();
  view.materials.push({ id: "floor", rings: [rect(-half - 120, -70, half + 120, 0)], lean: 1, pitch: 1.4 });
  return view;
}
function skidPlan() {
  const s = sheet(), half = U.frame / 2, wide = U.wide / 2;
  s.shape("frame", rect(-half, -wide, half, wide)); s.shape("frame", rect(-half + 80, -wide + 80, half - 80, wide - 80));
  const ways = [[-half + 120, at(0) - 128], ...Array.from({ length: U.modules - 1 }, (_, i) => [at(i) + 128, at(i + 1) - 128])];
  for (const y of [-80, 80]) { for (const [a, b] of ways) s.line("reject", [[a, y], [b, y]]); s.line("reject", [[at(U.modules - 1) + 128, y], [half + 234, y]]); }
  s.line("reject", [[-half + 120, -80], [-half + 120, 80]]); s.shape("reject", rect(half + 234, -120, half + 260, 120));
  for (let i = 0; i < U.modules; i++) { s.circle("module", at(i), 0, 128); s.circle("cap", at(i), 0, 34); s.line("permeate", [[at(i) - 40, 122], [at(i) - 40, 190]]); s.line("permeate", [[at(i) + 40, 122], [at(i) + 40, 190]]); }
  s.shape("header", rect(-half + 120, 190, half + 234, 290)); s.shape("header", rect(half + 234, 150, half + 260, 330));
  return s.done();
}

const cross = "ME-2003:F11-37", fibre = "ME-2003:F11-35";
export const MEMBRANE_SKID = {
  about: {
    name: "Ultrafiltration skid",
    summary: "Each module is a tube packed with hollow fibres. Feed goes up inside them, clear water leaves through their walls, and what is held back goes on out of the top.",
    unit: "mm",
    parts: [
      ["shell", "Module tube", "Holds the clear water round the fibres", fibre],
      ["fibre", "Hollow fibres", "Hundreds to thousands, open at both ends", fibre],
      ["resin", "Resin", "Holds the fibres and keeps feed and clear water apart"],
      ["cap", "End cap", "Spreads the feed over the open ends"],
      ["clamp", "Clamp and ring seal", "Undone to take a module out"],
      ["feed", "Feed", "Into the lower cap", cross],
      ["permeate", "Permeate", "The clear water, from the side of the tube", cross],
      ["reject", "Reject", "The rest, with the solids. Part of it can go round again", cross],
      ["membrane", "Wall of a fibre", "A thin skin that does the work, on a coarse layer that carries it", "ME-2003:F11-32"],
    ],
    notes: ["Tinted: the feed. The module is shortened, and so few fibres are shown that each can be seen.", "Right: one fibre, much enlarged and not to scale.", "Backwash, air scour and cleaning connections differ between makers, and are left out."],
  },
  sizes: U,
  views: { section: moduleSection, detail: fibreSection, elevation: skidElevation, end: skidEnd, plan: skidPlan },
  adjust: {
    settings: [{ key: "modules", name: "Modules", unit: "", min: 2, max: 10, step: 1, value: 6, whole: true, on: "outside", along: "x" },
      { key: "long", name: "Length", unit: "mm", min: 1200, max: 2200, step: 50, value: 1800, on: "outside", along: "y" }],
    resize: ({ modules, long }) => ({ modules, long, frame: modules * U.pitch + 260, high: long + 700 }), put: (sizes) => { U = sizes; },
  },
  table: () => [["Module", `⌀ 220 × ${U.long} mm`], ["Modules", `${U.modules} at 340 mm`], ["Frame", `${U.frame} × 900 × ${U.high} mm`], ["Feed and reject headers", "160 mm"], ["Permeate header", "100 mm"]],
  layout: (half = U.frame / 2, scale = 0.1 * Math.min(1, 2300 / U.frame, 2500 / U.high)) => ({
    section: { placements: [["section", 0.305, [205, 220]], ["detail", 0.62, [430, 262]]],
      callouts: [["left", [-107, 150]], ["left", [-84, -170]], ["left", [-95, -410]], ["left", [70, 530]], ["left", [-122, 440]], ["left", [-40, -608]], ["right", [189, 243]], ["left", [-40, 608]], ["right", [48, -60], 330, 1]],
      arrows: [{ from: [0, -700], to: [0, -640] }, { from: [0, 640], to: [0, 700] }, { from: [215, 283], to: [285, 283] },
        { on: 1, from: [0, -135], to: [0, -85] }, ...[-90, 0, 90].flatMap((z) => [{ on: 1, from: [40, z], to: [100, z] }, { on: 1, from: [-40, z], to: [-100, z] }])] },
    outside: {
      title: "The skid from its side, its end and above", placements: [["elevation", scale, [170, 286]], ["end", scale, [440, 286]], ["plan", scale, [170, 372]]],
      axes: [[1, [0, -90], [0, U.high + 80]], [2, [-half - 100, 0], [half + 350, 0]]],
      dimensions: [
        { axis: "y", from: [-half - 200, 0], to: [-half, U.high], position: 159 - (half + 200) * scale, text: String(U.high), beside: true },
        { on: 1, axis: "x", from: [-450, 0], to: [450, 0], position: 322, text: "900" },
        { on: 2, axis: "x", from: [-half, -450], to: [half, -450], position: 432, text: String(U.frame), beside: false },
      ],
      labels: [{ at: [half + 350, U.high + 60], text: "Reject" }, { at: [half + 390, U.long + 240], text: "Permeate" }, { at: [half + 350, 330], text: "Feed" }],
    },
  }),
};
