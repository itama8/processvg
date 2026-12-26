// A scene is a short description of a drawing: what is in it, what is next to what, and what joins what. The library checks
// it, finds the places, the routes and the room for labels, and draws it. Format and examples: docs/scenes.md.
import { assetDrawings } from "./asset-sheet.mjs";
import { CONSTRUCTION_DEFAULTS, SYMBOLS, byId, createStructureModel, moveCut, placeSymbol } from "./library.mjs";
import { offSheet, routeLine } from "./lines.mjs";
import { esc, render, svgDoc } from "./render.mjs";
import { hitsBox, meeting, route, segmentsOf } from "./route.mjs";
import { shapeBounds, symbolOptions } from "./symbol-svg.mjs";

const NORMAL = { right: [1, 0], left: [-1, 0], above: [0, -1], below: [0, 1] };
const FACE = { right: [1, 0], left: [-1, 0], top: [0, -1], bottom: [0, 1] };
const TYPES = { flow: "line-flow", process: "line-process", electric: "line-electric", data: "line-data", pneumatic: "line-pneumatic", hydraulic: "line-hydraulic", shaft: "shaft" };
const SIGNALS = new Set(["electric", "data", "pneumatic", "hydraulic"]);
const FLUIDS = new Set(["pneumatic", "hydraulic"]);
const TURNS = new Set(["Lines", "Valves", "Actuators", "Gates"]);
const INLETS = new Set(["in", "suction", "motive", "sample-in", "air", "wash-water", "seal-liquid", "left"]);
const SHEET = [560, 440], EDGE = 16, GAP = 40;
const PLACE = ["at", "next", "side", "gap", "port"];
const KEYS = {
  scene: ["title", "desc", "size", "sheet", "symbols", "units", "joints", "links", "lines", "notes", "tank"],
  symbols: ["id", ...PLACE, "turn", "scale", "tag", "label", "labelAt", "closed", "standby", "options"],
  units: ["shape", "width", "height", ...PLACE, "label", "ports", "standby"], joints: [...PLACE],
  links: ["from", "to", "line", ...PLACE, "turn", "label", "labelAt", "standby"],
  lines: ["path", "type", "label", "standby"], notes: ["at", "next", "side", "gap", "text"],
  tank: ["kind", "lengthM", "widthM", "depthM", "cuts", "view", "equipment", "notes"],
};
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isPoint = (value) => Array.isArray(value) && value.length === 2 && value.every(Number.isFinite);
const isText = (value) => typeof value === "string" && value.trim() !== "";
const add = ([x, y], [u, v], by = 1) => [x + u * by, y + v * by];
const grow = ([left, top, right, bottom], by) => [left - by, top - by, right + by, bottom + by];
const meet = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const isBubble = (item) => item?.spec.id?.startsWith("inst-");

/** The known word most like the one that was written, if any is like it. */
function closest(word, known) {
  const distance = (a, b) => {
    let row = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (const [i, one] of [...a].entries()) {
      const next = [i + 1];
      for (let j = 0; j < b.length; j++) next.push(Math.min(next[j] + 1, row[j + 1] + 1, row[j] + (one === b[j] ? 0 : 1)));
      row = next;
    }
    return row.at(-1);
  };
  const parts = (text) => new Set(text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)), asked = parts(word);
  const scored = known.map((one) => [distance(word.toLowerCase(), one.toLowerCase()) - 3 * [...parts(one)].filter((part) => asked.has(part)).length, one]).sort((a, b) => a[0] - b[0]);
  return scored.length && scored[0][0] <= Math.max(2, word.length / 3) ? scored[0][1] : undefined;
}
const hint = (word, known) => { const like = closest(String(word), known); return like ? ` Did you mean "${like}"?` : ""; };

// ---- Items: a symbol, a unit or a joint, drawn round (0, 0) and then put in its place

