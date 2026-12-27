// The gallery: everything in the library, drawn in the browser by the library itself. No build and no dependencies.
import { CONSTRUCTION_DEFAULTS, EQUIPMENT, STRUCTURE_RECORDS, SYMBOLS, assetDrawings, assetSheet, createStructureModel, esc, moveCut, renderScene, symbolOptions, symbolSvg } from "../src/index.mjs";
import { machinePage } from "./machine.mjs";
import { $, REPO, ROOT, afterwards, asked, between, code, codeBlock, copy, figure, fit, fitted, framer, here, literal, main, page, partList, quietly, remember, say, slider, tools } from "./page.mjs";
import { referencesPage } from "./references-page.mjs";

const search = $("#search");
const metres = (value) => `${Number(value.toFixed(2))} m`;

// A bridge spans a round tank only up to 9 m across, so that is how one is first shown.
const isRound = (kind) => STRUCTURE_RECORDS[kind].shape === "circular";
const first = (kind) => isRound(kind) ? { lengthM: 9, widthM: 9 } : {};
const DRAWINGS = [
  { id: "inlet-works-pid", name: "Inlet works P&ID", file: "drawings/inlet-works-pid.svg", code: "examples/inlet-works-pid.mjs", about: "Screens, grit removal and their instruments, composed from the symbols." },
  { id: "sbr-basin-section", name: "SBR basin section", file: "drawings/sbr-basin-section.svg", code: "examples/drawings.py", about: "One basin with its levels, diffusers and decanter." },
  { id: "raw-sewage-pumping", name: "Raw sewage pumping", file: "examples/scenes/raw-sewage-pumping.json", about: "Wet-well level controls a duty and standby pair of dry-installed pumps." },
  { id: "aeration-control", name: "Aeration control", file: "examples/scenes/aeration-control.json", about: "Dissolved oxygen in the tank sets the speed of the duty blower." },
  { id: "chemical-dosing", name: "Coagulant dosing", file: "examples/scenes/chemical-dosing.json", about: "A dosing pump with its relief valve and dampener, joined to a raw water main." },
  { id: "sludge-pumping", name: "Sludge pumping, sheet P-301", file: "examples/scenes/sludge-pumping.json", about: "A line arrives from one sheet and leaves for the next. The pipe changes class on the way." },
  { id: "sludge-thickening", name: "Sludge thickening, sheet P-302", file: "examples/scenes/sludge-thickening.json", about: "The sheet that follows. A solenoid valve sends instrument air to a pinch valve that fails closed." },
  { id: "inlet-works", name: "Inlet works as a scene", file: "examples/scenes/inlet-works.json", about: "Two mechanical fine screens, a manual standby and two manually cleaned grit channels." },
];

// ---- What there is

const model = (kind) => createStructureModel(kind, { construction: true, ...first(kind) });
const thumbnail = (asset, options) => fitted(here(assetDrawings(asset, { annotated: false, ...options })[0].svg));
const items = [
  ...DRAWINGS.map(({ id, name, about }) => ({ group: "Drawings", id: `drawings/${id}`, name, words: `${about} P&ID example`, drawing: id })),
  ...Object.keys(CONSTRUCTION_DEFAULTS).map((kind) => ({ group: "Structures", id: `structures/${kind}`, name: STRUCTURE_RECORDS[kind].name, words: "tank section plan resize", draw: () => thumbnail(model(kind), { equipment: true }) })),
  ...Object.keys(EQUIPMENT).map((id) => ({ group: "Machines", id: `machines/${id}`, name: assetSheet(id).name, words: `equipment cutaway ${assetSheet(id).parts.map((part) => part.name).join(" ")}`, draw: () => thumbnail(id) })),
  ...SYMBOLS.map(({ id, name, cat }) => ({ group: "Symbols", sub: cat, id: `symbols/${id}`, name, words: cat, draw: () => here(symbolSvg(id).svg) })),
];
const GROUPS = {
  Structures: "Tanks as they are built. Resize one and move its section line.", Machines: "Cut open, with their parts numbered. Change one and it is drawn again.", Symbols: "For P&IDs and flow diagrams. Each is a small SVG.",
  Drawings: "Composed from the library.",
};
const drawn = new Map();
const picture = (item) => { if (!drawn.has(item.id)) drawn.set(item.id, quietly(item.draw())); return drawn.get(item.id); };

