// Spec sheets: one asset by itself, as aligned views with numbered parts, a few sizes and where each fact comes from.
// The asset is a piece of equipment, or a structure with or without the equipment in it.
import { EQUIPMENT, EQUIPMENT_DETAILS, EQUIPMENT_SHEETS, EQUIPMENT_VIEWS, diffuserApart, equipmentDetail, equipmentMarks, equipmentPieces, partNumbers, pumpApart, withSettings } from "./equipment.mjs";
import { figureSvg } from "./figure.mjs";
import { esc } from "./render.mjs";
import { wallsAt } from "./structure-construction.mjs";
import { projectStructure } from "./structure-projections.mjs";

/** How each piece of equipment is laid out. A callout is `[side, point, where on that side]` for each part, in the order of the parts. */
const LAYOUTS = {
  "pump-submersible": (pump, up = pump.lift, smaller = 940 / (940 + up), moved = ([x, z], id, top) => { const [dx, dz] = pumpApart(id, -1, top); return [x + dx, z + dz]; }) => ({
    section: { scale: 0.42 * 940 / (940 + up + 358 * pump.apart), at: [183, 410], callouts: [["left", moved([-55, 843], "handle")], ["left", moved([-121, 804], "gland")], ["left", moved([-54, 738], "bearing")], ["left", moved([-177, 640], "motor")], ["left", moved([-140, 560], "stator")],
      ["left", moved([-34, 375], "seal")], ["left", moved([-105, 273], "impeller")], ["left", moved([-196, 190], "casing")], ["right", moved([410, 760], "rail")], ["right", moved([350, 389], "claw"), up || pump.apart ? undefined : 218], ["right", moved([339, 313], "ring")], ["right", moved([606, 292], "foot")]],
      arrows: up || pump.apart ? [] : [{ from: [0, 25], to: [0, 105] }, { from: [540, 480], to: [540, 620] }] },
    outside: {
      title: "Outside, from beside and from above",
      placements: [["elevation", 0.27 * smaller, [215, 270]], ["plan", 0.27, [215, 356]]],
      axes: [[0, [0, -30], [0, 905 + up]], [0, [pump.riser, -30], [pump.riser, 905 + up]], [1, [-275, 0], [715, 0]], [1, [0, -275], [0, 240]], [1, [pump.riser, -175], [pump.riser, 175]]],
      dimensions: [
        { axis: "y", from: [-300, 0], to: [-62, pump.top + up], position: 100, text: String(pump.top + up) },
        { axis: "y", from: [-300, 0], to: [-128, pump.clearance + up], position: 128, text: String(pump.clearance + up) },
        { on: 1, axis: "y", from: [0, -205], to: [0, 205], position: 128, text: "⌀ 410" },
        { on: 1, axis: "x", from: [0, -241], to: [pump.riser, -125], position: 434, text: "540" },
        { on: 1, axis: "y", from: [pump.riser, -75], to: [pump.riser, 75], position: 424, text: "150 bore", after: true },
      ],
    },
  }),
  // The view from beside gets smaller as it gets longer or stands higher, so that it stays clear of the one below it.
  "diffuser-disc": (disc, scale = Math.min(0.42, 348.6 / (disc.pitch + 230), 195 / (disc.aboveFloor + 70)), moved = ([x, z], id) => [x, z + diffuserApart(id)]) => ({
    section: { scale: 1.5 - 0.6 * disc.apart, at: [280, 282 - 44 * disc.apart], callouts: [["left", moved([-96, 106 + 16 * disc.air], "membrane")], ["left", moved([-136, 99], "clamp")], ["left", moved([-10, 78], "thread")], ["left", moved([-46, 35], "saddle")], ["left", moved([-68, 2], "wedge")],
      ["right", moved([17, 110.5 + 6 * disc.air], "limiter")], ["right", moved([84, 104], "disc")], ["right", moved([52, -5], "pipe")], ["right", moved([6, -72], "stand")]],
      arrows: disc.apart ? [] : [{ from: [0, -20], to: [0, 40] }] },
    outside: {
      title: "Along the pipe, from beside and from above",
      placements: [["elevation", scale, [154, 100]], ["plan", scale, [154, 305]]],
      axes: [[0, [0, -75], [0, 150]], [0, [disc.pitch, -75], [disc.pitch, 150]], [1, [-230, 0], [disc.pitch + 230, 0]], [1, [0, -160], [0, 160]], [1, [disc.pitch, -160], [disc.pitch, 160]]],
      dimensions: [
        { axis: "y", from: [-230, disc.top + 2 - disc.aboveFloor], to: [-90, disc.top + 2.4], position: 44, text: String(disc.aboveFloor) },
        { axis: "y", from: [disc.pitch + 230, -disc.pipe], to: [disc.pitch + 230, disc.pipe], position: 516, text: "110", after: true },
        { axis: "x", from: [-138, 104], to: [138, 104], position: 36, text: "⌀ 276" },
        { on: 1, axis: "x", from: [0, -138], to: [disc.pitch, -138], position: 392, text: String(disc.pitch) },
      ],
    },
  }),
};
const SIZES = {
  "pump-submersible": ({ lift, clearance }) => [["Height", "850 mm"], ["Clear of the floor", `${clearance + lift} mm`], ["Motor flange", "⌀ 410 mm"], ["Shaft to riser", "540 mm"], ["Outlet bore", "150 mm"]],
  "diffuser-disc": ({ pitch, aboveFloor }) => [["Across", "⌀ 276 mm"], ["Air pipe", "⌀ 110 mm"], ["Disc to disc", `${pitch} mm`], ["Membrane above the floor", `${aboveFloor} mm`, "SEW-2013-A:5.8.1.7.5.4 gives 0.3 to 0.6 m"]],
};

