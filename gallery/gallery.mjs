// The gallery: everything in the library, drawn in the browser by the library itself. No build and no dependencies.
import { CONSTRUCTION_DEFAULTS, EQUIPMENT, STRUCTURE_RECORDS, SYMBOLS, assetDrawings, assetSheet, createStructureModel, esc, moveCut, renderScene, symbolOptions, symbolSvg } from "../src/index.mjs";

const $ = (selector, root = document) => root.querySelector(selector);
const main = $("#main"), search = $("#search"), REPO = "https://github.com/itama8/processvg/blob/main/";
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
  { id: "inlet-works", name: "Inlet works as a scene", file: "examples/scenes/inlet-works.json", about: "Two mechanical fine screens, a manual standby and two manually cleaned grit channels." },
];

/** An SVG for this page: its ink comes from the page, and its IDs are its own even when it is shown twice. */
let serial = 0;
function here(svg, crop) {
  const n = ++serial;
  let out = svg.replace(/<style>[\s\S]*?<\/style>/, "").replace("<svg ", '<svg data-host-ink="" ').replace(/\bid="([^"]+)"/g, `id="$1-${n}"`)
    .replace(/url\(#([^)]+)\)/g, `url(#$1-${n})`).replace(/aria-(labelledby|describedby)="([^"]+)"/g, `aria-$1="$2-${n}"`).replace(/ width="[\d.]+" height="[\d.]+" role/, " role");
  if (crop) out = out.replace(/viewBox="[^"]+"/, `viewBox="${crop}"`);
  return out;
}
const sheet = document.createElement("style");
sheet.textContent = ".art svg :is(path,circle,rect,line,polyline,polygon,ellipse){vector-effect:non-scaling-stroke}";
document.head.append(sheet);
const quietly = (svg) => svg.replace('role="img"', 'aria-hidden="true"').replace(/ aria-(labelledby|describedby)="[^"]+"/g, "").replace(/<title[\s\S]*?<\/title>|<desc[\s\S]*?<\/desc>/g, "");
/** Crops the drawings under an element to what is drawn in them. With `wide` only the height is cropped, so text keeps one size. */
function fit(root, pad = 4, wide = false) {
  for (const svg of root.querySelectorAll("svg[data-fit]")) {
    const { x, y, width, height } = svg.getBBox();
    if (width && height) svg.setAttribute("viewBox", (wide ? [0, y - pad, 560, height + 2 * pad] : [x - pad, y - pad, width + 2 * pad, height + 2 * pad]).map((v) => v.toFixed(2)).join(" "));
  }
}
const fitted = (svg) => svg.replace("<svg ", '<svg data-fit="" ');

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
  Structures: "Tanks as they are built. Resize one and move its section line.", Machines: "Cut open, with their parts numbered.", Symbols: "For P&IDs and flow diagrams. Each is a small SVG.",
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
const card = (item) => `<li><a href="#/${item.id}"><div class="art" data-item="${item.id}"></div>${esc(item.name)}</a></li>`;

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
  if (!files.has(id)) files.set(id, fetch(DRAWINGS.find((one) => one.id === id).file).then((answer) => { if (!answer.ok) throw new Error(answer.statusText); return answer.text(); }).catch((error) => { files.delete(id); throw error; }));
  return files.get(id);
}