// ---- The list

const plain = (text) => text.toLowerCase().normalize("NFKD").replace(/[^a-z0-9&]+/g, " ");
function matches(query) {
  const wanted = plain(query).split(" ").filter(Boolean);
  return items.filter(({ name, id, words, group, sub = "" }) => { const all = plain(`${name} ${id} ${words} ${group} ${sub}`); return wanted.every((word) => all.includes(word)); });
}
const card = (item) => `<li><a href="#/${item.id}"><span>${esc(item.name)}</span><div class="art" data-item="${item.id}"></div></a></li>`;

// A card is drawn when it comes near the screen, so the page opens at once.
const near = new IntersectionObserver((entries) => {
  for (const { isIntersecting, target } of entries) if (isIntersecting) {
    near.unobserve(target);
    const item = items.find(({ id }) => id === target.dataset.item);
    if (item.drawing) load(item.drawing).then(drawingOf).then((svg) => { if (target.isConnected) { target.innerHTML = quietly(fitted(here(svg))); fit(target); } }, () => {});
    else { target.innerHTML = picture(item); fit(target); }
  }
}, { rootMargin: "500px" });
const isScene = (id) => DRAWINGS.find((one) => one.id === id).file.endsWith(".json");
const files = new Map(), drawingOf = (text) => text.trimStart().startsWith("{") ? renderScene(JSON.parse(text)).svg : text;
/** The text of a finished drawing. One that did not arrive is asked for again the next time. */
function load(id) {
  if (!files.has(id)) files.set(id, fetch(new URL(DRAWINGS.find((one) => one.id === id).file, ROOT)).then((answer) => { if (!answer.ok) throw new Error(answer.statusText); return answer.text(); }).catch((error) => { files.delete(id); throw error; }));
  return files.get(id);
}

function list() {
  const query = search.value.trim(), found = query ? matches(query) : items;
  const intro = query ? `<h1 class="hidden">Search results</h1><p class="hidden" role="status"></p>` : `<div class="intro"><div><h1>Drawings for process engineers</h1><p>Symbols, machines and tanks for water and wastewater plants. Pick one, change it, and take the SVG or the code.</p>
    <div class="jump">${Object.keys(GROUPS).map((name) => `<a href="#/" data-jump="${name}">${name}</a>`).join("")}<a href="#/references">References</a></div></div><div class="art" id="lead"></div></div>`;
  const groups = Object.keys(GROUPS).map((group) => {
    const all = found.filter((item) => item.group === group);
    if (!all.length) return "";
    const subs = group === "Symbols" ? [...new Set(all.map(({ sub }) => sub))] : [undefined];
    return `<section class="group" id="${group}"><header><h2>${group}</h2><p class="quiet">${all.length}</p>${query ? "" : `<p class="quiet what">${GROUPS[group]}</p>`}</header>${subs.map((sub) =>
      `${sub ? `<h3 class="sub">${esc(sub)}</h3>` : ""}<ul class="cards${group === "Symbols" ? " small" : ""}">${all.filter((item) => item.sub === sub).map(card).join("")}</ul>`).join("")}</section>`;
  }).join("");
  main.innerHTML = intro + (groups || `<p class="none">Nothing here is called “${esc(query)}”. Try a shorter word, such as “pump” or “level”.</p>`);
  // A screen reader hears the number when it changes after the page is in place.
  if (query) setTimeout(() => { const count = $("h1 + [role=status]", main); if (count) count.textContent = `${found.length} found`; }, 300);
  document.title = "processvg: drawings for process engineers";
  if (!query) { $("#lead").innerHTML = quietly(thumbnail(model("secondary-clarifier"), { equipment: true })); fit($("#lead")); }
  for (const art of main.querySelectorAll("[data-item]")) near.observe(art);
  for (const link of main.querySelectorAll("[data-jump]")) link.onclick = (event) => { event.preventDefault(); const to = document.getElementById(link.dataset.jump); to.scrollIntoView(); $("a", $("ul", to)).focus({ preventScroll: true }); };
}