function facing(at, [left, top, right, bottom]) {
  // On a corner a pipe leaves level, as a pump's discharge does.
  const edges = [["left", at[0] - left], ["right", right - at[0]], ["top", at[1] - top], ["bottom", bottom - at[1]]];
  return FACE[edges.reduce((best, one) => one[1] < best[1] - 1e-6 ? one : best)[0]];
}
function drawItem({ group, spec, turn = 0 }, [x, y] = [0, 0]) {
  if (group === "joints") return { shapes: [{ c: [x, y, 2], fill: "solid", role: "dot" }], box: [x - 2, y - 2, x + 2, y + 2], ports: [{ name: "", also: [], at: [x, y] }] };
  if (group === "units") {
    const { width = 44, height = spec.shape === "circle" ? width : 44, label, ports = {} } = spec, [w, h] = [width / 2, height / 2], box = [x - w, y - h, x + w, y + h];
    const lines = label === undefined ? [] : [label].flat(), role = spec.standby ? "secondary" : undefined;
    const spot = (side, part = 0.5) => ({ at: side === "left" || side === "right" ? [x + (side === "left" ? -w : w), y - h + height * part] : [x - w + width * part, y + (side === "top" ? -h : h)], normal: FACE[side] });
    const own = Object.entries(ports).map(([name, where]) => ({ name, also: [], ...spot(...[where].flat()) })), taken = new Set(own.map(({ name }) => name));
    const sides = [["left", ["in"]], ["right", ["out"]], ["top", []], ["bottom", []]].filter(([side]) => !taken.has(side)).map(([side, also]) => ({ name: side, also: also.filter((word) => !taken.has(word)), ...spot(side) }));
    return { box, ports: [...own, ...sides], shapes: [spec.shape === "circle" ? { c: [x, y, w], role } : { d: `M${box[0]} ${box[1]} H${box[2]} V${box[3]} H${box[0]} Z`, role },
      ...lines.map((text, i) => ({ t: [x, y + 3.6 + (i - (lines.length - 1) / 2) * 13, text], value: i > 0 }))] };
  }
  if (group === "links") {
    // The width of the words is a guess, as it is for every label here.
    const placed = offSheet({ direction: spec.to ? "out" : "in", streamId: spec.line, sheetRef: spec.to ?? spec.from, detail: "full", orientation: turn * 90, x, y,
      measureText: (text) => ({ left: text.length * 3, right: text.length * 3, ascent: 8, descent: 2 }) });
    const { left, top, right, bottom } = placed.bounds, box = [left, top, right, bottom], [name] = placed.portNames, at = placed.ports[0];
    return { shapes: spec.standby ? placed.shapes.map((shape) => shape.t ? shape : { ...shape, role: "secondary" }) : placed.shapes, box, ports: [{ name, also: [], at, normal: facing(at, box) }] };
  }
  const { renderScale, ...usual } = symbolOptions(spec.id), tag = spec.tag?.split("-");
  const placed = placeSymbol(spec.id, { x, y, q: turn, s: spec.scale ?? 1 }, { ...usual, ...(tag && isBubble({ spec }) && { tag: [tag[0], tag.slice(1).join("-")] }), ...(spec.closed !== undefined && { closed: spec.closed }), ...spec.options });
  const ink = placed.shapes.filter((shape) => !shape.t), box = shapeBounds(ink.length ? ink : placed.shapes);
  const shapes = spec.standby ? placed.shapes.map((shape) => shape.t || shape.role && shape.role !== "primary" ? shape : { ...shape, role: "secondary" }) : placed.shapes;
  // A wet pit pump and an air filter are open to what is round them, and need no line there.
  const free = (placed.interfaces ?? []).filter(({ kind }) => kind?.endsWith("environment")).map(({ point }) => point.join());
  // A valve knows which way its pipes leave. Its box does not, once an actuator or a spring makes it wider.
  const piped = (port) => isValve({ group, spec }) ? Object.values(FACE).find((face) => placed.processPorts?.some(({ point, normal }) => point.join() === port.at.join() && normal.join() === face.join())) : undefined;
  // The float cable ends at a corner. Its signal continues along the cable.
  const normal = (port) => spec.id === "fe-float" && port.name === "instrument"
    ? [FACE.top, FACE.right, FACE.bottom, FACE.left][turn] : piped(port) ?? facing(port.at, box);
  // Words beside a symbol, such as NC or a pipe class, take room too.
  const words = shapes.filter(({ t }) => t).map((shape) => shapeBounds([shape])).filter((area) => !(area[0] >= box[0] && area[1] >= box[1] && area[2] <= box[2] && area[3] <= box[3]));
  return { shapes, box, words, ports: placed.connections.map((port) => ({ ...port, normal: normal(port), free: free.includes(port.at.join()) })) };
}
const findPort = (ports, word) => ports.find(({ name }) => name === word) ?? ports.find(({ also }) => also.includes(word));
const named = (ports) => ports.map(({ name }) => name).join(", ");

/** Instrument air and oil go through valves and fittings on their way to an actuator. Other signals only end at them. */
const isValve = (item) => item?.group === "symbols" && ["Valves", "Actuators"].includes(byId[item.spec.id].cat);
const lets = (item) => isValve(item) || item?.group === "symbols" && byId[item.spec.id].cat === "Lines";

/** What a port carries. A unit, a joint and a sheet link take anything. */
function carries(item, { name }) {
  if (item.group !== "symbols" || item.spec.id.startsWith("junction") || item.spec.id === "crossover") return "any";
  if (isBubble(item) || ["instrument", "signal", "control"].includes(name)) return "signal";
  if (name.startsWith("shaft") || name === "mount") return "shaft";
  if (name.startsWith("power")) return "power";
  return name === "impulse" || name.startsWith("sample") ? "tubing" : "process";
}

// ---- Reading a scene