/** The radius of a close-up on the canvas. */
const CLOSE = 190;
const equipmentSheet = (id, settings) => withSettings(id, settings, ({ sizes, known: said, notes }) => {
  const { name, summary, parts } = EQUIPMENT[id];
  const { section, outside } = LAYOUTS[id]?.(sizes) ?? EQUIPMENT_SHEETS[id].layout();
  const drawn = (view) => EQUIPMENT_VIEWS[id][view]();
  const placed = ({ placements }) => placements.map(([view, scale, at]) => ({ name: view, view: drawn(view), scale, at }));
  const axis = ([on, from, to]) => {
    const { 1: scale, 2: [x, y] } = outside.placements[on];
    const [a, b] = [from, to].map(([u, v]) => `${x + u * scale} ${y - v * scale}`);
    return { d: `M${a}L${b}`, role: "centerline" };
  };
  const details = EQUIPMENT_DETAILS[id].map((one) => {
    const { view, callouts, arrows, labels, note, tint, centre: [x, z], radius, place } = equipmentDetail(id, one.id), near = CLOSE / radius;
    // The ring round the place in the section, on the canvas.
    const r = place && place.radius * section.scale, [cx, cy] = place ? [section.at[0] + place.centre[0] * section.scale, section.at[1] - place.centre[1] * section.scale] : [];
    return { id: `${id}-detail-${one.id}`, title: `Close-up: ${one.name.toLowerCase()}`, description: `${name}, ${one.name.toLowerCase()}, close up in section. ${note}`,
      placements: [{ view, scale: near, at: [280 - x * near, 220 + z * near] }], callouts, arrows, labels, detail: true, note, ...equipmentMarks(id, true), ...(tint && { fluid: tint }),
      ...(place && { place: { d: `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`, role: "primary" } }) };
  });
  return {
    id, name, summary, notes, details, pieces: equipmentPieces(id), sizes: SIZES[id]?.(sizes) ?? EQUIPMENT_SHEETS[id].table(),
    parts: parts.map(([one, part, known, source], i) => ({ number: i + 1, id: one, name: part, known: said[one] ?? known, source })),
    figures: [
      { id: `${id}-section`, title: "Section, with its parts", description: `${name} cut through its middle. ${notes.join(" ")}`,
        placements: placed(section.placements ? section : { placements: [["section", section.scale, section.at]] }), arrows: section.arrows, columns: section.columns,
        callouts: section.callouts.map(([side, at, want, on], i) => ({ number: i + 1, part: parts[i][0], side, at, want, on })), ...equipmentMarks(id) },
      { id: `${id}-outside`, title: `${outside.title}. Millimetres`, description: `${name} from outside. Sizes are assumed and in millimetres.`,
        placements: placed(outside), marks: outside.axes.map(axis), dimensions: outside.dimensions, arrows: outside.arrows, labels: outside.labels, ...equipmentMarks(id) },
    ],
  };
});

/** A view of a structure as a figure takes it: metres, with the water as its fluid and its levels drawn. */
export function structureView(model, options = {}) {
  const shown = projectStructure(model, options);
  const primitives = [...shown.primitives];
  for (const { name, rl, segments } of shown.levels) for (const [a, b] of segments) {
    primitives.push({ id: "level", type: "path", role: name === "TWL" || name === "BWL" ? "hidden" : "secondary", points: [[a, rl], [b, rl]], closed: false });
  }
  // A section seen towards the outlet has north on its left.
  const turn = shown.reverse ? (points) => points.map(([u, z]) => [shown.extent - u, z]) : (points) => points;
  return { ...shown, fluid: options.view === "plan" ? [] : [shown.wet, ...shown.wetPast ?? []].filter((ring) => ring.length > 2).map(turn),
    primitives: primitives.map((one) => one.points ? { ...one, points: turn(one.points) } : { ...one, centre: turn([one.centre])[0] }),
    ...(shown.pumps && { pumps: shown.pumps.map((one) => ({ ...one, at: turn([one.at])[0] })) }),
    materials: shown.materials.map((one) => ({ ...one, rings: one.rings.map(turn) })).map((one) => ({ ...one, lean: one.id === "benching" ? -1 : 1, pitch: one.id === "benching" ? 1 : 1.5 })) };
}

/** What section B–B goes through, where that is worth saying. */
const ACROSS = { "primary-clarifier": "through the hopper", "asp-aeration-tank": "through a row of diffusers", "sbr-basin": "through the decanter", "mbbr-reactor": "through a row of diffusers",
  "tube-settler": "through a hopper", "chlorine-contact-tank": "between two baffles", "receiving-chamber": "before the overflow wall", "stilling-chamber": "before the weir",
  "screen-channel-assembly": "before the screen", "square-detritor": "through the grit pocket", "disc-filter": "beside a disc", "polymer-preparation-tank": "through the mixer" };
/** The small triangle that marks the surface of the water. */
const surfaceMark = (x, y) => `M${x} ${y}m-4 -7h8l-4 6z`;
const said = (id) => { const words = id.replaceAll("-", " "); return words[0].toUpperCase() + words.slice(1); };
const mm = (metres) => `${Math.round(metres * 1000)} mm`;
const m = (metres) => `${Number(metres.toFixed(2))} m`;
/** Where the shape of a structure's own parts comes from. Everything else is assumed. */
const SOURCES = {
  "raw-sewage-wet-well": { floor: ["Level, to take pumps now and later", "SEW-2013-A:4.6.3"], benching: ["Below the inlet only", "SEW-2013-A:F4.5"] },
  "primary-clarifier": { floor: ["Flat here; a slope of 1% is recommended", "SEW-2013-A:5.7.4.2.6.3"], hopper: ["At the inlet end, sides at 60°, 0.6 m wide", "SEW-2013-A:5.7.4.2.6.3"] },
  "tube-settler": { floor: ["Hoppers with sides at 45°", "WS-2024-A:8.6.8.3"] },
  "chlorine-contact-tank": { baffles: ["Turn the flow back and forth in one long path", "ME-2003:12-5/9"] },
  "secondary-clarifier": { hopper: ["In the middle, where the scraper brings the sludge", "SEW-2013-A:5.7.4.2.6.3"], launder: ["All the way round, its lip level with the water", "SEW-2013-A:5.7.4.2.7"] },
  "gravity-thickener": { launder: ["All the way round, its lip level with the water"] },
  "receiving-chamber": { floor: ["Level, and higher in the outlet well"], benching: ["Keeps solids out of the corner before the wall"], crossWall: ["Overflow wall", "The sewage stills behind it and falls freely past it", "SEW-2013-A:4.1.5"] },
  "stilling-chamber": { floor: ["Level, and higher in the outlet well"], benching: ["Keeps solids out of the corner before the weir"], crossWall: ["Weir wall", "Carries the weir plate, and holds the level behind it"] },
  "screen-channel-assembly": { floor: ["A step down at the screen makes up for the level lost there", "ME-2003:5-1/1"] },
  "square-detritor": { corners: ["Fills what the round sweep of the rake leaves", "ME-2003:F5-31"], hopper: ["Beside the wall, where the rake drops the grit", "ME-2003:F5-31", "Grit pocket"], launder: ["The outlet weir, along the whole side across from the inlet", "SEW-2013-A:5.6.2.2"] },
  "disc-filter": { crossWall: ["Partition", "Only the filtrate header goes through it", "ME-2003:F11-30"], launder: ["The outlet weir. Its lip keeps the discs under water", "ME-2003:F11-30"] },
};