// ---- One symbol

function symbolPage(id) {
  const symbol = SYMBOLS.find((one) => one.id === id), proposed = symbol.src.some(({ std }) => std === "Proposed");
  let closed = symbol.states ? false : undefined;
  const [open, shut] = symbol.stateLabels ?? ["Open", "Closed"];
  page(symbol.name, proposed ? "Proposed: agree on it with your firm before you use it." : `A symbol for P&IDs. ${symbol.cat}.`, figure("symbol", "Symbol", "symbol"), `${symbol.states ? `<section><h2>Normal state</h2><div class="row" role="group" aria-label="Normal state"><button type="button" data-state="">${open}</button><button type="button" data-state="1">${shut}</button></div></section>` : ""}
    <section><h2>About</h2>${symbolSvg(id).ports.length ? `<label class="check"><input type="checkbox" id="ports">Show where lines join</label>` : ""}<dl class="facts"><dt>ID</dt><dd>${id}</dd><dt>Source</dt><dd>${symbol.src.map(({ std, ref }) => esc([std, ref].filter(Boolean).join(" "))).join("<br>")}</dd><dt>File</dt><dd><a id="file"></a></dd></dl></section>${codeBlock}`);
  const update = () => {
    const { svg, ports, width, height } = symbolSvg(id, { closed }), file = `drawings/symbols/svg/${id}${closed ? "-closed" : ""}.svg`, art = $(".art", main);
    art.innerHTML = here(svg);
    if ($("#ports")?.checked) {
      // Names are set outside the symbol, on the side their port is on, and in the page's own size whatever the symbol's.
      const drawn = $("svg", art), px = 1 / drawn.getScreenCTM().a;
      drawn.insertAdjacentHTML("beforeend", ports.map(({ name, at: [x, y] }) => {
        const dx = x - width / 2, dy = y - height / 2, flat = Math.abs(dx) / width >= Math.abs(dy) / height, away = 12 * px;
        const [tx, ty, anchor] = flat ? [x + Math.sign(dx) * away, y + 4 * px, dx < 0 ? "end" : "start"] : [x, y + (dy < 0 ? -away : away + 10 * px), "middle"];
        return `<circle class="port" cx="${x}" cy="${y}" r="${4 * px}" /><text class="portname" x="${tx}" y="${ty}" text-anchor="${anchor}" font-size="${14 * px}">${esc(name)}</text>`;
      }).join(""));
    }
    for (const button of main.querySelectorAll("[data-state]")) button.setAttribute("aria-pressed", Boolean(button.dataset.state) === Boolean(closed));
    Object.assign($("#file"), { href: REPO + file, textContent: `${id}${closed ? "-closed" : ""}.svg` });
    const options = { ...symbolOptions(id), ...(closed !== undefined && { closed }) };
    delete options.renderScale;
    code(`import { placeSymbol, symbolSvg } from "processvg";

// By itself, as an SVG file
const { svg } = symbolSvg("${id}"${closed ? ", { closed: true }" : ""});

// In a drawing${ports.length ? ", with the points where lines join" : ""}
const placed = placeSymbol("${id}", { x: 100, y: 100 }${Object.keys(options).length ? `, ${literal(options)}` : ""});
const { shapes } = placed;${ports.map(({ name }) => `\nplaced.port("${name}");`).join("")}`);
    tools("symbol", `${id}${closed ? "-closed" : ""}`, (options) => symbolSvg(id, { closed, ...options }).svg);
  };
  for (const button of main.querySelectorAll("[data-state]")) button.onclick = () => { closed = Boolean(button.dataset.state); update(); };
  if ($("#ports")) $("#ports").onchange = update;
  update();
}

// ---- One structure, which can be resized and cut anywhere