function compile(scene) {
  const errors = [], warnings = [], fail = (path, message) => { errors.push({ path, message }); }, warn = (path, message) => { warnings.push({ path, message }); };
  const done = (more = {}) => ({ errors, warnings, ...more });
  if (!isObject(scene)) { fail("", "A scene is an object"); return done(); }
  const keys = (path, value, known) => { for (const key of Object.keys(value)) if (!known.includes(key)) fail(path ? `${path}.${key}` : key, `"${key}" is not known here.${hint(key, known)} Known: ${known.join(", ")}`); };
  const check = (path, value, test, wanted) => { if (value !== undefined && !test(value)) fail(path, `Expected ${wanted}`); };
  keys("", scene, KEYS.scene);
  if (!isText(scene.title)) fail("title", "A drawing needs a title");
  check("desc", scene.desc, isText, "some text");
  check("size", scene.size, (value) => isPoint(value) && value.every((one) => one >= 100 && one <= 4000), "[width, height], each from 100 to 4000");
  check("sheet", scene.sheet, isText, 'the number of this drawing, such as "P-102"');
  if (scene.tank !== undefined) return readTank(scene, { fail, keys, check, errors, done });

  const items = new Map();
  for (const group of ["symbols", "units", "joints", "links"]) {
    check(group, scene[group], isObject, "an object of names");
    if (!isObject(scene[group])) continue;
    for (const [name, spec] of Object.entries(scene[group])) {
      const path = `${group}.${name}`;
      if (!/^[A-Za-z][\w-]*$/.test(name)) fail(path, "A name starts with a letter and has only letters, digits, - and _");
      if (items.has(name)) fail(path, `"${name}" is already the name of something in ${items.get(name).group}`);
      if (!isObject(spec)) { fail(path, "Expected an object"); continue; }
      keys(path, spec, KEYS[group]);
      const item = { name, group, spec, path, good: true };
      items.set(name, item);
      const count = errors.length;
      check(`${path}.at`, spec.at, isPoint, "[x, y]");
      check(`${path}.next`, spec.next, isText, 'the name of an item or port, such as "P1.discharge"');
      check(`${path}.side`, spec.side, (value) => Object.hasOwn(NORMAL, value), Object.keys(NORMAL).join(", "));
      check(`${path}.gap`, spec.gap, (value) => Number.isFinite(value) && value >= 0 || isPoint(value) && isText(spec.next), "a distance of 0 or more, or [right, down] from what it is next to");
      check(`${path}.label`, spec.label, (value) => isText(value) || Array.isArray(value) && value.length > 0 && value.length <= 3 && value.every(isText), "text, or up to three lines of it");
      if (spec.at && spec.next) fail(path, "Give at or next, not both");
      if (group === "symbols") {
        if (!isText(spec.id)) { fail(`${path}.id`, "Say which symbol it is, with id. See drawings/symbols/catalogue.json"); item.good = false; continue; }
        if (!Object.hasOwn(byId, spec.id)) { fail(`${path}.id`, `Unknown symbol "${spec.id}".${hint(spec.id, SYMBOLS.map(({ id }) => id))} See drawings/symbols/catalogue.json`); item.good = false; continue; }
        const symbol = byId[spec.id];
        check(`${path}.turn`, spec.turn, (value) => [0, 90, 180, 270].includes(value), "0, 90, 180 or 270, clockwise");
        check(`${path}.scale`, spec.scale, (value) => Number.isFinite(value) && value >= 0.5 && value <= 4, "a number from 0.5 to 4");
        check(`${path}.labelAt`, spec.labelAt, (value) => Object.hasOwn(NORMAL, value), Object.keys(NORMAL).join(", "));
        check(`${path}.options`, spec.options, isObject, "an object of placeSymbol options");
        check(`${path}.tag`, spec.tag, isText, 'text, such as "FIT-1"');
        check(`${path}.closed`, spec.closed, (value) => typeof value === "boolean", "true or false");
        if (spec.closed !== undefined && !symbol.states) fail(`${path}.closed`, `${spec.id} has no open and closed states`);
        if (isBubble(item) && spec.tag && !/^[A-Z]+-\w[\w-]*$/.test(spec.tag)) fail(`${path}.tag`, `An instrument's tag is letters, a dash and a number, such as "LIT-2"`);
        item.turn = (spec.turn ?? 0) / 90;
        if (symbol.src.some(({ std }) => std === "Proposed")) warn(`${path}.id`, `${spec.id} is a proposed symbol. Agree on it with the firm before use`);
      }
      if (group === "links") {
        for (const key of ["from", "to"]) check(`${path}.${key}`, spec[key], isText, 'the number of the other drawing, such as "P-103"');
        if ((spec.from === undefined) === (spec.to === undefined)) fail(path, 'Say which drawing the line comes from, with from, or goes to, with to. Give one of them');
        if (!isText(spec.line)) fail(`${path}.line`, 'Give the line its number, such as "150-RAS-104". The other drawing shows the same one');
        if (scene.sheet === undefined) { if (!errors.some((error) => error.path === "sheet")) fail("sheet", 'A drawing with links needs its own number, such as "P-102"'); }
        else if ([spec.from, spec.to].includes(scene.sheet)) fail(path, `This link leads to ${scene.sheet}, which is this drawing. Use a line instead`);
        check(`${path}.turn`, spec.turn, (value) => [0, 90, 180, 270].includes(value), "0, 90, 180 or 270, clockwise");
        check(`${path}.labelAt`, spec.labelAt, (value) => Object.hasOwn(NORMAL, value), Object.keys(NORMAL).join(", "));
        item.turn = (spec.turn ?? 0) / 90;
      }
      if (group === "units") {
        check(`${path}.shape`, spec.shape, (value) => ["box", "circle"].includes(value), "box or circle");
        for (const key of ["width", "height"]) check(`${path}.${key}`, spec[key], (value) => Number.isFinite(value) && value >= 8 && value <= 2000, "a size from 8 to 2000");
        check(`${path}.ports`, spec.ports, (value) => isObject(value) && Object.values(value).every((where) => { const [side, part = 0.5] = [where].flat(); return Object.hasOwn(FACE, side) && part >= 0 && part <= 1; }), 'names with a side and how far along it, such as { "air": ["top", 0.25] }');
      }
      if (errors.length > count) item.good = false;
      else try { item.bare = drawItem(item); } catch (error) { fail(path, error.message); item.good = false; }
    }
  }
  if (!items.size && !errors.length) fail("symbols", "A scene needs at least one symbol or unit");

  // Places. An item that is next to another waits for it.
  const lookUp = (ref, path) => {
    const [name, ...rest] = ref.split("."), port = rest.join("."), item = items.get(name);
    if (!item) { fail(path, `There is nothing called "${name}".${hint(name, [...items.keys()])}`); return undefined; }
    return { item, port };
  };
  const refuse = (path, item, word) => fail(path, item.bare.ports.length && item.group !== "joints" ? `${item.name} has no port "${word}".${hint(word, item.bare.ports.flatMap(({ name, also }) => [name, ...also]))} It has: ${named(item.bare.ports)}` : `${item.name} has no named ports`);
  const waiting = new Set();
  const settle = (item) => {
    if (item.at || !item.good) return item.at;
    if (waiting.has(item)) { fail(`${item.path}.next`, waiting.size > 1 ? `${[...waiting].map(({ name }) => name).join(", ")} wait for each other, so none has a place. Give one of them at, or take away its next` : `${item.name} is next to itself`); item.good = false; return undefined; }
    waiting.add(item);
    try { item.at = find(item); } finally { waiting.delete(item); }
    if (item.at) item.drawn = drawItem(item, item.at);
    return item.at;
  };
  const first = [...items.values()].find(({ spec }) => !spec.next);
  const find = (item) => {
    const { spec, path } = item, { gap = GAP } = spec;
    const own = (word) => { const port = findPort(item.bare.ports, word); if (!port) refuse(`${path}.port`, item, word); return port; };
    if (!spec.next) {
      if (!spec.at && item !== first) { fail(path, `Say where ${item.name} goes, with next or at`); return undefined; }
      const port = spec.port && own(spec.port);
      return spec.port && !port ? undefined : add(spec.at ?? [0, 0], port?.at ?? [0, 0], -1);
    }
    const there = lookUp(spec.next, `${path}.next`);
    if (!there || !settle(there.item)) return undefined;
    const { box } = there.item.drawn;
    const pair = isPoint(gap);
    if (!there.port && there.item.group !== "joints") {
      if (pair) return add(there.item.at, gap);
      // Beside the whole of it, with their middles in line.
      const way = NORMAL[spec.side ?? "right"], mine = item.bare.box, k = way[0] ? 0 : 1, at = [0, 1].map((i) => i === k ? 0 : item.group === "symbols" && there.item.group === "symbols" ? there.item.at[i] : (box[i] + box[i + 2]) / 2 - (mine[i] + mine[i + 2]) / 2);
      at[k] = way[k] > 0 ? box[k + 2] + gap - mine[k] : box[k] - gap - mine[k + 2];
      return at;
    }
    const base = there.item.group === "joints" && !there.port ? there.item.drawn.ports[0] : findPort(there.item.drawn.ports, there.port);
    if (!base) { refuse(`${path}.next`, there.item, there.port); return undefined; }
    const way = spec.side ? NORMAL[spec.side] : base.normal ?? NORMAL.right;
    const back = (port) => port.normal?.[0] === -way[0] && port.normal?.[1] === -way[1];
    const wanted = () => {
      if (item.group === "joints") return item.bare.ports[0];
      if (item.group === "units" || isBubble(item)) return item.bare.ports.find((port) => back(port) && FACE[port.name]) ?? item.bare.ports.find(back);
      const signal = isBubble(there.item) || carries(there.item, base) === "signal", words = signal ? ["instrument", "signal", "control"] : INLETS.has(base.name) || !base.name && way[0] < 0 ? ["out"] : ["in"];
      return words.map((word) => findPort(item.bare.ports, word)).find(Boolean) ?? (item.bare.ports.length === 1 ? item.bare.ports[0] : undefined);
    };
    let port = spec.port ? own(spec.port) : wanted();
    if (!port) { if (!spec.port) fail(path, item.bare.ports.length ? `Say which port of ${item.name} goes there, with port. It has: ${named(item.bare.ports)}` : `${item.name} has no ports. Put it beside "${there.item.name}" instead`); return undefined; }
    if (spec.turn === undefined && (item.group === "links" || item.group === "symbols" && TURNS.has(byId[spec.id].cat)) && !back(port)) {
      // A valve on an upright pipe turns with it.
      for (const turn of [1, 2, 3]) { const turned = drawItem({ ...item, turn }), same = findPort(turned.ports, port.name); if (same && back(same)) { Object.assign(item, { turn, bare: turned }); port = same; break; } }
    }
    return add(pair ? add(base.at, gap) : add(base.at, way, gap), port.at, -1);
  };
  for (const item of items.values()) settle(item);
  const placed = [...items.values()].filter(({ drawn }) => drawn);

  // Lines
  const lines = [], used = new Map(), joined = new Set(), boxes = placed.filter(({ group }) => group !== "joints").map((item) => ({ item, box: item.drawn.box }));
  check("lines", scene.lines, Array.isArray, "a list");
  for (const [index, spec] of (Array.isArray(scene.lines) ? scene.lines : []).entries()) {
    const path = `lines[${index}]`;
    if (!isObject(spec)) { fail(path, "Expected an object"); continue; }
    keys(path, spec, KEYS.lines);
    check(`${path}.label`, spec.label, isText, "text");
    check(`${path}.type`, spec.type, (value) => Object.hasOwn(TYPES, value), Object.keys(TYPES).join(", "));
    if (!Array.isArray(spec.path) || spec.path.length < 2) { fail(`${path}.path`, 'A line needs a path of two or more, such as ["P1.discharge", "V1", "T1.left"]'); continue; }
    const stops = spec.path.map((stop, i) => {
      const here = `${path}.path[${i}]`;
      if (isPoint(stop)) return { point: stop, here };
      if (!isText(stop)) { fail(here, 'Expected a name such as "P1.discharge", or a point [x, y] to pass'); return undefined; }
      const found = lookUp(stop, here);
      return found && { ...found, here };
    });
    if (stops.some((stop) => !stop) || stops.some(({ item }) => item && !item.drawn)) continue;
    if (stops[0].point || stops.at(-1).point) { fail(`${path}.path`, "A line starts and ends at an item. Add a joint for a loose end"); continue; }
    const signal = SIGNALS.has(spec.type) || !spec.type && stops.some(({ item }) => isBubble(item));
    const ends = (stop, i) => {
      if (stop.point) return [{ at: stop.point }, { at: stop.point }];
      const { item, port, here } = stop, { ports } = item.drawn;
      if (item.group === "joints") { if (port) refuse(here, item, port); return port ? undefined : [ports[0], ports[0]].map((one) => ({ ...one, item, here })); }
      const at = (word) => { const one = findPort(ports, word); if (!one) refuse(here, item, word); return one && { ...one, item, here }; };
      if (port) {
        if (i > 0 && i < stops.length - 1) { fail(here, `A line that goes on passes through the whole of ${item.name}. Write "${item.name}", or end the line here`); return undefined; }
        const one = at(port);
        return one && [one, one];
      }
      if (isBubble(item) || signal && item.group === "units") {
        // A bubble is joined on the side that looks at the other end.
        const toward = (k) => { const other = stops[k]; if (!other) return undefined; const to = other.point || other.port && findPort(other.item.drawn.ports, other.port)?.at || other.item.at, [dx, dy] = add(to, item.at, -1); return { ...findPort(ports, Math.abs(dx) >= Math.abs(dy) ? dx < 0 ? "left" : "right" : dy < 0 ? "top" : "bottom"), item, here }; };
        return [toward(i - 1), toward(i + 1)];
      }
      const fluid = FLUIDS.has(spec.type) && lets(item) && (!isValve(item) || i < stops.length - 1 || !findPort(ports, "signal"));
      if (signal && item.group !== "links" && !fluid) { const one = ["instrument", "signal", "control"].map((word) => findPort(ports, word)).find(Boolean); if (!one) fail(here, `${item.name} has no signal port. It has: ${named(ports)}`); return one && [{ ...one, item, here }, { ...one, item, here }]; }
      const pair = [i > 0 ? at("in") : {}, i < stops.length - 1 ? at("out") : {}];
      return pair.every(Boolean) ? pair : undefined;
    };
    const joins = stops.map(ends);
    if (joins.some((join) => !join)) continue;
    for (let i = 1; i < joins.length; i++) {
      const from = joins[i - 1][1], to = joins[i][0], both = [from, to].filter(({ item }) => item), kinds = both.map((port) => carries(port.item, port));
      const type = spec.type ?? (kinds.includes("shaft") ? "shaft" : kinds.includes("power") ? "electric" : kinds.includes("tubing") && kinds.includes("signal") ? "process" : signal || kinds.includes("signal") ? "electric" : "flow");
      const takes = { shaft: ["shaft"], electric: ["signal", "power"], data: ["signal"], pneumatic: ["signal"], hydraulic: ["signal"] }[type] ?? (kinds.includes("tubing") ? ["process", "tubing", "signal"] : ["process"]);
      both.forEach((port, k) => {
        if (kinds[k] !== "any" && !takes.includes(kinds[k]) && !(FLUIDS.has(type) && kinds[k] === "process" && lets(port.item))) fail(port.here, `${port.item.name}.${port.name} carries ${{ signal: "a signal", shaft: "a shaft", power: "power", tubing: "a sample or pressure line", process: "the process" }[kinds[k]]}, so ${type === "electric" ? "an" : "a"} ${type} line does not join it`);
        const wrong = k === 0 && from.item && port.at === from.at ? "suction" : "discharge";
        if (["flow", "process"].includes(type) && port.name === wrong && (k === 0) === (port.at === from.at)) fail(port.here, `This line runs ${wrong === "suction" ? "out of the suction" : "into the discharge"} of ${port.item.name}. Turn the path round`);
        if (port.item.group === "links" && port.name === (port === from ? "in" : "out")) fail(port.here, `${port.item.name} ${port === from ? "takes this line to another drawing, so it cannot start" : "brings a line from another drawing, so none can end"} there. Turn the path round`);
        joined.add(`${port.item.name}.${port.name}`);
        if (port.item.group === "joints" || isBubble(port.item) || port.item.group === "units") return;
        const key = `${port.item.name}.${port.name}`;
        if (used.has(key)) fail(port.here, `${key} is already joined at ${used.get(key)}. Add a joint and branch there`);
        used.set(key, port.here);
      });
      const others = boxes.filter(({ item }) => item !== from.item && item !== to.item), own = [from, to].map(({ item }) => item && item.group !== "joints" ? item.drawn.box : undefined);
      const points = route({ ...from, box: own[0] }, { ...to, box: own[1] }, { boxes: [...others.map(({ box }) => grow(box, 3)), ...own.filter(Boolean)], lines: lines.map((line) => line.points) });
      if (points.length < 2) { fail(to.here, "The two ends are at the same place. Add a gap between them"); continue; }
      const segments = segmentsOf(points), over = others.find(({ box }) => segments.some((segment) => hitsBox(segment, box)));
      if (over) warn(path, `The line runs over ${over.item.name}. Leave more room round it`);
      const on = lines.find((line) => segmentsOf(line.points).some((one) => segments.some((segment) => meeting(one, segment) === "along")));
      if (on) warn(path, `The line lies on top of ${on.path}. Leave more room between them, or join them with a joint`);
      lines.push({ path, type, points, standby: spec.standby, label: spec.label });
    }
  }
  // What is set next to a port of a unit may reach into it, as a probe does.
  const set = (unit, item) => unit.group === "units" && item.spec.next?.startsWith(`${unit.name}.`);
  for (const [i, a] of placed.entries()) for (const b of placed.slice(i + 1)) if (meet(grow(a.drawn.box, -0.5), grow(b.drawn.box, -0.5)) && !set(a, b) && !set(b, a)) warn(b.path, `${b.name} is on top of ${a.name}. Give it a larger gap`);
  if (!errors.length) for (const item of placed) if (item.group === "symbols" || item.group === "links") for (const port of item.drawn.ports) if ((item.group === "links" || carries(item, port) === "process") && !port.free && !joined.has(`${item.name}.${port.name}`)) warn(item.path, `Nothing joins ${item.name}.${port.name}`);

  // Words go last, where there is room for them.
  const segments = lines.flatMap(({ points }) => segmentsOf(points)), taken = placed.flatMap(({ drawn }) => [drawn.box, ...drawn.words ?? []]), texts = [];
  const long = ([a, b]) => Math.hypot(a[0] - b[0], a[1] - b[1]), around = (box, side) => (side ? [side] : ["below", "above", "right", "left"]).map((one) => [box, one]);
  /** Sets words in the first of some places, each a box and a side of it, that has the least in the way. */
  const put = (path, words, options) => {
    const all = [words].flat(), wide = Math.max(...all.map((text) => text.length)) * 5.6, high = all.length * 13;
    const spots = (box, mx, my) => ({ below: [mx, box[3] + 14, "middle"], above: [mx, box[1] - 6 - high + 13, "middle"], right: [box[2] + 7, my + 3.6 - (high - 13) / 2, "start"], left: [box[0] - 7, my + 3.6 - (high - 13) / 2, "end"] });
    const tried = options.map(([box, side]) => {
      const [x, y, align] = spots(box, (box[0] + box[2]) / 2, (box[1] + box[3]) / 2)[side], left = align === "middle" ? x - wide / 2 : align === "start" ? x : x - wide, area = [left, y - 9, left + wide, y - 9 + high];
      return { x, y, align, area, clash: taken.filter((other) => meet(grow(area, -0.5), other)).length + segments.filter((segment) => hitsBox(segment, grow(area, 1))).length };
    }), best = tried.reduce((a, b) => b.clash < a.clash ? b : a);
    if (best.clash) warn(path, `There is little room for "${all[0]}". Leave a larger gap, or choose labelAt`);
    taken.push(best.area);
    texts.push({ area: best.area, shapes: all.map((text, i) => ({ t: [best.x, best.y + i * 13, text], align: best.align, value: i > 0 })) });
  };
  for (const { spec, path, group, drawn } of placed) {
    const words = group === "links" ? [spec.label ?? []].flat() : group === "symbols" ? [spec.label ?? [], isBubble({ spec }) ? [] : spec.tag ?? []].flat() : [];
    if (words.length) put(path, words, around(drawn.box, spec.labelAt));
  }
  for (const path of new Set(lines.filter(({ label }) => label).map((line) => line.path))) {
    const run = lines.filter((line) => line.path === path), legs = run.flatMap(({ points }) => segmentsOf(points)).sort((a, b) => long(b) - long(a));
    put(path, run[0].label, legs.flatMap(([a, b]) => { const [x, y] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; return (a[1] === b[1] ? ["above", "below"] : ["right", "left"]).map((side) => [[x, y, x, y], side]); }));
  }
  check("notes", scene.notes, Array.isArray, "a list");
  for (const [i, note] of (Array.isArray(scene.notes) ? scene.notes : []).entries()) {
    const path = `notes[${i}]`;
    if (!isObject(note) || !isText(note.text)) { fail(path, "A note needs text"); continue; }
    keys(path, note, KEYS.notes);
    check(`${path}.side`, note.side, (value) => Object.hasOwn(NORMAL, value), Object.keys(NORMAL).join(", "));
    check(`${path}.at`, note.at, isPoint, "[x, y]");
    if (note.next !== undefined) { const there = lookUp(String(note.next), `${path}.next`); if (there?.item.drawn) put(path, note.text, around(grow(there.item.drawn.box, note.gap ?? 0), note.side)); }
    else if (isPoint(note.at)) { const wide = note.text.length * 5.6, [x, y] = note.at; texts.push({ area: [x - wide / 2, y - 9, x + wide / 2, y + 4], shapes: [{ t: [x, y, note.text], value: true }] }); }
    else texts.push({ foot: note.text });
  }
  if (errors.length) return done();

  // The whole is set in the middle of its sheet, with notes that have no place of their own at the foot.
  const foot = texts.filter((text) => text.foot), size = scene.size ?? SHEET, all = [...placed.flatMap(({ drawn }) => [drawn.box, ...drawn.words ?? []]), ...lines.flatMap(({ points }) => points.map(([x, y]) => [x, y, x, y])), ...texts.filter((text) => text.area).map(({ area }) => area)];
  const bounds = [0, 1, 2, 3].map((k) => Math[k < 2 ? "min" : "max"](...all.map((box) => box[k]))), room = [size[0] - 2 * EDGE, size[1] - 2 * EDGE - foot.length * 14], needs = [bounds[2] - bounds[0], bounds[3] - bounds[1]];
  if (needs.some((need, k) => need > room[k])) {
    fail("size", `The drawing is ${needs.map(Math.ceil).join(" × ")} and the sheet has room for ${room.join(" × ")}. Use smaller gaps, or set size to [${needs.map((need, k) => Math.max(size[k], Math.ceil((need + size[k] - room[k]) / 20) * 20)).join(", ")}]`);
    return done();
  }
  const by = [0, 1].map((k) => Math.round(EDGE + (room[k] - needs[k]) / 2 - bounds[k])), shift = (point) => add(point, by);
  const shapes = [], reach = ([a, b]) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]), longest = (all) => all.reduce((best, one) => reach(one) > reach(best) ? one : best);
  for (const { type, points, standby } of lines) {
    const moved = points.map(shift), drawn = type === "shaft" ? [{ d: `M${moved.map((one) => one.join(" ")).join(" L")}` }] : routeLine(TYPES[type === "flow" ? "process" : type], moved).shapes;
    shapes.push(...standby ? drawn.map((shape) => ({ ...shape, role: "secondary", ...(["flow", "process"].includes(type) && { dash: "3 2" }) })) : drawn);
  }
  // One arrow head is enough for a run, in the middle of its longest leg. It is the one that the library's flow line has.
  for (const path of new Set(lines.filter(({ type }) => type === "flow").map((line) => line.path))) {
    const run = lines.filter((line) => line.path === path && line.type === "flow"), leg = longest(run.flatMap(({ points }) => segmentsOf(points)));
    if (reach(leg) < 16) continue;
    const [from, to] = leg.map(shift), way = [0, 1].map((k) => Math.sign(to[k] - from[k])), tip = [0, 1].map((k) => (from[k] + to[k]) / 2 + way[k] * 3);
    shapes.push(...routeLine("line-flow", [add(tip, way, -32), add(tip, way, 10)]).shapes.slice(1).map((shape) => run[0].standby ? { ...shape, role: "secondary" } : shape));
  }
  const places = {};
  for (const item of placed) { const at = shift(item.at); shapes.push(...drawItem(item, at).shapes); places[item.name] = at; }
  for (const text of texts) if (text.area) shapes.push(...text.shapes.map((shape) => ({ ...shape, t: [...shift(shape.t), shape.t[2]] })));
  foot.forEach(({ foot: text }, i) => shapes.push({ t: [size[0] / 2, size[1] - EDGE - (foot.length - 1 - i) * 14, text], value: true }));
  return done({ shapes, size, places, desc: scene.desc ?? describe(placed, scene.lines ?? []) });
}