/** Equipment to number in a section: the parts that show it, its name and what it does. */
const EQUIPPED = [
  [["pump-motor"], "Submersible pump", "On a coupling foot, with its own riser"],
  [["pump-riser"], "Riser", "Up to the header that joins the pumps"],
  [["access-bridge"], "Bridge", "Carries the drive"],
  [["central-drive"], "Drive", "Turns the shaft"],
  [["mixer-impeller"], "Mixer", "Keeps the solids moving"],
  [["feedwell"], "Feed well", "Stills the flow and turns it down"],
  [["scraper-arm"], "Scraper arm", "Brings the sludge to the middle"],
  [["thickener-picket"], "Pickets", "Open paths for water to leave the sludge"],
  [["air-drop"], "Air pipe", "Down to the header on the floor"],
  [["diffuser"], "Disc diffusers", "At an even spacing"],
  [["carrier"], "Carriers", "A texture, not a number of them"],
  [["carrier-screen"], "Screen", "Keeps the carriers in"],
  [["float", "swing-intake"], "Decanter", "Floats, and draws clear water from below the surface"],
  [["decanter-arm"], "Decanter arm", "Swings on a hinge as the water falls"],
  [["inlet-baffle"], "Inlet baffle", "Spreads the flow"],
  [["scum-baffle"], "Scum baffle", "Holds the scum back from the launder"],
  [["scum-pipe"], "Scum pipe", "Takes the scum that the baffle holds back"],
  [["scraper-flight"], "Chain and flights", "Bring the sludge to the hopper"],
  [["tube-pack-end", "tube-tops"], "Tube pack", "Inclined at 60°"],
  [["stilling-baffle"], "Baffle", "Breaks the jet from the inlet and spreads it"],
  [["weir-plate"], "Weir plate", "Bolted on, so that its edge can be set level"],
  [["ladder"], "Ladder", "Down to the floor"],
  [["gate-leaf"], "Penstocks", "One at each end, shown raised. They shut the channel off", "SEW-2013-A:5.6.1.5"],
  [["screen-rack"], "Bar rack", "Leans 15° from upright, as a raked one may up to 30°", "ME-2003:5-1/1"],
  [["screen-frame"], "Rake frame", "Guides the chain that carries the rakes up"],
  [["screenings-chute"], "Chute", "Takes the screenings off the rake"],
  [["screenings-conveyor"], "Conveyor", "Carries them across the wall"],
  [["deflector"], "Deflectors", "Spread the flow over the whole side", "ME-2003:F5-31"],
  [["rake-arm"], "Rake arms", "Two, turning slowly just above the floor", "ME-2003:F5-31"],
  [["rake-blade"], "Blades", "Each moves the grit outwards a little, to the pocket", "ME-2003:F5-31"],
  [["filter-disc"], "Cloth discs", "Water goes in through both faces", "ME-2003:F11-30"],
  [["filtrate-header"], "Filtrate header", "Hollow; carries the discs and takes the filtrate out", "ME-2003:F11-30"],
  [["suction-head"], "Suction heads", "Draw the solids off both faces while the discs turn", "ME-2003:11-5/1"],
  [["backwash-manifold"], "Backwash manifold", "To the backwash pump outside", "ME-2003:F11-30"],
  [["drive-chain"], "Drive chain", "Turns the discs only for the backwash", "ME-2003:11-5/1"],
  [["wall-baffle"], "Wall baffles", "Stop the water from only going round", "ME-2003:F5-16"],
  [["fill-pipe"], "Fill pipes", "End above the water, so that nothing is drawn back"],
];

/** Whether a section line is where the structure's own layout puts it. */
function atHome({ cuts, construction, geometry: { lengthM: L, widthM: W } }, id) {
  const cut = cuts.find((one) => one.id === id), own = construction.cuts?.[id];
  return Math.abs(cut.perpendicular - (own?.perpendicular ?? (cut.axis ? L : W) / 2)) < 1e-6 && !cut.step === !own?.step;
}

/** The last view of each section of a tank. Moving one section line leaves the other section as it is, and that takes as long to work out as the one that moves. */
const lastSections = new WeakMap();
function sectionView(model, id, equipment) {
  if (!lastSections.has(model.civil)) lastSections.set(model.civil, new Map());
  const kept = lastSections.get(model.civil), last = kept.get(id), { perpendicular, step } = model.cuts.find((one) => one.id === id);
  if (last && last.equipment === equipment && last.perpendicular === perpendicular && last.step === step && Object.keys(model).every((key) => key === "cuts" || model[key] === last.model[key])) return last.view;
  const view = structureView(model, { view: "section", cut: id, equipment, beyond: true });
  kept.set(id, { model, equipment, perpendicular, step, view });
  return view;
}