function structurePage(kind) {
  const round = isRound(kind), start = model(kind), size = { lengthM: start.geometry.lengthM, widthM: start.geometry.widthM, depthM: start.geometry.depthM }, original = { ...size };
  const cuts = {}, shown = { equipment: true, annotated: true };
  const DIMENSIONS = round ? [["lengthM", "Diameter"], ["depthM", "Depth"]] : [["lengthM", "Length"], ["widthM", "Width"], ["depthM", "Depth"]];
  const CUTS = round ? ["A-A"] : ["A-A", "B-B"], label = (id) => id.replace("-", "–");
  const VIEWS = ["plan", "section", ...round ? [] : ["across"]];
  // Each size is changed at the edge of the drawing that it runs along, and each section line by the letters at its ends.
  main.innerHTML = `<div class="bench${round ? " round" : ""}"><header><a href="#/">All drawings</a><h1>${esc(start.name)}</h1><p class="quiet">Drag ${CUTS.map((id) => id[0]).join(" or ")} to move ${round ? "the" : "a"} section line.</p>
      <div class="row"><label class="check"><input type="checkbox" data-show="equipment" checked>Equipment</label><label class="check"><input type="checkbox" data-show="annotated" checked>Numbers and sizes</label><button type="button" id="link">Copy link</button><button type="button" id="reset">Start again</button></div></header>
    ${VIEWS.map((view) => figure(view, "", view)).join("")}
    <div class="sizes" role="group" aria-label="Size">${DIMENSIONS.map(([key, text]) => slider({ key, text, min: Math.ceil(original[key] * 1.2) / 2, max: Math.ceil(original[key] * 1.8), step: 0.1, upright: key !== "lengthM" })).join("")}<p class="problem" role="status"></p></div></div>
    <div class="below"><section><h2>Parts</h2><div id="parts"></div></section>${codeBlock}<section><h2>Notes</h2><p class="quiet">Illustrative, and not for construction. Sizes are assumed where no source is given. Nothing here checks a design.</p></section></div>`;
  const plan = $('[data-figure="plan"]'), art = $(".art", plan);
  for (const view of VIEWS) $(".art", $(`[data-figure="${view}"]`)).innerHTML = '<div class="ink"></div>';
  // The letters stay in the page while the drawing under them is made again, so a drag and the keyboard keep hold of them.
  const handles = CUTS.flatMap((id) => [0, 1].map((end) => {
    const button = Object.assign(document.createElement("button"), { type: "button", className: `cut ${id === "A-A" ? "north" : "east"}`, textContent: id[0] });
    button.dataset.cut = id;
    // One of the two is enough for the keyboard and for a screen reader.
    if (end) { button.tabIndex = -1; button.setAttribute("aria-hidden", "true"); } else {
      button.setAttribute("role", "slider");
      button.setAttribute("aria-label", `Section line ${label(id)}`);
      button.setAttribute("aria-orientation", id === "A-A" ? "vertical" : "horizontal");
    }
    art.append(button);
    return { id, end, button };
  }));
  let now = start, link, place, ends = {}, waiting = false;
  const HANDLE = 12;
  let crop = framer();
  const frame = (view) => crop(view, $("svg", $(`[data-figure="${view}"]`)), view === "plan" ? Object.values(ends).flat().flatMap(([x, y]) => [[x - HANDLE, y - HANDLE], [x + HANDLE, y + HANDLE]]) : []);
  /** Puts the letters at the ends of their lines. */
  function settle() {
    const svg = $("svg", art);
    if (!svg) return;
    const box = art.getBoundingClientRect(), matrix = svg.getScreenCTM();
    for (const { id, end, button } of handles) {
      const at = new DOMPoint(...ends[id][end]).matrixTransform(matrix), cut = now.cuts.find((one) => one.id === id), far = now.geometry[id === "A-A" ? "widthM" : "lengthM"];
      Object.assign(button.style, { left: `${at.x - box.x}px`, top: `${at.y - box.y}px` });
      button.dataset.at = metres(cut.perpendicular);
      if (end) continue;
      for (const [name, value] of [["valuemin", 0.05], ["valuemax", Number((far - 0.05).toFixed(2))], ["valuenow", Number(cut.perpendicular.toFixed(2))], ["valuetext", `${metres(cut.perpendicular)} from the ${id === "A-A" ? "south" : "inlet"} wall`]]) button.setAttribute(`aria-${name}`, value);
    }
  }
  /** The water keeps its distance from the top of the walls when the depth changes. */
  const options = () => {
    const out = { construction: true };
    for (const key of ["lengthM", "widthM", "depthM"]) if (Math.abs(size[key] - createdSize[key]) > 1e-9) out[key] = size[key];
    const deeper = size.depthM - createdSize.depthM;
    if (Math.abs(deeper) > 1e-9) out.water = Object.fromEntries(Object.entries(start.water).filter(([key]) => /RL$/.test(key)).map(([key, level]) => [key, Number((level + deeper).toFixed(3))]));
    return out;
  };
  const createdSize = createStructureModel(kind, { construction: true }).geometry;
  // The tank is made again only when its size changes. Moving a section line keeps it, and with it the section that did not move.
  let tank, tankOf;
  const build = () => {
    const given = options(), as = JSON.stringify(given);
    if (as !== tankOf) { tank = createStructureModel(kind, given); tankOf = as; }
    let made = tank;
    for (const id of CUTS) if (cuts[id] !== undefined) {
      const across = made.geometry[id === "A-A" ? "widthM" : "lengthM"];
      cuts[id] = Math.min(cuts[id], Math.floor((across - 0.05) * 20 + 1e-6) / 20);
      made = moveCut(made, id, cuts[id]);
    }
    return made;
  };
  let sheet, titles = [], last = {};
  const update = (moving = false) => {
    waiting = false;
    if (!art.isConnected) return;
    let figures;
    try { const made = build(), next = assetSheet(made, shown); figures = assetDrawings(made, { ...shown, cutMarks: false, sheet: next }); now = made; sheet = next; $(".problem", main).textContent = ""; } catch (error) {
      $(".problem", main).textContent = `That size does not work: ${error.message}. The last one is still shown.`;
    }
    for (const input of main.querySelectorAll("[data-slide]")) {
      const key = input.dataset.slide;
      input.value = size[key];
      input.setAttribute("aria-valuetext", metres(size[key]));
      $(`[data-out="${key}"]`).textContent = metres(size[key]);
    }
    if (!figures) return;
    // A view that is as it was stays in the page. The plan is always framed again, for the lines over it.
    const changed = new Set(["plan"]);
    for (const { id, title, svg } of figures) {
      const view = id.split("-").at(-1), root = $(`[data-figure="${view}"]`);
      if (last[view] === svg) continue;
      $("h2", root).textContent = title;
      $(".ink", root).innerHTML = here(svg);
      changed.add(view);
      last[view] = svg;
    }
    titles = figures.map(({ id, title }) => ({ id, title }));
    place = sheet.figures[1].placements[0];
    // The lines a reader drags are drawn over the plan in full ink. They are for this page only, and are not in the SVG it gives.
    const { scale, at: [x0, y0] } = place, { lengthM: L, widthM: W } = now.geometry, { wallM, pipe } = now.construction, over = wallM + pipe.projectionM + 2 / scale;
    ends = {};
    for (const line of art.querySelectorAll(".cutline")) line.remove();
    $("svg", art).insertAdjacentHTML("beforeend", now.cuts.filter(({ id }) => CUTS.includes(id)).map(({ id, axis, points }) => {
      const line = (axis === 0 ? [[-over, points[0][1]], ...points.slice(1, -1), [L + over, points.at(-1)[1]]] : [[points[0][0], -over], [points[0][0], W + over]]).map(([x, y]) => [x0 + x * scale, y0 - y * scale]);
      const out = (at, sign) => at.map((v, k) => v + (k === axis ? sign * (axis ? -HANDLE : HANDLE) : 0));
      ends[id] = [out(line[0], -1), out(line.at(-1), 1)];
      return `<path class="cutline" data-line="${id}" d="M${line.map((at) => at.join(" ")).join("L")}" />`;
    }).join(""));
    for (const view of changed) frame(view);
    settle();
    if (moving) rest.soon(); else rest.now();
  };
  const rest = afterwards(() => {
    if (!art.isConnected) return;
    for (const { id } of titles) tools(id.split("-").at(-1), id, (more) => assetDrawings(now, { ...shown, ...more }).find((one) => one.id === id).svg);
    $("#parts").innerHTML = partList(sheet.parts);
    link = remember({ ...Object.fromEntries(DIMENSIONS.filter(([key]) => size[key] !== original[key]).map(([key]) => [key, size[key]])), ...Object.fromEntries(CUTS.filter((id) => cuts[id] !== undefined).map((id) => [id, Number(cuts[id].toFixed(2))])),
      ...Object.fromEntries(Object.entries(shown).filter(([, on]) => !on).map(([key]) => [key, 0])) });
    const given = options(), moved = CUTS.filter((id) => cuts[id] !== undefined);
    code(`import { assetDrawings, createStructureModel${moved.length ? ", moveCut" : ""} } from "processvg";

${moved.length ? "let" : "const"} tank = createStructureModel("${kind}", ${literal(given)});
${moved.map((id) => `tank = moveCut(tank, "${id}", ${Number(cuts[id].toFixed(2))});\n`).join("")}const drawings = assetDrawings(tank, ${literal({ equipment: shown.equipment, ...(!shown.annotated && { annotated: false }) })});
// ${titles.map(({ title }) => title).join("; ")}`);
  });
  const soon = () => { if (!waiting) { waiting = true; requestAnimationFrame(() => update(true)); } };
  const cutTo = (id, at) => { const across = now.geometry[id === "A-A" ? "widthM" : "lengthM"]; const to = Math.min(across - 0.05, Math.max(0.05, Math.round(at * 20) / 20)); if (to !== cuts[id]) { cuts[id] = to; soon(); } };

  main.querySelectorAll("[data-slide]").forEach((input) => { input.oninput = () => {
    const key = input.dataset.slide, value = Number(input.value);
    size[key] = value;
    if (round && key === "lengthM") size.widthM = value;
    soon();
  }; });
  main.querySelectorAll("[data-show]").forEach((input) => { input.onchange = () => { shown[input.dataset.show] = input.checked; update(); }; });
  $("#link").onclick = () => { rest.now(); copy(link, "Link"); };
  $("#reset").onclick = () => { Object.assign(size, original); for (const id of CUTS) delete cuts[id]; crop = framer(); last = {}; update(); };

  let held = null;
  const point = ({ clientX, clientY }) => { const p = new DOMPoint(clientX, clientY).matrixTransform($("svg", art).getScreenCTM().inverse()), { scale, at: [x, y] } = place; return [(p.x - x) / scale, (y - p.y) / scale]; };
  const across = (id, event) => point(event)[id === "A-A" ? 1 : 0];
  /** Takes a line. It keeps its distance from the pointer, so it does not jump when it is taken. */
  const take = (id, event, from) => {
    held = { id, off: from - across(id, event), pointer: event.pointerId };
    plan.dataset.held = id;
    art.setPointerCapture(event.pointerId);
    event.preventDefault();
  };
  for (const { id, end, button } of handles) {
    button.onpointerdown = (event) => {
      if (held || event.button) return;
      const { points } = now.cuts.find((one) => one.id === id);
      take(id, event, points.at(end ? -1 : 0)[id === "A-A" ? 1 : 0]);
      handles.find((one) => one.id === id).button.focus({ preventScroll: true });
    };
    button.onkeydown = (event) => {
      const at = now.cuts.find((one) => one.id === id).perpendicular, far = now.geometry[id === "A-A" ? "widthM" : "lengthM"];
      const to = { ArrowUp: at + 0.05, ArrowRight: at + 0.05, ArrowDown: at - 0.05, ArrowLeft: at - 0.05, PageUp: at + 0.5, PageDown: at - 0.5, Home: 0, End: far }[event.key];
      if (to !== undefined) { event.preventDefault(); cutTo(id, to); }
    };
  }
  // A mouse can take a line anywhere along it. A finger takes only the letters, and scrolls from everywhere else.
  art.addEventListener("pointerdown", (event) => {
    if (held || event.button || event.pointerType === "touch" || event.target.closest(".cut")) return;
    const at = point(event), near = (id) => { const { axis, perpendicular, step } = now.cuts.find((one) => one.id === id), v = at[1 - axis]; return [perpendicular, ...step ? [step.perpendicular] : []].toSorted((a, b) => Math.abs(a - v) - Math.abs(b - v))[0]; };
    const away = (id) => Math.abs(near(id) - at[id === "A-A" ? 1 : 0]) * place.scale, id = CUTS.toSorted((a, b) => away(a) - away(b))[0];
    if (away(id) <= 10) take(id, event, near(id));
  });
  art.onpointermove = (event) => { if (held?.pointer === event.pointerId) cutTo(held.id, across(held.id, event) + held.off); };
  art.onpointerup = art.onpointercancel = art.onlostpointercapture = (event) => { if (held?.pointer === event.pointerId) { held = null; delete plan.dataset.held; } };
  const wanted = asked();
  for (const input of main.querySelectorAll("[data-slide]")) {
    const key = input.dataset.slide, value = between(wanted.get(key), Number(input.min), Number(input.max), 0.1);
    if (value !== undefined) { size[key] = value; if (round && key === "lengthM") size.widthM = value; }
  }
  for (const id of CUTS) { const value = between(wanted.get(id), 0.05, 1000, 0.05); if (value !== undefined) cuts[id] = value; }
  for (const input of main.querySelectorAll("[data-show]")) if (wanted.get(input.dataset.show) === "0") input.checked = shown[input.dataset.show] = false;
  new ResizeObserver(settle).observe(art);
  update();
}