/** Says what is in a drawing, for readers who do not see it. */
function describe(placed, lines) {
  const called = ({ name, spec, group }) => { if (group === "links") return `line ${spec.line} ${spec.to ? `to ${spec.to}` : `from ${spec.from}`}`; const own = [spec.tag ?? spec.label ?? name].flat()[0]; return group === "symbols" ? `${byId[spec.id].name} ${own}` : own; }, byName = new Map(placed.map((item) => [item.name, item]));
  const runs = lines.map(({ path }) => path.filter((stop) => typeof stop === "string").map((stop) => byName.get(stop.split(".")[0])).filter(({ group }) => group !== "joints").map(called)).filter((run) => run.length > 1).map((run) => run.join(" to "));
  return `${placed.filter(({ group }) => group !== "joints").map(called).join(", ")}.${runs.length ? ` Joined: ${runs.join("; ")}.` : ""}`;
}

function readTank(scene, { fail, keys, check, errors, done }) {
  const { tank } = scene, kinds = Object.keys(CONSTRUCTION_DEFAULTS), views = ["section", "plan", "across"];
  for (const key of ["symbols", "units", "joints", "links", "lines", "notes", "size"]) if (scene[key] !== undefined) fail(key, "A tank is a drawing of its own. Leave this out");
  if (!isObject(tank)) { fail("tank", "Expected an object"); return done(); }
  keys("tank", tank, KEYS.tank);
  if (!kinds.includes(tank.kind)) fail("tank.kind", `Unknown tank "${tank.kind}".${hint(tank.kind, kinds)} Known: ${kinds.join(", ")}`);
  for (const key of ["lengthM", "widthM", "depthM"]) check(`tank.${key}`, tank[key], (value) => Number.isFinite(value) && value > 0, "metres, more than 0");
  check("tank.view", tank.view, (value) => views.includes(value), views.join(", "));
  check("tank.cuts", tank.cuts, (value) => isObject(value) && Object.values(value).every(Number.isFinite), 'metres from the wall, such as { "A-A": 2 }');
  for (const key of ["equipment", "notes"]) check(`tank.${key}`, tank[key], (value) => typeof value === "boolean", "true or false");
  if (errors.length) return done();
  try {
    const { kind, lengthM, widthM, depthM, cuts = {}, view = "section", equipment = true, notes = true } = tank;
    let model = createStructureModel(kind, { construction: true, ...(lengthM && { lengthM }), ...(widthM && { widthM }), ...(depthM && { depthM }) });
    for (const [id, at] of Object.entries(cuts)) model = moveCut(model, id, at);
    const draw = (options) => assetDrawings(model, { equipment, annotated: notes, ...options }).find(({ id }) => id.endsWith(`-${view}`));
    if (!draw({})) { fail("tank.view", `A ${kind} has no ${view} view`); return done(); }
    return done({ draw });
  } catch (error) { fail("tank", error.message); return done(); }
}