function structureSheet(model, { equipment = false } = {}) {
  const { kind, name, construction: c, geometry: { lengthM: L, widthM: W, depthM: D, floorRL: F, wallTopRL: T, shape }, ports, water } = model;
  if (!c) throw new RangeError("A structure's sheet needs a construction");
  const round = shape === "circular", WL = water.wlRL ?? water.currentRL, known = { ...SOURCES[kind], ...ownWords(c) }, { launders } = c;
  const cut = model.cuts.find(({ id }) => id === "A-A"), home = atHome(model, "A-A"), Y = cut.perpendicular;
  const section = sectionView(model, "A-A", equipment), plan = structureView(model, { view: "plan", equipment });
  const over = equipment ? c.overheadM : 0, out = c.wallM + c.pipe.projectionM;
  const scale = Math.min(396 / (L + 2 * out), 235 / (D + c.slabM + 0.2 + over)), left = 300 - L * scale / 2;
  const planScale = Math.min(396 / (L + 2 * out), 300 / (W + 2 * out)), planLeft = 300 - L * planScale / 2;
  const low = F - c.slabM, y0 = 215 + ((T + over + low) / 2) * scale;
  const parts = [], callouts = [[], []];
  const part = (title, text, source, figure, side, at) => {
    parts.push({ number: parts.length + 1, name: title, known: text, source });
    callouts[figure].push({ number: parts.length, side, at });
  };
  const own = (id, text) => [known[id]?.[0] ?? text, known[id]?.[1]];
  const slope = c.floor?.radial && c.floor.radial.at(-1), edge = slope && c.floor.radial.at(-2);
  const deepest = c.corners ? ", to the pocket" : c.pit || c.floor?.radial || c.tubes ? ", to the hopper" : "";
  const { floorAt } = model.civil, soffit = 0.45 * c.slabM, plane = (u) => cut.step && u > cut.step.at ? cut.step.perpendicular : Y;
  // Off its middle a round tank is cut shorter and its floor higher.
  const { lo, hi, outLo } = wallsAt(model, 0, Y), at = (part) => lo + (hi - lo) * part, bed = Math.min(...section.floor.map(([, z]) => z));
  const lip = c.launder && (round ? L / 2 + Math.sqrt(Math.max(0, (L / 2 - c.launder.widthM + c.launder.thicknessM / 2) ** 2 - (Y - W / 2) ** 2)) : L - c.launder.widthM + c.launder.thicknessM / 2);

  part("Wall", `${mm(c.wallM)} thick`, undefined, ...c.open ? [1, "top", [L * 0.2, W + c.wallM / 2]] : [0, "top", [(lo + outLo) / 2, T - 0.15]]);
  if (c.crossWall) part(...[0, 1, 2].map((i) => known.crossWall[i]), 0, "top", [(c.crossWall.x0 + c.crossWall.x1) / 2, c.crossWall.topRL - 0.3]);
  if (launders) {
    const { upstreamX: x0, thicknessM: t, undersideRL: low, count } = launders, x = x0 + launders.lengthM * 0.45, seen = section.primitives.filter(({ id }) => id === "outlet-launder"), cutHere = seen.some(({ role }) => role === "section");
    part("Outlet launders", `${count}, each ${m(launders.lengthM)} long, ${m(launders.widthM)} wide and ${m(launders.depthM)} deep outside. The water goes over both sides`, undefined,
      ...seen.length ? [0, "top", [x, low + (cutHere ? t / 2 : launders.depthM / 2)]] : [1, "top", [x, launders.parts.at(-1).max[1] - t / 2]]);
    part("Outlet channel", `${mm(c.launder.widthM)} wide, ${mm(c.launder.thicknessM)} thick. Takes the water from the launders`, undefined, 0, "top", [L - c.launder.widthM * 0.35, WL - c.launder.depthM + c.launder.thicknessM / 2]);
  } else if (c.launder) part("Launder", `${mm(c.launder.widthM)} wide, ${mm(c.launder.thicknessM)} thick${known.launder ? `. ${known.launder[0]}` : "; its lip holds the water level"}`, known.launder?.[1], 0, "top",
    lip > L / 2 + 0.01 ? [lip, (c.launder.lipRL ?? WL) - 0.08] : [at(0.8), WL - c.launder.depthM + 0.06]);
  // The baffles stop short of one side wall in turn, so near a wall the cut misses every other one.
  const wanted = c.baffles?.[Math.floor(c.baffles.length / 3)], met = model.civil.primitives.filter(({ id, min, max }) => id === "contact-baffle" && min[1] <= Y && max[1] >= Y);
  const baffle = met.map(({ min, max }) => (min[0] + max[0]) / 2).sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted))[0];
  if (c.baffles) part("Baffles", ...own("baffles", "Turn the flow back and forth"), 0, "top", [baffle ?? c.baffles[0], WL - 0.4]);
  if (known.benching) part("Benching", ...own("benching"), 0, "bottom", c.crossWall ? [c.crossWall.x0 - 0.13, F + 0.1] : [0.34, F + 0.1]);
  if (c.corners) part("Corner benching", ...own("corners"), 1, "top", [L * 0.08, W * 0.94]);
  const along = round ? at(0.8) : L * (c.pit ? 0.6 : 0.42);
  const floorText = slope ? [`${mm(c.slabM)} thick, falls 1 in ${Math.round((slope[0] - edge[0]) / (slope[1] - edge[1]))} to the middle`]
    : [`${mm(c.slabM)} thick${known.floor ? `. ${known.floor[0]}` : ""}`, known.floor?.[1]];
  part("Floor slab", floorText[0], floorText[1], 0, "bottom", [along, floorAt(along, Y) - soffit]);
  if (c.pit || c.floor?.radial) {
    const off = Math.abs(Y - W / 2), u = c.pit ? c.pit.bounds[2] + 0.12 : L / 2 - 0.69 * Math.sqrt(Math.max(0, edge[0] ** 2 - off ** 2));
    // Past the hopper, only the plan still shows it.
    const deep = c.pit ? Y > c.pit.rim[1] && Y < c.pit.rim[3] : off < edge[0] - 0.05;
    part(known.hopper?.[2] ?? "Sludge hopper", ...own("hopper", "In the middle"), ...deep ? [0, "bottom", [u, floorAt(u, Y)]] : [1, "top", c.pit ? [u - 0.12, (c.pit.bounds[1] + c.pit.bounds[3]) / 2] : [L / 2 - 0.9, W / 2]]);
  }
  const seen = new Map();
  for (const port of ports) {
    const key = port.anchorM.join();
    if (seen.has(key)) seen.get(key).push(port); else seen.set(key, [port]);
  }
  for (const [{ id, surface, anchorM: [x, y, z] }, ...others] of seen.values()) {
    const title = [id, ...others.map((other) => other.id)].map(said).map((words, i) => i ? words.toLowerCase() : words).join(", ");
    const bore = mm(2 * c.bores[id]), far = c.wallM * 0.5, past = c.wallM + c.pipe.projectionM * 0.6;
    // One that stands past the cut still shows where it comes out of the tank.
    const shown = y > plane(x) - c.bores[id];
    if (c.open?.includes(surface)) { part(title, "The channel goes on, as wide as it is here", undefined, 0, "top", [surface === "west" ? -c.wallM * 0.5 : L + c.wallM * 0.5, F + D * 0.4]); continue; }
    if (c.over?.[id]) { part(title, c.over[id], undefined, 1, "top", [x, W + c.wallM * 0.5]); continue; }
    if (surface === "floor") part(title, `Pipe through the floor, ${bore} bore`, undefined, ...shown ? [0, "bottom", [x, F - c.slabM - (Math.abs(y - plane(x)) < c.bores[id] - 1e-6 ? -c.slabM * 0.3 : 0.08)]] : [1, "top", [x, y]]);
    else if (["west", "east"].includes(surface) && shown) {
      part(title, `Opening through the wall, ${bore} bore`, undefined, 0, z < F + D * 0.4 ? "bottom" : "top", [surface === "west" ? -past : L + past, z]);
    } else part(title, `Opening through the wall, ${bore} bore`, undefined, 1, "top", { west: [-far, y], east: [L + far, y], south: [x, -far], north: [x, W + far] }[surface]);
  }
  if (equipment) for (const [ids, title, text, source] of EQUIPPED) {
    // What the cut goes through is numbered before what stands past it, and what it leaves behind is numbered in the plan.
    const all = section.primitives.filter((one) => ids.includes(one.id)), cutHere = all.filter(({ beyond }) => !beyond);
    const drawn = cutHere.length ? cutHere : all, found = drawn.length ? drawn : plan.primitives.filter((one) => ids.includes(one.id)), one = found[Math.floor(found.length * 0.62)];
    if (!one) continue;
    // The middle of a closed part, the end of a bridge so that its drive is clear of it, and a point on a line.
    const reach = (k, part) => { const all = one.points.map((point) => point[k]), low = Math.min(...all); return low + (Math.max(...all) - low) * part; };
    const at = one.id === "scum-pipe" ? [one.centre[0], one.centre[1] + one.radius] : one.centre ?? (one.closed || ids[0] === "access-bridge" ? [reach(0, ids[0] === "access-bridge" ? 0.12 : 0.5), reach(1, ids[0] === "fill-pipe" ? 0.9 : 0.5)] : [0, 1].map((k) => (one.points[0][k] + one.points[1][k]) / 2));
    part(title, text, source, ...drawn.length ? [0, at[1] > F + D * 0.45 ? "top" : "bottom", at] : [1, "top", at]);
  }
  const X = (x) => left + x * scale, PX = (x) => planLeft + x * planScale, py = 212 + W * planScale / 2, across = `${round ? "⌀ " : ""}${m(L)}`;
  const sizes = [[round ? "Inside diameter" : "Inside length", m(L)], ...round ? [] : [["Inside width", m(W)]], [`Inside depth${deepest}`, m(D)],
    [`${water.wlRL === undefined ? "Water now" : "Water depth"}${deepest}`, m(WL - F)], ["Freeboard", m(T - (water.twlRL ?? WL))]];
  const ends = cut.points.map(([x, y]) => [x, y]);
  if (setByCaller(c)) sizes.push(...clarifierSizes(c));
  const fall = c.levels?.floorSlope, under = L * 0.82, below = floorAt(under, Y) - c.slabM * 1.2;
  const cutLine = [[-out - 0.1, ends[0][1]], ...ends.slice(1, -1), [L + out + 0.1, ends.at(-1)[1]]];
  const cross = !round && model.cuts.find(({ id }) => id === "B-B").perpendicular;
  // Letters stand at the tail of the arrows, which point the way each section is seen.
  const ends2 = [-out - 0.1, W + out + 0.1], look = 14 / planScale;
  const arrows = [...[cutLine[0], cutLine.at(-1)].map(([x, y], i) => [[x + (i ? 1 : -1) * 2 / planScale, y], [x + (i ? 1 : -1) * 2 / planScale, y + look]]),
    ...round ? [] : ends2.map((y) => [[cross, y], [cross + look, y]])].map(([from, to]) => ({ from, to, cut: true }));
  const bottom = Math.max(y0 - low * scale, y0 - (F - c.slabM) * scale) + 0;
  const mark = markAt(section, [round || c.mixer ? 0.7 : 0.5, 0.3, 0.15]), length = round ? home ? across : m(hi - lo) : across;
  const title = `${name}${equipment ? "" : ", structure only"}`;
  // Launders, and the baffle and pipe before them, can be found in the drawing by their part's ID.
  const names = launders && { identify: ({ partId: part }) => part && { part } };
  return {
    id: `${kind}${equipment ? "" : "-structure"}`, name: title, sizes,
    summary: equipment ? "The structure with the equipment in it." : "The concrete, its openings and the water it holds, with the equipment left out.",
    parts, notes: ["Tinted: the water.", ...round ? ["A round tank looks the same from every side, so it has one section."] : ["Section B–B is seen towards the outlet. What stands past the cut is in lighter lines."],
      "Pipes in the walls are at other levels than the plan is cut at, so they are dashed there.",
      ...home && atHome(model, "B-B") ? [] : [...equipment ? ["A machine that the cut goes through is shown whole, by its outline."] : [], "The section line has been moved. A part that it leaves behind is numbered in the plan."],
      ...cut.step ? [equipment ? "Section A–A goes through the inlet and steps over to a pump. The other pumps are in the plan and in section B–B." : "Section A–A goes through the inlet and steps over to the pumps’ outlet."] : [],
      ...setByCaller(c) ? ["The hopper, floor and launders are as they were given. Nothing here works out or checks a design."] : [],
      ...c.hopper?.custom && c.hopper.bottomWidthM > 0.6 + 1e-6 ? ["How the sludge gets across the hopper’s bottom to its outlet is a separate decision, and is not shown."] : [],
      ...fall && equipment ? ["The floor and the scraper fall to the hopper, so section B–B shows only the nearest flight of each run past the cut."] : []],
    figures: [
      { id: `${kind}-${equipment ? "full" : "structure"}-section`, title: `Section A–A${home ? "" : Math.abs(Y - W / 2) < 0.005 ? ", through the middle" : `, ${m(Math.abs(Y - W / 2))} off the middle`}`, description: `${title}, cut lengthwise.`,
        placements: [{ view: section, scale, at: [left, y0] }], callouts: callouts[0],
        columns: { top: Math.max(22, y0 - (T + over) * scale - 34), bottom: Math.min(400, bottom + 34) },
        marks: mark === null ? [] : [{ d: surfaceMark(X(mark), y0 - WL * scale), role: "secondary" }],
        dimensions: [
          { axis: "y", from: [outLo, bed], to: [outLo, T], position: X(-out) - 54, text: m(T - bed) },
          { axis: "y", from: [outLo, bed], to: [outLo, WL], position: X(-out) - 8, text: m(WL - bed) },
          { axis: "x", from: [lo, low], to: [hi, low], position: Math.min(400, bottom + 34) + 27, text: length },
        ],
        ...(fall && { arrows: [{ from: [under + 22 / scale, below - 9 / scale + fall * 22 / scale], to: [under - 22 / scale, below - 9 / scale - fall * 22 / scale] }] }),
        labels: [...fall ? [{ at: [under, below - 22 / scale], text: oneIn(fall) }] : [], ...section.levels.filter(({ name }) => name === "TWL" || name === "BWL").map(({ name, rl }) => ({ at: [at(0.3), rl + (name === "TWL" ? 4 : -11) / scale], text: name })),
          ...(section.pumps ?? []).map(({ number, count, at }) => ({ at: [at[0] - 0.3, F + 0.62], text: `Pump ${number} of ${count}`, align: "end" }))] },
      { id: `${kind}-${equipment ? "full" : "structure"}-plan`, title: "Plan", description: `${title}, from above.`,
        placements: [{ view: plan, scale: planScale, at: [planLeft, py] }], callouts: callouts[1], columns: { top: Math.max(22, py - (W + out) * planScale - 26) },
        marks: [{ d: `M${cutLine.map(([x, y]) => `${PX(x)} ${py - y * planScale}`).join("L")}`, role: "centerline", cut: true },
          ...round ? [] : [{ d: `M${PX(cross)} ${py + (out - 0.1) * planScale}V${py - (W + out + 0.1) * planScale}`, role: "centerline", cut: true }]],
        arrows,
        dimensions: [
          { axis: "x", from: [0, -c.wallM], to: [L, -c.wallM], position: py + out * planScale + (round ? 24 : 40), text: across },
          ...round ? [] : [{ axis: "y", from: [-c.wallM, 0], to: [-c.wallM, W], position: PX(-out) - 30, text: m(W) }],
        ],
        labels: [...round ? [] : ends2.map((y, i) => ({ at: [cross - 8 / planScale, y - (i ? 0 : 7) / planScale], text: "B", value: false, cut: true })),
          ...[cutLine[0], cutLine.at(-1)].map((at, i) => ({ at: [at[0] + (i ? 8 : -8) / planScale, at[1] - 9 / planScale], text: "A", value: false, cut: true })),
          ...(plan.pumps ?? []).map(({ number, at }) => ({ at: [at[0], at[1] + 0.26 + 5 / planScale], text: String(number), value: false }))] },
      ...round ? [] : [crossSection(model, title, equipment)],
    ].map((figure) => ({ ...figure, ...names })),
  };
}