// ---- One finished drawing

function drawingPage(id) {
  if (isScene(id)) return scenePage(id);
  const { name, about, file, code: from } = DRAWINGS.find((one) => one.id === id);
  page(name, about, figure("drawing", "Drawing"), `<section><h2>About</h2><dl class="facts"><dt>File</dt><dd><a href="${REPO + file}">${file}</a></dd><dt>Code</dt><dd><a href="${REPO + from}">${from}</a></dd></dl></section>`);
  const art = $(".art", main);
  load(id).then((svg) => {
    if (!art.isConnected) return;
    art.innerHTML = here(svg);
    tools("drawing", id, ({ profile }) => profile ? svg.replace(/@media\s*\(prefers-color-scheme:\s*dark\)\s*\{(?:[^{}]|\{[^{}]*\})*\}/g, "") : svg);
  }, () => { art.textContent = "The drawing did not load. Open the file instead, or try again."; });
}

// ---- One scene, which can be written over

function scenePage(id) {
  const { name, about, file } = DRAWINGS.find((one) => one.id === id);
  page(name, `${about} Change the text and the drawing follows.`, `${figure("drawing", "Drawing")}<div id="problems" role="status"></div>`,
    `<section><h2><label for="scene">Scene</label></h2><textarea id="scene" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea><div class="row"><button type="button" id="copyscene">Copy scene</button><button type="button" id="link">Copy link</button><button type="button" id="reset">Start again</button></div></section>`,
    `${codeBlock}<section><h2>How to write one</h2><p class="quiet">Name each item, and say what it is next to. The library finds the places and the routes. <a href="${REPO}docs/scenes.md">The words of a scene</a>. <a href="${REPO}docs/scene-references.md#${id}">Engineering references for the original example</a>. <a href="${REPO + file}">${file}</a></p></section>`);
  const art = $(".art", main), text = $("#scene"), problems = $("#problems");
  let good, soon;
  const update = () => {
    let errors = [], warnings = [];
    try {
      const scene = JSON.parse(text.value), made = renderScene(scene);
      good = scene; warnings = made.warnings;
      art.innerHTML = fitted(here(made.svg));
      fit(main, 8, true);
    } catch (error) { errors = error.errors ?? [{ path: "", message: error instanceof SyntaxError ? `This is not JSON yet: ${error.message}` : error.message }]; warnings = error.warnings ?? []; }
    const lines = [...errors, ...warnings].map(({ path, message }) => `<li>${path ? `<code>${esc(path)}</code> ` : ""}${esc(message)}</li>`).join("");
    problems.innerHTML = lines && `<p>${errors.length ? "Not drawn yet. The last drawing is still shown." : "Drawn. Look at this:"}</p><ul>${lines}</ul>`;
  };
  tools("drawing", id, (options) => renderScene(good, options).svg);
  code(`import { renderScene } from "processvg";
import { readFileSync } from "node:fs";

const scene = JSON.parse(readFileSync("scene.json", "utf8"));
const { svg, warnings } = renderScene(scene);`);
  load(id).then((first) => {
    if (!text.isConnected) return;
    // A scene that came with the address is drawn in place of the example.
    let sent;
    try { const packed = asked().get("scene"); if (packed) sent = new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(packed.replaceAll("-", "+").replaceAll("_", "/")), (one) => one.charCodeAt(0))); } catch { say("The scene in this link could not be read"); }
    good = JSON.parse(first);
    text.value = sent ?? first;
    update();
    $("#link").onclick = () => {
      const packed = btoa(Array.from(new TextEncoder().encode(text.value), (one) => String.fromCharCode(one)).join("")).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
      copy(location.href.split("?")[0] + (text.value === first ? "" : `?scene=${packed}`), "Link");
    };
    text.oninput = () => { clearTimeout(soon); soon = setTimeout(() => { if (text.isConnected) update(); }, 150); };
    $("#copyscene").onclick = () => copy(text.value, "Scene");
    $("#reset").onclick = () => { text.value = first; update(); };
  }, () => { art.textContent = "The scene did not load. Open the file instead, or try again."; });
}

