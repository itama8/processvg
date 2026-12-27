// What a machine can show and how it moves, without a page: its views, its dials, the places in it that can be looked at closer,
// and the frame that holds a whole movement. Millimetres, with y up, as the library gives them.
import { EQUIPMENT_DETAILS, EQUIPMENT_SETTINGS, assetSheet, equipmentView } from "../src/index.mjs";
import { EQUIPMENT_VIEWS, equipmentDetail, equipmentMarks, partNumbers, withSettings } from "../src/equipment.mjs";
import { figureShapes } from "../src/figure.mjs";
import { render } from "../src/render.mjs";

const rad = (degrees) => degrees * Math.PI / 180;
const turnedBy = (degrees, [cx, cy] = [0, 0]) => { const c = Math.cos(rad(degrees)), s = Math.sin(rad(degrees)); return ([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]; };
const moved = (view, move, only = () => true) => ({ ...view,
  primitives: view.primitives.map((one) => !only(one.id) ? one : one.centre ? { ...one, centre: move(one.centre) } : { ...one, points: one.points.map(move) }),
  materials: (view.materials ?? []).map((one) => only(one.id) ? { ...one, rings: one.rings.map((ring) => ring.map(move)) } : one) });

// ---- The chain of the flight scraper, which the library draws standing still

// These follow the library's section: twelve teeth, on a sprocket of 250 mm whose shaft is 400 mm above the floor.
const CHAIN = { sprocket: 250, axle: 400, end: 2480, link: 2 * 250 * Math.sin(Math.PI / 12) };
/** A place on the chain, so many links after it meets the sprocket: in along the floor, round, and back above. */
function onChain(u) {
  const { sprocket: r, axle, link } = CHAIN;
  if (u <= 0) return [-u * link, axle - r];
  if (u >= 6) return [(u - 6) * link, axle + r];
  return [r * Math.cos(rad(-90 - 30 * u)), axle + r * Math.sin(rad(-90 - 30 * u))];
}
/** How many links there are from one flight to the next. A flight is on every second link. */
const between = (spacing) => 2 * Math.round(spacing / CHAIN.link / 2);
function chainRunning(view, links, spacing) {
  const { axle, end, link } = CHAIN, pieces = new Set(["flight", "shoe", "attachment"]);
  const still = moved({ ...view, primitives: view.primitives.filter(({ id }) => id !== "chain" && !pieces.has(id)) }, turnedBy(-30 * links, [0, axle]), (id) => id === "sprocket" || id === "shaft");
  // The flight that stands on the floor is the one that is carried round.
  const stood = view.primitives.filter(({ id }) => pieces.has(id)).slice(0, 3), hatched = view.materials.filter(({ id }) => id === "flight").slice(0, 1), at = 760, primitives = [], materials = still.materials.filter(({ id }) => id !== "flight");
  const run = Math.floor((end - 40) / link), part = links - 2 * Math.floor(links / 2);
  for (let i = -run - 2; i < run + 8; i++) {
    const u = i + part, a = onChain(u), b = onChain(u + 1);
    if (a[0] > end - 30 || b[0] > end - 30) continue;
    const wide = i % 2 === 0, half = wide ? 22 : 16, angle = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, turn = turnedBy(angle), long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const round = (x, from) => Array.from({ length: 13 }, (_, k) => [x + half * Math.cos(rad(from + 15 * k)), half * Math.sin(rad(from + 15 * k))]);
    primitives.push({ id: "chain", type: "path", role: wide ? "primary" : "secondary", closed: true, points: [...round(long, -90), ...round(0, 90)].map(turn).map(([x, y]) => [x + a[0], y + a[1]]) },
      { id: "chain", type: "circle", role: "secondary", centre: a, radius: 8 });
  }
  const every = between(spacing);
  for (let n = -2; n < 4; n++) {
    const u = -at / link + links + n * every;
    if (u < -(end - 90) / link || u > 6 + (end - 90) / link) continue;
    // On the sprocket a flight turns with it, and so it comes back upside down.
    const angle = -30 * Math.min(6, Math.max(0, u)), along = u <= 0 ? [-u * link, 0] : u >= 6 ? [(u - 6) * link, 0] : [0, 0], turn = turnedBy(angle, [0, axle]);
    const move = ([x, y]) => { const [p, q] = turn([x - at, y]); return [p + along[0], q + along[1]]; };
    primitives.push(...stood.map((one) => ({ ...one, points: one.points.map(move) })));
    materials.push(...hatched.map((one) => ({ ...one, rings: one.rings.map((ring) => ring.map(move)) })));
  }
  return { ...still, primitives: [...still.primitives, ...primitives], materials };
}

// ---- Dials

/** Movements that only the page makes. Each goes round and round: `loop` is how far it goes before it is where it began. */
const TURNS = {
  "mixer-top-entry": { key: "turn", name: "Turn the impeller", unit: "°", loop: 360, step: 5, pace: 70, view: "impeller", move: (view, by) => moved(view, turnedBy(by)) },
  // The arms turn clockwise. The tank and its hopper stand still.
  "scraper-rotary": { key: "turn", name: "Turn the arms", unit: "°", loop: 360, step: 5, pace: 30, view: "plan", move: (view, by) => moved(view, turnedBy(-by), (id) => id !== "wall" && id !== "hopper") },
  "scraper-flight": { key: "run", name: "Run the chain", unit: "mm", loop: ({ pitch }) => Math.round(between(pitch) * CHAIN.link), step: 20, pace: 420, view: "section", move: (view, by, { pitch }) => chainRunning(view, by / CHAIN.link, pitch) },
};
/** Settings that are a movement of the machine, in the words of its dial. The others change how big or how many. */
const MOVES = { lift: "Raise", apart: "Take apart", air: "Air", water: "Water level", open: "Open the press", liquid: "Liquid level", wrap: "Roller drop" };
/** The dial that a machine opens with, where it is not the library's first. */
const FIRST = { "pump-submersible": "apart" };

export const original = (id) => Object.fromEntries(EQUIPMENT_SETTINGS[id].map(({ key, value }) => [key, value]));
/** Every dial of a machine, movements first. */
export function dialsOf(id) {
  const turn = TURNS[id], own = EQUIPMENT_SETTINGS[id].map((one) => ({ ...one, name: MOVES[one.key] ?? one.name, moves: one.key in MOVES }));
  const moves = own.filter((one) => one.moves).sort((a, b) => (b.key === FIRST[id]) - (a.key === FIRST[id]));
  return [...turn ? [{ ...turn, moves: true, min: 0, value: 0 }] : [], ...moves, ...own.filter((one) => !one.moves)];
}
/** The top of a dial. That of the chain follows the spacing of its flights. */
export const topOf = (dial, values) => dial.loop ? typeof dial.loop === "function" ? dial.loop(values) : dial.loop : dial.max;
const settingsOf = (id, values) => Object.fromEntries(EQUIPMENT_SETTINGS[id].filter(({ key }) => values[key] !== undefined).map(({ key, whole }) => [key, whole ? Math.round(values[key]) : values[key]]));

// ---- Views

const NAMES = { section: "Cut open", elevation: "Side", plan: "Above", end: "End", across: "Across", impeller: "Impeller", face: "Plate" };
/** Views that are a closer look at a place in another one. They are not listed, but zoomed in to. */
const CLOSER = { "scraper-flight": ["detail"], "scraper-rotary": ["detail"], "decanter-floating": ["section", "detail"], "ultrafiltration-skid": ["detail"] };
export const viewsOf = (id) => Object.keys(EQUIPMENT_VIEWS[id]).filter((view) => !CLOSER[id]?.includes(view)).map((view) => ({ id: view, name: NAMES[view] }));

/** One view with the dials where they are. */
export function viewAt(id, name, values) {
  const view = equipmentView(id, name, settingsOf(id, values)), turn = TURNS[id];
  return turn?.view === name ? turn.move(view, values[turn.key] ?? 0, { ...original(id), ...values }) : view;
}
export function boundsOf({ primitives }) {
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { points, centre, radius } of primitives) for (const [x, y] of centre ? [[centre[0] - radius, centre[1] - radius], [centre[0] + radius, centre[1] + radius]] : points) {
    box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y);
  }
  return box;
}
const around = (boxes) => boxes.reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
/** The box that holds a view wherever one dial is put. A drawing framed by it keeps its size and stays in sight while the dial turns. */
export function frameOf(id, name, dial, values) {
  const top = topOf(dial, { ...original(id), ...values });
  return around(Array.from({ length: 9 }, (_, i) => dial.min + (top - dial.min) * i / 8).map((value) => boundsOf(viewAt(id, name, { ...values, [dial.key]: dial.whole ? Math.round(value) : value }))));
}
/** The views that a dial changes. */
export function movesIn(id, dial) {
  return viewsOf(id).map((view) => view.id).filter((name) => {
    if (dial.loop) return TURNS[id].view === name;
    const [a, b] = [dial.min, dial.max].map((value) => { const { primitives, materials, fluid } = viewAt(id, name, { [dial.key]: value }); return JSON.stringify([primitives, materials, fluid]); });
    return a !== b;
  });
}