/** Where along a section its water mark can stand: the first of the places wanted where there is a surface, or none. */
function markAt({ levels, span: [lo, hi] }, wanted) {
  const { segments = [] } = levels.find(({ name }) => name === "WL" || name === "CURRENT") ?? {};
  const wide = segments.filter(([a, b]) => b - a > 0.3);
  return wanted.map((part) => lo + (hi - lo) * part).find((u) => wide.some(([a, b]) => u > a + 0.1 && u < b - 0.1)) ?? (wide[0] ? (wide[0][0] + wide[0][1]) / 2 : null);
}

/** Whether a clarifier's hopper, floor or launders are the caller's own, and what a sheet then says about them. */
const setByCaller = ({ hopper, levels, launders }) => Boolean(hopper?.custom || levels?.floorSlope || launders);
const oneIn = (fall) => `1 in ${Number((1 / fall).toFixed(1))}`;
function ownWords(c) {
  if (!setByCaller(c)) return {};
  const { hopper: { custom, inletAngleDeg, outletAngleDeg, sideAngleDeg, fullWidth }, levels: { floorSlope } } = c, deg = (value) => `${Math.round(value)}°`;
  return { ...(floorSlope && { floor: [`Falls ${oneIn(floorSlope)} to the hopper`] }),
    ...(custom && { hopper: [`At the inlet end${fullWidth ? ", across the whole tank" : ""}. Sides at ${deg(inletAngleDeg)} to the inlet, ${deg(outletAngleDeg)} to the floor and ${deg(sideAngleDeg)} across`] }) };
}
function clarifierSizes({ hopper: h, levels, launders, launder }) {
  const rl = (value) => `RL ${value.toFixed(2)} m`, by = (...sides) => `${sides.map((one) => Number(one.toFixed(2))).join(" × ")} m`;
  return [["Hopper at its lip, along × across", by(h.lengthM, h.widthM)], ["Hopper at its bottom", by(h.bottomLengthM, h.bottomWidthM)], ["Hopper depth", m(h.depthM)], ["Hopper volume to its lip", `${h.volumeM3.toFixed(2)} m³`],
    ...levels.floorSlope ? [["Floor fall to the hopper", oneIn(levels.floorSlope)]] : [],
    ["Hopper bottom", rl(levels.hopperBottomRL)], ["Hopper lip", rl(levels.hopperLipRL)], ["Floor at the outlet", rl(levels.outletFloorRL)], ["Water", rl(levels.waterRL)],
    ...launders ? [["Launders, length × width × depth", `${launders.count} of ${by(launders.lengthM, launders.widthM, launders.depthM)}`], ["Launder floor", rl(launders.invertRL)], ["Outlet channel depth", m(launder.depthM)]] : []];
}