/** Checks a scene. Answers `{ ok, errors, warnings }`, each `{ path, message }`, where `path` says which part of the scene it is. */
export function validateScene(scene) {
  const { errors, warnings } = compile(scene);
  return { ok: !errors.length, errors, warnings };
}

/** Draws a scene. Options as in `svgDoc`: `profile` and `theme`. Answers `{ svg, warnings, places }`, or throws with every error found. */
export function renderScene(scene, { profile, theme, id } = {}) {
  const { errors, warnings, shapes, size, places = {}, desc, draw } = compile(scene);
  if (errors.length) throw Object.assign(new RangeError(`The scene has ${errors.length === 1 ? "an error" : `${errors.length} errors`}:\n${errors.map(({ path, message }) => `- ${path || "scene"}: ${message}`).join("\n")}`), { errors, warnings });
  if (draw) return { svg: draw({ profile, theme }).svg.replace(/(<title[^>]*>)[^<]*/, (_, tag) => tag + esc(scene.title)).replace(/(<desc[^>]*>)[^<]*/, (all, tag) => scene.desc ? tag + esc(scene.desc) : all), warnings, places };
  const slug = id ?? (scene.title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "scene");
  return { svg: svgDoc(slug, scene.title, desc, render(shapes, { profile }), { profile, theme, width: size[0], height: size[1] }), warnings, places };
}