// ---- Getting about

const PAGES = { symbols: symbolPage, machines: machinePage, structures: structurePage, drawings: drawingPage };
let listAt = 0, onList = true;
function go() {
  const [group, id] = location.hash.split("?")[0].replace(/^#\//, "").split("/"), item = items.find((one) => one.id === `${group}/${id}`);
  near.disconnect();
  if (group === "references") {
    if (onList) listAt = scrollY;
    onList = false;
    scrollTo(0, 0);
    main.focus({ preventScroll: true });
    referencesPage(id);
  } else if (item) {
    if (onList) listAt = scrollY;
    onList = false;
    PAGES[group](id);
    document.title = `${item.name} · processvg`;
    scrollTo(0, 0);
    main.focus({ preventScroll: true });
  } else {
    list();
    if (!onList) scrollTo(0, listAt);
    onList = true;
  }
}
search.oninput = () => { if (location.hash.length > 2) { listAt = 0; history.pushState(null, "", "#/"); } onList = true; near.disconnect(); list(); scrollTo(0, 0); };
addEventListener("hashchange", go);
$(".mark").onclick = () => { search.value = ""; listAt = 0; if (onList) { list(); scrollTo(0, 0); } };
addEventListener("keydown", (event) => { if (event.key === "/" && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { event.preventDefault(); search.focus(); } });

const theme = $("#theme"), system = matchMedia("(prefers-color-scheme: dark)"), dark = () => (document.documentElement.dataset.theme ?? (system.matches ? "dark" : "light")) === "dark";
const SUN = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>', MOON = '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>';
// The icon is the theme that a press gives.
const nameTheme = () => {
  const name = `Use the ${dark() ? "light" : "dark"} theme`;
  theme.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${dark() ? SUN : MOON}</svg>`;
  theme.setAttribute("aria-label", name); theme.title = name;
};
theme.onclick = () => { const to = dark() ? "light" : "dark"; document.documentElement.dataset.theme = to; try { localStorage.setItem("processvg-theme", to); } catch { /* It lasts until the page closes. */ } nameTheme(); };
system.addEventListener("change", nameTheme);
nameTheme();
go();