/** The section across, seen towards the outlet, with what stands past the cut in quieter lines. */
function crossSection(model, title, equipment) {
  const { kind, construction: c, water, geometry: { widthM: W, depthM: D, floorRL: F, wallTopRL: T } } = model;
  const view = sectionView(model, "B-B", equipment), out = c.wallM, over = equipment ? c.overheadM : 0;
  const scale = Math.min(380 / (W + 2 * out), 290 / (D + c.slabM + 0.2 + over)), left = 290 - W * scale / 2, low = F - c.slabM, WL = water.wlRL ?? water.currentRL;
  const plane = model.cuts.find(({ id }) => id === "B-B").perpendicular, bed = Math.min(...view.floor.map(([, z]) => z)), home = atHome(model, "B-B");
  const mark = markAt({ ...view, levels: view.levels.map((one) => ({ ...one, segments: one.segments.map(([a, b]) => [W - b, W - a]) })) }, [0.2, 0.1, 0.4]);
  const y0 = 205 + ((T + over + low) / 2) * scale, stops = view.pumps?.length ? [0, ...view.pumps.map(({ at }) => at[0]).sort((a, b) => a - b), W] : [0, W];
  // The hopper's own sizes, where the cut goes through its bottom. The view is mirrored, and so are they.
  const { pit } = c, own = c.hopper?.custom && plane > pit.bounds[0] - 1e-6 && plane < pit.bounds[2] + 1e-6, foot = y0 - low * scale;
  const wide = own ? [[pit.bounds[1], pit.bounds[3]], [pit.rim[1], pit.rim[3]]].filter(([a, b], i, all) => b - a < W - 1e-6 && (!i || b - a > all[0][1] - all[0][0] + 1e-6)) : [];
  return { id: `${kind}-${equipment ? "full" : "structure"}-across`, title: `Section B–B, ${home ? view.pumps ? "along the pumps" : ACROSS[kind] ?? "across" : `${m(plane)} from the inlet wall`}`,
    description: `${title}, cut across and seen towards the outlet.`,
    placements: [{ view, scale, at: [left, y0] }],
    marks: mark === null ? [] : [{ d: surfaceMark(left + mark * scale, y0 - WL * scale), role: "secondary" }],
    dimensions: [...stops.slice(1).map((y, i) => ({ axis: "x", from: [stops[i], low], to: [y, low], position: foot + 30 + 22 * wide.length, text: m(y - stops[i]) })),
      { axis: "y", from: [-out, bed], to: [-out, T], position: left - out * scale - 24, text: m(T - bed) },
      ...wide.map(([a, b], i) => ({ axis: "x", from: [W - b, low], to: [W - a, low], position: foot + 30 + 22 * i, text: m(b - a) })),
      ...own ? [{ axis: "y", from: [W + out, F], to: [W + out, F + pit.rise], position: left + (W + out) * scale + 24, text: m(pit.rise), after: true }] : []],
    labels: (view.pumps ?? []).map(({ number, at }, i, all) => {
      const side = at[0] < W / 2 || all.length === 1 ? -1 : 1;
      return { at: [at[0] + side * 0.32, F + 0.55], text: `Pump ${number}`, align: side < 0 ? "end" : "start" };
    }) };
}