function list() {
  const query = search.value.trim(), found = query ? matches(query) : items;
  const intro = query ? `<h1 class="hidden">Search results</h1><p class="hidden" role="status"></p>` : `<div class="intro"><div><h1>Drawings for process engineers</h1><p>Symbols, machines and tanks for water and wastewater plants. Pick one, change it, and take the SVG or the code.</p>
    <div class="jump">${Object.keys(GROUPS).map((name) => `<a href="#/" data-jump="${name}">${name}</a>`).join("")}</div></div><div class="art" id="lead"></div></div>`;
  const groups = Object.keys(GROUPS).map((group) => {
    const all = found.filter((item) => item.group === group);
    if (!all.length) return "";
    const subs = group === "Symbols" ? [...new Set(all.map(({ sub }) => sub))] : [undefined];
    return `<section class="group" id="${group}"><header><h2>${group}</h2><p class="quiet">${all.length}</p>${query ? "" : `<p class="quiet">${GROUPS[group]}</p>`}</header>${subs.map((sub) =>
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

// ---- Taking a drawing away

let hush;
function say(text) { const box = $("#said"); box.textContent = text; box.classList.add("on"); clearTimeout(hush); hush = setTimeout(() => box.classList.remove("on"), 1800); }
async function copy(text, what) {
  try { await navigator.clipboard.writeText(text); say(`${what} copied`); } catch { say("The browser did not allow copying. Download it instead."); }
}
function save(blob, name) {
  const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
/** Black on white, for documents that take no SVG. Its lines grow with it, or they would be hairlines. */
async function png(svg, name) {
  const [, , wide, high] = svg.match(/viewBox="([^"]+)"/)[1].split(" ").map(Number), shown = Number(svg.match(/ width="([\d.]+)"/)[1]) / wide, scale = Math.min(12 * shown, 2400 / Math.max(wide, high));
  const sized = svg.replaceAll("vector-effect:non-scaling-stroke", "").replace(/ width="[\d.]+" height="[\d.]+" role/, ` width="${wide * scale}" height="${high * scale}" role`).replace(/stroke-width="1"/, `stroke-width="${1 / shown}"`);
  const url = URL.createObjectURL(new Blob([sized], { type: "image/svg+xml" })), image = new Image();
  try {
    image.src = url;
    await image.decode();
    const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(wide * scale), height: Math.round(high * scale) });
    const pen = canvas.getContext("2d");
    pen.fillStyle = "#fff";
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(image, 0, 0);
    canvas.toBlob((blob) => save(blob, `${name}.png`));
  } catch { say("The picture could not be made. Download the SVG instead."); } finally { URL.revokeObjectURL(url); }
}
const TOOLS = `<div class="tools"><button type="button" data-do="copy">Copy SVG</button><button type="button" data-do="svg">Download SVG</button><button type="button" data-do="png">Download PNG</button></div>`;
const figure = (name, title, kind = "") => `<figure class="figure ${kind}" data-figure="${name}"><figcaption><h2>${esc(title)}</h2>${TOOLS}</figcaption><div class="art"></div></figure>`;
/** Joins a figure's buttons to its drawing. `source({ profile })` answers the SVG as it is at that moment. */
function tools(name, file, source) {
  const root = $(`[data-figure="${name}"]`);
  for (const button of root.querySelectorAll("[data-do]")) button.setAttribute("aria-label", `${button.textContent}: ${$("h2", root).textContent}`);
  root.onclick = async (event) => {
    const what = event.target.dataset.do;
    if (what === "copy") copy(await source({}), "SVG");
    if (what === "svg") save(new Blob([await source({})], { type: "image/svg+xml" }), `${file}.svg`);
    if (what === "png") png(await source({ profile: "print" }), file);
  };
}
const codeBlock = `<section><h2>Code</h2><pre id="code" tabindex="0"></pre><button type="button" id="copycode">Copy code</button></section>`;
function code(text) { $("#code").textContent = text; $("#copycode").onclick = () => copy(text, "Code"); }
const literal = (value) => JSON.stringify(value).replace(/"(\w+)":/g, " $1: ").replace(/,(?= )/g, ",").replace(/}/g, " }").replace(/\{ +}/g, "{}");
const cite = (source) => source ? `<small>${esc(source)}</small>` : "";
const partList = (parts) => `<ol class="parts">${parts.map(({ number, name, known, source }) => `<li><span class="n">${number}</span><span>${esc(name)}<small>${esc(known)}</small>${cite(source)}</span></li>`).join("")}</ol>`;
const page = (name, about, figures, side, below = "") => { main.innerHTML = `<a class="back" href="#/">All drawings</a><div class="detail"><div><h1>${esc(name)}</h1><p>${esc(about)}</p>${figures}</div><aside>${side}</aside>${below && `<div class="below">${below}</div>`}</div>`; };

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

// ---- One machine

function machinePage(id) {
  const { name, summary, parts, sizes, notes, figures } = assetSheet(id);
  let annotated = true;
  page(name, summary, figures.map((one) => figure(one.id, one.title)).join(""), `<section><h2>Show</h2><label class="check"><input type="checkbox" id="notes" checked>Numbers and sizes</label></section>
    ${codeBlock}`, `<section><h2>Parts</h2>${partList(parts)}</section><section><h2>Sizes</h2><dl class="facts">${sizes.map(([what, size]) => `<dt>${esc(what)}</dt><dd>${esc(size)}</dd>`).join("")}</dl></section><section><h2>Notes</h2><p class="quiet">${notes.map(esc).join(" ")} Sizes are assumed where no source is given.</p></section>`);
  const update = () => {
    for (const { id: one, svg } of assetDrawings(id, { annotated })) {
      $(".art", $(`[data-figure="${one}"]`)).innerHTML = fitted(here(svg));
      tools(one, one, (options) => assetDrawings(id, { annotated, ...options }).find((drawing) => drawing.id === one).svg);
    }
    fit(main, 8, true);
    code(`import { assetDrawings } from "processvg";

const drawings = assetDrawings("${id}"${annotated ? "" : ", { annotated: false }"});
// ${figures.map((one) => one.id).join(", ")}
const { svg } = drawings[0];`);
  };
  $("#notes").onchange = (event) => { annotated = event.target.checked; update(); };
  update();
}

// ---- One structure, which can be resized and cut anywhere

function structurePage(kind) {
  const round = isRound(kind), start = model(kind), size = { lengthM: start.geometry.lengthM, widthM: start.geometry.widthM, depthM: start.geometry.depthM }, original = { ...size };
  const cuts = {}, shown = { equipment: true, annotated: true };
  const DIMENSIONS = round ? [["lengthM", "Diameter"], ["depthM", "Depth"]] : [["lengthM", "Length"], ["widthM", "Width"], ["depthM", "Depth"]];
  const CUTS = round ? ["A-A"] : ["A-A", "B-B"], label = (id) => id.replace("-", "–");
  const slider = (name, text, min, max, step) => `<label class="slider"><span>${text}</span><output data-out="${name}"></output><input type="range" data-slide="${name}" min="${min}" max="${max}" step="${step}"></label>`;
  page(start.name, "Drag a section line in the plan, or change the size. The other views follow.", `<div class="views">${["plan", "section", ...round ? [] : ["across"]].map((view) => figure(view, "", view === "plan" ? "drag" : "")).join("")}</div>`,
    `<section><h2>Size</h2>${DIMENSIONS.map(([key, text]) => slider(key, text, Math.ceil(original[key] * 1.2) / 2, Math.ceil(original[key] * 1.8), 0.1)).join("")}<p class="problem" role="status"></p></section>
     <section><h2>Section line</h2>${CUTS.map((id) => slider(id, label(id), 0.05, 1, 0.05)).join("")}</section>
     <section><h2>Show</h2><label class="check"><input type="checkbox" data-show="equipment" checked>Equipment</label><label class="check"><input type="checkbox" data-show="annotated" checked>Numbers and sizes</label><button type="button" id="reset">Start again</button></section>
`, `<section><h2>Parts</h2><div id="parts"></div></section>${codeBlock}<section><h2>Notes</h2><p class="quiet">Illustrative, and not for construction. Sizes are assumed where no source is given. Nothing here checks a design.</p></section>`);
  let now = start, place, waiting = false;
  /** The water keeps its distance from the top of the walls when the depth changes. */
  const options = () => {
    const out = { construction: true };
    for (const key of ["lengthM", "widthM", "depthM"]) if (Math.abs(size[key] - createdSize[key]) > 1e-9) out[key] = size[key];
    const deeper = size.depthM - createdSize.depthM;
    if (Math.abs(deeper) > 1e-9) out.water = Object.fromEntries(Object.entries(start.water).filter(([key]) => /RL$/.test(key)).map(([key, level]) => [key, Number((level + deeper).toFixed(3))]));
    return out;
  };
  const createdSize = createStructureModel(kind, { construction: true }).geometry;
  const build = () => {
    let made = createStructureModel(kind, options());
    for (const id of CUTS) if (cuts[id] !== undefined) {
      const across = made.geometry[id === "A-A" ? "widthM" : "lengthM"];
      cuts[id] = Math.min(cuts[id], Math.floor((across - 0.05) * 20 + 1e-6) / 20);
      made = moveCut(made, id, cuts[id]);
    }
    return made;
  };
  const update = () => {
    waiting = false;
    let figures, sheet;
    try { now = build(); sheet = assetSheet(now, shown); figures = assetDrawings(now, shown); $(".problem", main).textContent = ""; } catch (error) {
      $(".problem", main).textContent = `That size does not work: ${error.message}. The last one is still shown.`;
    }
    for (const input of main.querySelectorAll("[data-slide]")) {
      const key = input.dataset.slide, isCut = key.includes("-"), value = isCut ? now.cuts.find(({ id }) => id === key).perpendicular : size[key];
      if (isCut) input.max = now.geometry[key === "A-A" ? "widthM" : "lengthM"] - 0.05;
      input.value = value;
      input.setAttribute("aria-valuetext", metres(value));
      $(`[data-out="${key}"]`).textContent = isCut ? `${metres(value)} from the wall` : metres(value);
    }
    if (!figures) return;
    for (const { id, title, svg } of figures) {
      const view = id.split("-").at(-1), root = $(`[data-figure="${view}"]`), art = $(".art", root);
      $("h2", root).textContent = title;
      art.innerHTML = here(svg, "0 14 560 418");
      tools(view, id, (more) => assetDrawings(now, { ...shown, ...more }).find((one) => one.id === id).svg);
    }
    place = sheet.figures[1].placements[0];
    // The lines a reader drags are drawn over the plan in full ink. They are for this page only, and are not in the SVG it gives.
    const { scale, at: [x0, y0] } = place, { lengthM: L, widthM: W } = now.geometry, over = 30 / scale;
    $("svg", $('[data-figure="plan"]')).insertAdjacentHTML("beforeend", now.cuts.filter(({ id }) => CUTS.includes(id)).map(({ axis, points }) => {
      const ends = axis === 0 ? [[-over, points[0][1]], ...points.slice(1, -1), [L + over, points.at(-1)[1]]] : [[points[0][0], -over], [points[0][0], W + over]];
      return `<path class="cutline" d="M${ends.map(([x, y]) => `${x0 + x * scale} ${y0 - y * scale}`).join("L")}" />`;
    }).join(""));
    $("#parts").innerHTML = partList(sheet.parts);
    const given = options(), moved = CUTS.filter((id) => cuts[id] !== undefined);
    code(`import { assetDrawings, createStructureModel${moved.length ? ", moveCut" : ""} } from "processvg";

${moved.length ? "let" : "const"} tank = createStructureModel("${kind}", ${literal(given)});
${moved.map((id) => `tank = moveCut(tank, "${id}", ${Number(cuts[id].toFixed(2))});\n`).join("")}const drawings = assetDrawings(tank, ${literal({ equipment: shown.equipment, ...(!shown.annotated && { annotated: false }) })});
// ${figures.map(({ title }) => title).join("; ")}`);
  };
  const soon = () => { if (!waiting) { waiting = true; requestAnimationFrame(update); } };
  const cutTo = (id, at) => { const across = now.geometry[id === "A-A" ? "widthM" : "lengthM"]; cuts[id] = Math.min(across - 0.05, Math.max(0.05, Math.round(at * 20) / 20)); soon(); };

  main.querySelectorAll("[data-slide]").forEach((input) => { input.oninput = () => {
    const key = input.dataset.slide, value = Number(input.value);
    if (key.includes("-")) return cutTo(key, value);
    size[key] = value;
    if (round && key === "lengthM") size.widthM = value;
    soon();
  }; });
  main.querySelectorAll("[data-show]").forEach((input) => { input.onchange = () => { shown[input.dataset.show] = input.checked; update(); }; });
  $("#reset").onclick = () => { Object.assign(size, original); for (const id of CUTS) delete cuts[id]; update(); };

  const plan = $('[data-figure="plan"]'), art = $(".art", plan);
  let held = null;
  const point = ({ clientX, clientY }) => { const p = new DOMPoint(clientX, clientY).matrixTransform($("svg", art).getScreenCTM().inverse()), { scale, at: [x, y] } = place; return [(p.x - x) / scale, (y - p.y) / scale]; };
  art.onpointerdown = (event) => {
    // The line nearest to the pointer is the one that is taken, if it is near enough.
    const at = point(event), away = (id) => { const { axis, perpendicular, step } = now.cuts.find((one) => one.id === id), v = at[1 - axis]; return Math.min(Math.abs(v - perpendicular), step ? Math.abs(v - step.perpendicular) : Infinity) * place.scale; };
    const id = CUTS.toSorted((a, b) => away(a) - away(b))[0];
    if (away(id) > 24) return;
    held = id;
    plan.classList.add("held");
    art.setPointerCapture(event.pointerId);
    event.preventDefault();
  };
  art.onpointermove = (event) => { if (held) cutTo(held, point(event)[held === "A-A" ? 1 : 0]); };
  art.onpointerup = art.onpointercancel = () => { held = null; plan.classList.remove("held"); };
  // On a touch screen a finger on a line moves it, and anywhere else it scrolls.
  art.addEventListener("touchmove", (event) => { if (held) event.preventDefault(); }, { passive: false });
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
    `<section><h2><label for="scene">Scene</label></h2><textarea id="scene" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea><div class="row"><button type="button" id="copyscene">Copy scene</button><button type="button" id="reset">Start again</button></div></section>`,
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
    text.value = first;
    update();
    text.oninput = () => { clearTimeout(soon); soon = setTimeout(() => { if (text.isConnected) update(); }, 150); };
    $("#copyscene").onclick = () => copy(text.value, "Scene");
    $("#reset").onclick = () => { text.value = first; update(); };
  }, () => { art.textContent = "The scene did not load. Open the file instead, or try again."; });
}

// ---- Getting about

const PAGES = { symbols: symbolPage, machines: machinePage, structures: structurePage, drawings: drawingPage };
let listAt = 0, onList = true;
function go() {
  const [group, id] = location.hash.replace(/^#\//, "").split("/"), item = items.find((one) => one.id === `${group}/${id}`);
  near.disconnect();
  if (item) {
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

const theme = $("#theme"), dark = () => (document.documentElement.dataset.theme ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark";
const nameTheme = () => { theme.textContent = dark() ? "Light" : "Dark"; theme.setAttribute("aria-label", `Use the ${dark() ? "light" : "dark"} theme`); };
theme.onclick = () => { const to = dark() ? "light" : "dark"; document.documentElement.dataset.theme = to; try { localStorage.setItem("processvg-theme", to); } catch { /* It lasts until the page closes. */ } nameTheme(); };
nameTheme();
go();