// ---- Closer looks

/** A place in a view that the library draws again by itself, on its own origin: `at` is where that is in the view, and `grow` how much larger it is shown there. */
function placed(id, values, { view, centre, radius, at, grow = 1, ...one }) {
  const { figures } = assetSheet(id, { settings: settingsOf(id, values) }), on = figures[0].placements.findIndex((each) => each.name === view);
  return { ...one, centre: [at[0] + centre[0] * grow, at[1] + centre[1] * grow], radius: radius * grow,
    drawn: { view: viewAt(id, view, values), centre, radius, clip: true, callouts: on < 0 ? [] : figures[0].callouts.filter((each) => (each.on ?? 0) === on), arrows: on < 0 ? [] : (figures[0].arrows ?? []).filter((each) => (each.on ?? 0) === on) } };
}
const OTHERS = {
  "scraper-flight": (id, values) => values.run ? [] : [placed(id, values, { id: "flight", name: "One flight", host: "section", view: "detail", centre: [30, 60], radius: 185, at: [760, 0] })],
  "scraper-rotary": (id, values) => {
    const [x, y] = assetSheet(id, { settings: settingsOf(id, values) }).figures[0].callouts.find(({ part }) => part === "plough").at;
    return [placed(id, values, { id: "plough", name: "One plough", host: "section", view: "detail", centre: [0, 135], radius: 178, at: [x, y - 90], grow: 2 })];
  },
  "decanter-floating": (id, values) => {
    // The arm is 3 m long. Its draw tube hangs 300 mm under the water, and the hinge is 900 mm above the floor.
    const rise = (values.water ?? original(id).water) - 1200, end = [-Math.sqrt(3000 ** 2 - rise ** 2), rise];
    return [placed(id, values, { id: "float", name: "Float and draw tube", host: "elevation", view: "section", centre: [0, 150], radius: 325, at: end }),
      placed(id, values, { id: "joint", name: "Swinging joint", host: "elevation", view: "detail", centre: [40, -40], radius: 620, at: [0, 0] })];
  },
  "ultrafiltration-skid": (id, values) => [placed(id, values, { id: "fibre", name: "Wall of a fibre", host: "section", view: "detail", centre: [0, 0], radius: 112, at: [-20, 210], grow: 0.4 })],
};
/** Whether the closer looks of a machine take long to make. Then only the one that is open is made while a dial moves. */
export const isFine = (id) => EQUIPMENT_DETAILS[id].length > 0;
/** The places of a machine that can be looked at closer, where they are now, or `only` one of them. A pump in parts has none. */
export function closeUps(id, values, only) {
  const own = EQUIPMENT_DETAILS[id].length ? withSettings(id, settingsOf(id, values), () => EQUIPMENT_DETAILS[id].filter((one) => !only || one.id === only).map(({ id: one, name }) => {
    const { view, callouts, arrows, centre, radius, place } = equipmentDetail(id, one);
    return place && { id: one, name, host: "section", centre: place.centre, radius: place.radius, drawn: { view, callouts, arrows, centre, radius }, file: true };
  })).filter(Boolean) : [];
  return [...own, ...OTHERS[id]?.(id, values) ?? []];
}
/** The numbers of the parts and pieces that a view shows. */
export function numbersIn(id, { primitives }, detail = false) {
  const numbers = partNumbers(id, detail && isFine(id));
  return new Set(primitives.flatMap((one) => String(numbers[one.id] ?? "").split(" ")).filter(Boolean).map(Number));
}
/** The callouts and arrows of a view that the machine's sheet has them for. */
export function notesOf(id, name, values) {
  const { figures } = assetSheet(id, { settings: settingsOf(id, values) });
  const [figure, on] = figures.map((one) => [one, one.placements.findIndex((each) => each.name === name)]).find(([, at]) => at >= 0) ?? [];
  if (!figure) return { callouts: [], arrows: [] };
  const here = (one) => (one.on ?? 0) === on;
  // A chain or an arm that has gone round is no longer where its number points.
  const turn = TURNS[id], gone = turn?.view === name && values[turn.key] ? ["flight", "shoe", "attachment", "plough", "arm", "blade"] : [];
  return { callouts: (figure.callouts ?? []).filter((one) => here(one) && !gone.includes(one.part)), arrows: (figure.arrows ?? []).filter(here) };
}

/** The marks of a view, `scale` units to the millimetre, with its origin at nought. */
export function inkOf(id, view, scale, { arrows = [], detail = false } = {}) {
  detail &&= isFine(id);
  const marks = equipmentMarks(id, detail), numbers = partNumbers(id, detail);
  return render(figureShapes({ placements: [{ view, scale, at: [0, 0] }], arrows: arrows.map(({ from, to }) => ({ from, to })), fluid: marks.fluid, identify: (one) => ({ ...marks.identify(one), "part-number": numbers[one.id] }) }));
}