/**
 * What a sheet holds: its parts, sizes, notes and figures, before they are drawn. The asset is an equipment ID or a structure's model.
 * `settings` changes a piece of equipment: `{ diameter: 2800, sand: 700 }`. `EQUIPMENT_SETTINGS` lists what each one takes.
 */
export function assetSheet(asset, { settings, ...options } = {}) {
  if (typeof asset === "string") return equipmentSheet(asset, settings);
  if (settings) throw new TypeError("Only equipment takes settings. Give a structure its sizes when its model is made");
  return structureSheet(asset, options);
}

/**
 * The asset by itself as SVG drawings, one for each figure of its sheet. `annotated: false` leaves the drawing alone.
 * `cutMarks: false` leaves out only the section lines, their arrows and letters, for a page that draws its own to be dragged.
 * `parts: true` marks the shapes of a piece of equipment also with `data-part-number`, for a page that picks parts by number. `data-part`, the ID, is always there.
 * `detail: "seals"` gives a close-up in place of the view from outside, and rings its place in the section. `EQUIPMENT_DETAILS` lists them.
 * `details: true` adds every close-up after the other drawings.
 * `sheet` is what `assetSheet` answered for the same asset, equipment and settings, for a page that needs both and draws often.
 */
export function assetDrawings(asset, { detail, details = false, parts = false, annotated = true, cutMarks = true, equipment, settings, sheet = assetSheet(asset, { equipment, settings }), ...options } = {}) {
  const { details: close = [] } = sheet;
  let { figures } = sheet;
  if (detail !== undefined) {
    const one = close.find(({ id }) => id === `${sheet.id}-detail-${detail}`);
    if (!one) throw new RangeError(`Unknown close-up ${detail} of ${sheet.id}. It has ${EQUIPMENT_DETAILS[asset]?.map(({ id }) => id).join(", ") || "none"}`);
    figures = [{ ...figures[0], ring: one.place }, one];
  } else if (details) figures = [...figures, ...close];
  return figures.map((figure) => {
    const { id, title, description, placements, identify, fluid, ring } = figure, marks = [...figure.marks ?? [], ...ring ? [ring] : []];
    figure = { ...figure, ...(ring && { marks }) };
    if (!cutMarks) for (const key of ["marks", "arrows", "labels"]) if (figure[key]) figure[key] = figure[key].filter(({ cut }) => !cut);
    const drawn = annotated ? figure : { id, title, description, placements, identify, fluid, ...(ring && { marks: [ring] }) };
    if (parts && typeof asset === "string") {
      const numbers = partNumbers(asset, figure.detail);
      drawn.identify = (one) => ({ ...identify(one), "part-number": numbers[one.id] });
      drawn.callouts = drawn.callouts?.map((one) => ({ ...one, data: { ...one.data, "part-number": one.number } }));
    }
    return { id, title, svg: figureSvg(drawn, options) };
  });
}

const STYLE = `:root{color-scheme:light dark;--paper:#fbfaf6;--ink:#171717;--quiet:#6b6a66;--rule:#dedcd4;--fluid:#cfe0f1;--plotter-ink:var(--ink)}
@media(prefers-color-scheme:dark){:root{--paper:#121314;--ink:#ededed;--quiet:#9b9a96;--rule:#2e3032;--fluid:#25425e}}
:root[data-theme=light]{color-scheme:light;--paper:#fbfaf6;--ink:#171717;--quiet:#6b6a66;--rule:#dedcd4;--fluid:#cfe0f1}
:root[data-theme=dark]{color-scheme:dark;--paper:#121314;--ink:#ededed;--quiet:#9b9a96;--rule:#2e3032;--fluid:#25425e}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:400 14px/1.5 "Cal Sans",system-ui,sans-serif;font-variation-settings:"GEOM" 25;font-synthesis:none}
main{max-width:1240px;margin:auto;padding:40px 32px 56px}h1{font-size:28px;line-height:1.2;font-weight:400;margin:0 0 6px}h2{font-size:14px;font-weight:400;margin:0 0 6px;color:var(--quiet)}
header p{max-width:64ch;margin:0}.sheet{display:grid;grid-template-columns:minmax(0,1.75fr) minmax(300px,1fr);gap:28px 48px;margin-top:28px;align-items:start}
figure{margin:0 0 28px;border-top:1px solid var(--rule);padding-top:10px}figcaption{color:var(--quiet)}figure svg{display:block;width:100%;height:auto}[data-processvg-fluid]{fill:var(--fluid);fill-opacity:.55}
section{border-top:1px solid var(--rule);padding-top:10px;margin-bottom:28px}table{width:100%;border-collapse:collapse}td{padding:7px 0;vertical-align:top;border-bottom:1px solid var(--rule)}tr:last-child td{border-bottom:0}
.n{width:30px;font-variant-numeric:tabular-nums;color:var(--quiet)}.known{color:var(--quiet);display:block}.size{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
ul{margin:0;padding-left:18px;color:var(--quiet)}li{margin:3px 0}cite{font-style:normal;font-size:12px;color:var(--quiet);display:block}
@media(max-width:860px){main{padding:24px 16px}.sheet{grid-template-columns:minmax(0,1fr)}}
@media print{@page{size:A4 landscape;margin:10mm}:root{--paper:#fff;--ink:#000;--quiet:#444;--rule:#bbb;--fluid:#dbe8f4}body{font-size:9.5px;print-color-adjust:exact}main{padding:0;max-width:none}h1{font-size:18px}.sheet{margin-top:10px;gap:0 24px;grid-template-columns:1fr 1fr 190px}.figures{grid-column:1/3;display:grid;grid-template-columns:1fr 1fr;gap:16px}td{padding:3px 0}cite{font-size:8px}figure,section{margin-bottom:12px;break-inside:avoid}}`;

/** The whole sheet as one HTML page. `font` is a URL or data URI for Cal Sans. */
export function assetSheetHtml(asset, { equipment, settings, font, theme = "auto" } = {}) {
  const { name, summary, parts, pieces = [], sizes, notes, figures, details = [] } = assetSheet(asset, { equipment, settings });
  const face = font ? `@font-face{font-family:"Cal Sans";src:url("${esc(font)}") format("woff2");font-weight:300 700}` : "";
  const cite = (source) => source ? `<cite>${esc(source)}</cite>` : "";
  const list = (all) => `<table>${all.map(({ number, name: part, known, source }) =>
    `<tr><td class="n">${number}</td><td>${esc(part)}<span class="known">${esc(known)}</span>${cite(source)}</td></tr>`).join("")}</table>`;
  return `<!doctype html>
<html lang="en"${theme === "auto" ? "" : ` data-theme="${theme}"`}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(name)}</title><style>${face}${STYLE}</style></head>
<body><main><header><h1>${esc(name)}</h1><p>${esc(summary)}</p></header><div class="sheet"><div class="figures">
${[...figures, ...details].map((figure) => `<figure><figcaption>${esc(figure.note ? `${figure.title}. ${figure.note}` : figure.title)}</figcaption>${figureSvg(figure).replace("<svg ", '<svg data-host-ink="" ')}</figure>`).join("\n")}
</div><div><section><h2>Parts</h2>${list(parts)}</section>${pieces.length ? `
<section><h2>More in the close-ups</h2>${list(pieces)}</section>` : ""}
<section><h2>Sizes</h2><table>${sizes.map(([label, size, source]) => `<tr><td>${esc(label)}${cite(source)}</td><td class="size">${esc(size)}</td></tr>`).join("")}</table></section>
<section><h2>Notes</h2><ul><li>Illustrative, and not for construction. Sizes are assumed, and so is every part without a reference.</li>${notes.map((note) => `<li>${esc(note)}</li>`).join("")}</ul></section>
</div></div></main></body></html>
`;
}
