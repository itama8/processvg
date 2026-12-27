// One machine on one stage. Its views are swapped, its dials move it, and a closer look is reached by zooming in to its place.
// The frame holds the whole of a movement, so a machine neither shrinks nor leaves the screen while a dial turns.
import { EQUIPMENT_DETAILS, assetDrawings, assetSheet, esc } from "../src/index.mjs";
import { dial as makeDial } from "./dial.mjs";
import { boundsOf, closeUps, dialsOf, frameOf, inkOf, isFine, movesIn, notesOf, numbersIn, original, topOf, viewAt, viewsOf } from "./motion.mjs";
import { citeOf } from "./references.mjs";
import { $, TOOLS, afterwards, asked, between, code, codeBlock, copy, literal, main, partList, remember, tools } from "./page.mjs";

const still = matchMedia("(prefers-reduced-motion: reduce)");
const smooth = (t) => t * t * (3 - 2 * t), clamp = (value, low, high) => Math.min(high, Math.max(low, value));
/** The room beside the drawing for its numbers, in CSS px. */
const GUTTER = 40, EDGE = 20, ROW = 27;
const icon = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONS = { less: icon('<path d="M5 12h14"/>'), more: icon('<path d="M5 12h14M12 5v14"/>'), whole: icon('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'), play: icon('<path d="M8 5.5v13l10-6.5z"/>'), pause: icon('<path d="M9 6v12M15 6v12"/>'), back: icon('<path d="m14 6-6 6 6 6"/>'), next: icon('<path d="m10 6 6 6-6 6"/>'),
  link: icon('<path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'), again: icon('<path d="M5 5v5h5M5.5 10A7 7 0 1 1 5 13.5"/>') };

export function machinePage(id) {
  const about = assetSheet(id), { name, summary, pieces } = about, views = viewsOf(id), dials = dialsOf(id), own = original(id), all = [...about.parts, ...pieces], values = {};
  const wanted = asked();
  for (const one of dials) { const value = between(wanted.get(one.key), one.min, topOf(one, own), one.step); if (value !== undefined && value !== one.value) values[one.key] = value; }
  const at = (one) => values[one.key] ?? one.value, given = () => Object.fromEntries(dials.filter((one) => !one.loop && at(one) !== one.value).map((one) => [one.key, one.whole ? Math.round(at(one)) : Number(at(one).toFixed(2))]));
  const words = (one) => (value) => { const shown = Number(value.toFixed(one.step < 1 ? 1 : 0)); return `${shown}${one.unit === "%" || one.unit === "°" ? one.unit : one.unit && ` ${one.unit}`}`; };
  const chips = (some) => some.map((one) => `<button type="button" data-dial="${one.key}">${esc(one.name)}</button>`).join("");
  const moves = dials.filter((one) => one.moves), sizes = dials.filter((one) => !one.moves);
  main.innerHTML = `<div class="rig"><header><a class="round" href="#/" aria-label="All drawings" title="All drawings">${ICONS.back}</a><h1>${esc(name)}</h1><div class="row"><button type="button" id="link" title="Copy link">${ICONS.link}<span>Copy link</span></button><button type="button" id="reset" title="Start again">${ICONS.again}<span>Start again</span></button></div></header>
    <div class="bar"><div class="swap" role="group" aria-label="View">${views.map((one) => `<button type="button" data-view="${one.id}">${one.name}</button>`).join("")}</div>
      <div class="lens" role="group" aria-label="Zoom"><button type="button" class="round" data-zoom="less" aria-label="Zoom out" title="Zoom out">${ICONS.less}</button><button type="button" class="round" data-zoom="whole" aria-label="Whole machine" title="Whole machine">${ICONS.whole}</button><button type="button" class="round" data-zoom="more" aria-label="Zoom in" title="Zoom in">${ICONS.more}</button></div></div>
    <div class="stage art"><svg class="ink" data-plotter="" data-host-ink="" fill="none" stroke="currentColor" stroke-width="1" role="img"><g class="base"></g><g class="close"></g></svg><svg class="notes" aria-hidden="true"></svg><div class="pins"></div><button type="button" class="out" hidden></button></div>
    <div class="panel">
      <div class="part"><button type="button" class="round" data-step="-1" aria-label="Part before">${ICONS.back}</button><select id="part" aria-label="Part"><option value="0">All parts</option>${about.parts.map((part) => `<option value="${part.number}">${part.number} ${esc(part.name)}</option>`).join("")}${pieces.length ? `<optgroup label="In the closer looks">${pieces.map((part) => `<option value="${part.number}">${part.number} ${esc(part.name)}</option>`).join("")}</optgroup>` : ""}</select><button type="button" class="round" data-step="1" aria-label="Next part">${ICONS.next}</button>
        <button type="button" id="focus" aria-pressed="false">Zoom to</button><button type="button" id="alone" aria-pressed="false">Isolate</button><p class="quiet" id="picked" role="status"></p></div>
      <div class="drive"><div class="chips" role="group" aria-label="Dial">${chips(moves)}${sizes.length ? `<span class="quiet">Sizes</span>${chips(sizes)}` : ""}</div><div class="turn"><button type="button" class="round" id="play"></button></div></div>
      <ol class="index">${about.parts.map((part) => `<li><button type="button" data-part-of="${part.number}"><span>${part.number}</span>${esc(part.name)}</button></li>`).join("")}</ol>
    </div></div>
    <div class="below"><section><h2>About</h2><p class="about">${esc(summary)}</p><p class="about"><a href="#/references/${id}">The manual pages behind this drawing</a></p></section><section data-figure="take"><h2>Take this view</h2>${TOOLS}<label class="check"><input type="checkbox" id="annotated" checked>With numbers and sizes</label></section><section><h2>Parts</h2><div id="parts"></div></section>${pieces.length ? `<section><h2>More in the closer looks</h2>${partList(pieces)}</section>` : ""}<section><h2>Sizes</h2><dl class="facts" id="sizes"></dl></section>${codeBlock}<section><h2>Notes</h2><p class="quiet" id="about"></p></section></div>`;

  const rig = $(".rig"), stage = $(".stage"), ink = $(".ink"), base = $(".base"), close = $(".close"), notes = $(".notes"), pins = $(".pins"), out = $(".out"), wheel = makeDial(turned);
  $(".turn").append(wheel.root);
  let view = views[0].id, dial = dials[0], picked = 0, alone = false, wide = 0, high = 0, scale = 1, camera, home, near, closer = [], spots = { callouts: [], arrows: [] }, link, flight, playing, coarse = false;

  // ---- The camera: the middle of what is seen, in drawing units, and how many CSS px one unit is.

  const frame = () => {
    const [x0, y0, x1, y1] = frameOf(id, view, dial, values), box = [x0 * scale, -y1 * scale, x1 * scale, -y0 * scale];
    return { x: (box[0] + box[2]) / 2, y: (box[1] + box[3]) / 2, k: Math.min((wide - 2 * GUTTER) / (box[2] - box[0]), (high - 2 * EDGE) / (box[3] - box[1])), box };
  };
  const onto = ({ centre: [x, y], radius }) => ({ x: x * scale, y: -y * scale, k: 0.45 * Math.min(wide - GUTTER, high) / (radius * scale) });
  const most = () => Math.max(home.k * 6, ...closer.filter((one) => one.host === view).map((one) => onto(one).k * 2.5));
  const isHome = () => camera.k <= home.k * 1.01;
  const px = ([x, y]) => [(x * scale - camera.x) * camera.k + wide / 2, (-y * scale - camera.y) * camera.k + high / 2];
  function put(to) {
    const k = clamp(to.k, home.k, most()), [x0, y0, x1, y1] = home.box;
    // At home the frame is in the middle. Closer in, the middle of the screen stays on it.
    const away = smooth(clamp((k / home.k - 1) / 0.6, 0, 1));
    camera = { k, x: home.x + (clamp(to.x, x0, x1) - home.x) * away, y: home.y + (clamp(to.y, y0, y1) - home.y) * away };
    look();
  }
  function halt() { cancelAnimationFrame(flight); flight = undefined; }
  function fly(to, ms = 620) {
    halt();
    if (still.matches || !ms) { put(to); return; }
    const from = camera, start = performance.now(), zoom = Math.log(to.k / from.k);
    const step = (time) => {
      const t = clamp((time - start) / ms, 0, 1), eased = smooth(t), k = from.k * Math.exp(zoom * eased);
      // While it zooms, the one point that both ends share stays where it is on the screen.
      const part = Math.abs(zoom) < 0.01 ? eased : (1 / k - 1 / from.k) / (1 / to.k - 1 / from.k);
      camera = { k, x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part };
      look();
      flight = t < 1 && stage.isConnected ? requestAnimationFrame(step) : undefined;
    };
    flight = requestAnimationFrame(step);
  }
  const zoomAt = (factor, x = wide / 2, y = high / 2, ms = 0) => {
    const k = clamp(camera.k * factor, home.k, most()), dx = x - wide / 2, dy = y - high / 2, to = { k, x: camera.x + dx / camera.k - dx / k, y: camera.y + dy / camera.k - dy / k };
    if (ms) fly(k <= home.k * 1.01 ? home : to, ms); else { halt(); put(to); }
  };

  // ---- What is drawn

  /** Draws the view where its dials are. The camera stays, unless what it looked at has moved. */
  function draw(moving = false) {
    const seen = viewAt(id, view, values), before = near?.t > 0.5 ? near.one : undefined;
    // Numbers and pins of a machine with fine pieces step aside while it moves, and come back when it stands.
    coarse = moving && isFine(id);
    stage.classList.toggle("moving", coarse);
    spots = coarse ? { callouts: [], arrows: [] } : notesOf(id, view, values);
    closer = coarse ? before ? closeUps(id, values, before.id) : [] : closeUps(id, values);
    base.innerHTML = inkOf(id, seen, scale, { arrows: spots.arrows });
    close.replaceChildren();
    close.dataset.of = "";
    pins.replaceChildren(...closer.filter((one) => one.host === view).map((one) => {
      const pin = Object.assign(document.createElement("button"), { type: "button", className: "pin", title: one.name, innerHTML: ICONS.more });
      pin.setAttribute("aria-label", `Zoom in: ${one.name}`);
      pin.dataset.close = one.id;
      return pin;
    }));
    if (before) {
      const after = closer.find((one) => one.id === before.id && one.host === view);
      if (after) camera = { ...camera, x: camera.x + (after.centre[0] - before.centre[0]) * scale, y: camera.y - (after.centre[1] - before.centre[1]) * scale };
      else if (!flight) fly(home);
    }
    ink.setAttribute("aria-label", `${name}, ${views.find((one) => one.id === view).name.toLowerCase()}`);
  }
  function drawClose({ id: key, drawn, radius: shown }) {
    const { view: inside, centre: [cx, cy], radius, arrows, clip } = drawn, fine = 200 / radius, grow = shown * scale / 200;
    close.dataset.of = key;
    close.innerHTML = `${clip ? `<clipPath id="lens"><circle cx="${cx * fine}" cy="${-cy * fine}" r="200" /></clipPath>` : ""}<circle class="ground" cx="${cx * fine}" cy="${-cy * fine}" r="200" /><g${clip ? ' clip-path="url(#lens)"' : ""}>${inkOf(id, inside, fine, { arrows, detail: true })}</g>`;
    close.dataset.move = `scale(${grow}) translate(${-cx * fine} ${cy * fine})`;
    mark(close);
  }
  /** Shows what the camera sees: the drawing, the closer look that it is near to, and the numbers at its edge. */
  function look() {
    if (!wide) return;
    const { x, y, k } = camera, small = Math.min(wide, high);
    ink.setAttribute("viewBox", [x - wide / 2 / k, y - high / 2 / k, wide / k, high / k].map((v) => v.toFixed(3)).join(" "));
    // The closest place whose ring is in the middle of the screen comes up out of the drawing as it grows.
    near = undefined;
    for (const one of closer) if (one.host === view) {
      const [cx, cy] = px(one.centre), r = one.radius * scale * k, away = Math.hypot(cx - wide / 2, cy - high / 2), t = smooth(clamp((r / small - 0.24) / 0.12, 0, 1)) * smooth(clamp((1.15 - away / r) / 0.3, 0, 1));
      if (t > 0 && (!near || away / r < near.away)) near = { one, t, away: away / r };
    }
    if (near) {
      if (close.dataset.of !== near.one.id) drawClose(near.one);
      const [cx, cy] = near.one.centre;
      close.setAttribute("transform", `translate(${cx * scale} ${-cy * scale}) ${close.dataset.move}`);
    }
    close.style.opacity = near?.t ?? 0;
    close.style.display = near ? "" : "none";
    base.style.opacity = near ? 1 - 0.8 * near.t : 1;
    const inside = near?.t > 0.5;
    for (const pin of pins.children) {
      const one = closer.find((each) => each.id === pin.dataset.close), [cx, cy] = px(one.centre), off = cx < 0 || cy < 0 || cx > wide || cy > high || inside;
      pin.style.translate = `${cx.toFixed(1)}px ${cy.toFixed(1)}px`;
      pin.hidden = off;
    }
    out.hidden = !inside;
    if (inside && out.dataset.of !== near.one.id) { out.dataset.of = near.one.id; out.innerHTML = `${ICONS.back}<span>${esc(near.one.name)}</span>`; out.setAttribute("aria-label", `${near.one.name}. Back to the whole machine`); }
    stage.classList.toggle("in", !isHome());
    $('[data-zoom="less"]').disabled = $('[data-zoom="whole"]').disabled = isHome();
    label(inside);
    saved.soon();
  }
  /** Numbers down both edges, for the points in sight, each with a line to its point. They keep one size however close the camera is. */
  function label(inside) {
    const rows = { left: [], right: [] }, one = near?.one, list = [];
    if (inside) {
      const { centre: [cx, cy], radius, callouts } = one.drawn, grow = one.radius / radius;
      for (const each of callouts) list.push({ ...each, spot: px([one.centre[0] + (each.at[0] - cx) * grow, one.centre[1] + (each.at[1] - cy) * grow]) });
    } else for (const each of spots.callouts) list.push({ ...each, spot: px(each.at) });
    const seen = list.filter(({ spot: [x, y] }) => x > GUTTER - 14 && x < wide - GUTTER + 14 && y > 4 && y < high - 4), room = Math.floor((high - 2 * EDGE) / ROW) + 1;
    const middle = seen.map(({ spot }) => spot[0]).sort((a, b) => a - b)[Math.floor(seen.length / 2)];
    for (const each of seen) rows[each.spot[0] < middle || rows.right.length >= room ? "left" : "right"].push(each);
    notes.setAttribute("viewBox", `0 0 ${wide} ${high}`);
    notes.innerHTML = Object.entries(rows).map(([side, row]) => {
      row.sort((a, b) => a.spot[1] - b.spot[1]);
      const low = high - EDGE, places = [];
      row.forEach((each, i) => { places[i] = Math.max(clamp(each.spot[1], EDGE, low), i ? places[i - 1] + ROW : EDGE); });
      for (let i = row.length - 1; i >= 0; i--) places[i] = Math.min(places[i], low - (row.length - 1 - i) * ROW);
      const x = side === "left" ? 15 : wide - 15;
      return row.map(({ number, spot: [sx, sy] }, i) => {
        const far = Math.hypot(sx - x, sy - places[i]) || 1, on = number === picked, quiet = picked && !on;
        return `<g data-number="${number}" class="${on ? "on" : quiet ? "off" : ""}"><path d="M${x + (sx - x) * 11 / far} ${places[i] + (sy - places[i]) * 11 / far}L${sx} ${sy}" /><circle class="spot" cx="${sx}" cy="${sy}" r="2" /><circle class="ball" cx="${x}" cy="${places[i]}" r="11" /><text x="${x}" y="${places[i] + 4}">${number}</text><circle class="hit" cx="${x}" cy="${places[i]}" r="${ROW / 2}" /></g>`;
      }).join("");
    }).join("");
  }

  // ---- Parts

  const drawnBy = (root) => [...root.querySelectorAll(`[data-part-number~="${picked}"]`)];
  function mark(root) {
    const found = picked ? drawnBy(root) : [];
    for (const one of root.querySelectorAll(".on")) one.classList.remove("on");
    for (const one of found) one.classList.add("on");
    root.dataset.picked = found.length ? alone ? "alone" : "one" : "";
    return found;
  }
  /** Brings one part forward, and goes to where it is drawn when it is not in this view. */
  function pick(number, go = true) {
    const part = all.find((one) => one.number === number);
    picked = part ? number : 0;
    if (part && go && !numbersIn(id, viewAt(id, view, values)).has(number)) {
      const other = views.find((one) => numbersIn(id, viewAt(id, one.id, values)).has(number));
      const place = () => closeUps(id, values).find((one) => one.drawn.callouts.some((each) => each.number === number) || numbersIn(id, one.drawn.view, true).has(number));
      if (near?.t > 0.5 && drawnBy(close).length) { /* It is in the closer look that is open. */ }
      else if (other && !pieces.includes(part)) swap(other.id);
      else {
        // A machine in parts has no closer looks, so it is put together first.
        if (!place() && values.apart) { delete values.apart; turnTo(dial); }
        const to = place();
        if (to) { if (to.host !== view) swap(to.host, 0); else { draw(); look(); } fly(onto(closer.find((one) => one.id === to.id))); }
      }
    }
    if (!part) alone = false;
    $("#part").value = picked;
    const source = part?.source && citeOf(id, part.source);
    $("#picked").innerHTML = part ? `${esc(part.known.replace(/\.$/, ""))}. ${source ? source.link ? `<a href="${source.link}" target="_blank" rel="noopener">${esc(source.text)}</a>` : esc(source.text) : "Assumed."}` : "Pick a part to see what it does.";
    for (const button of main.querySelectorAll("[data-part-of]")) button.setAttribute("aria-pressed", Number(button.dataset.partOf) === picked);
    $("#focus").disabled = $("#alone").disabled = !part;
    $("#alone").setAttribute("aria-pressed", alone);
    mark(base);
    if (near) mark(close);
    look();
  }
  function focus() {
    const inside = near?.t > 0.5 && drawnBy(close).length, marks = drawnBy(inside ? close : base);
    if (!marks.length) return;
    // A part that is drawn in many places is shown in the first of them.
    const seen = stage.getBoundingClientRect(), boxes = marks.map((one) => one.getBoundingClientRect()), size = (box) => box.width * box.height, [largest] = boxes.toSorted((a, b) => size(b) - size(a));
    const box = boxes.reduce((a, b) => ({ left: Math.min(a.left, b.left), right: Math.max(a.right, b.right), top: Math.min(a.top, b.top), bottom: Math.max(a.bottom, b.bottom) }), largest);
    const fill = Math.min((wide - 2 * GUTTER) / Math.max(24, box.right - box.left), (high - 2 * EDGE) / Math.max(24, box.bottom - box.top)) * 0.8;
    const [x, y] = [(box.left + box.right) / 2 - seen.left - wide / 2, (box.top + box.bottom) / 2 - seen.top - high / 2];
    const k = clamp(camera.k * fill, home.k, home.k * 6);
    fly(k <= home.k * 1.01 ? home : { k, x: camera.x + x / camera.k, y: camera.y + y / camera.k });
  }

  // ---- Views and dials

  function swap(to, ms = 260) {
    view = to;
    const [x0, y0, x1, y1] = boundsOf(viewAt(id, view, {}));
    scale = 520 / Math.max(x1 - x0, y1 - y0);
    near = undefined;
    halt();
    for (const button of main.querySelectorAll("[data-view]")) button.setAttribute("aria-pressed", button.dataset.view === view);
    draw();
    home = frame();
    camera = home;
    mark(base);
    look();
    if (ms && !still.matches) ink.animate([{ opacity: 0 }, { opacity: 1 }], ms);
  }
  function turnTo(to) {
    dial = to;
    wheel.set({ ...to, loop: to.loop && topOf(to, { ...own, ...values }), value: at(to), text: words(to) });
    for (const button of main.querySelectorAll("[data-dial]")) button.setAttribute("aria-pressed", button.dataset.dial === dial.key);
    playIcon();
  }
  /** Takes hold of a dial. If it moves nothing in this view, the view that it moves takes its place. */
  function hold(to) {
    stop();
    turnTo(to);
    const where = movesIn(id, to);
    if (!where.includes(view)) { swap(where[0]); return; }
    const atHome = isHome();
    home = frame();
    if (atHome) fly(home, 420); else look();
  }
  let waiting = false;
  function redraw() {
    waiting = false;
    if (!stage.isConnected) return;
    draw(true);
    mark(base);
    look();
    rest.soon();
  }
  const soon = () => { if (!waiting) { waiting = true; requestAnimationFrame(redraw); } };
  /** What a dial says while it is turned. A hand on it stops a movement that plays, and a view that has lost the machine goes home. */
  function turned(value, taken) {
    if (taken) { stop(); if (!isHome() && !(near?.t > 0.5)) fly(home); if (!movesIn(id, dial).includes(view)) hold(dial); return; }
    values[dial.key] = value;
    soon();
  }
  function playIcon() {
    const play = $("#play"), says = playing ? "Stop" : `Play: ${dial.name}`;
    play.innerHTML = playing ? ICONS.pause : ICONS.play;
    play.setAttribute("aria-label", says); play.title = says;
  }
  function stop() { cancelAnimationFrame(playing); playing = undefined; playIcon(); }
  function play() {
    if (playing) { stop(); return; }
    turned(at(dial), true);
    const from = at(dial), top = topOf(dial, { ...own, ...values }), to = from > (dial.min + top) / 2 ? dial.min : top, ms = 1500 * Math.max(0.35, Math.abs(to - from) / (top - dial.min)), start = performance.now();
    if (still.matches && !dial.loop) { values[dial.key] = to; wheel.show(to); soon(); return; }
    const step = (time) => {
      if (!stage.isConnected) return;
      const gone = Math.max(0, time - start), t = Math.min(1, gone / ms);
      values[dial.key] = dial.loop ? (from + dial.pace * gone / 1000) % top : t === 1 ? to : from + (to - from) * smooth(t);
      wheel.show(values[dial.key]);
      redraw();
      if (dial.loop || t < 1) playing = requestAnimationFrame(step); else stop();
    };
    playing = requestAnimationFrame(step);
    playIcon();
  }

  // ---- What follows once things are at rest

  const rest = afterwards(() => {
    if (!stage.isConnected) return;
    if (coarse) { draw(); mark(base); look(); }
    const settings = given(), inside = near?.t > 0.5 ? near.one : undefined, detail = inside?.file ? inside.id : undefined, sheet = assetSheet(id, { settings }), { parts, sizes: table, notes: said, details } = sheet, annotated = $("#annotated").checked;
    const shown = sheet.figures.find((one) => one.placements.some((each) => each.name === view)) ?? sheet.figures[0], one = detail ? `${id}-detail-${detail}` : shown.id, more = detail && details.find((each) => each.id === one)?.note;
    $('[data-figure="take"] h2').textContent = `Take this view: ${detail ? inside.name.toLowerCase() : shown.title.replace(/\. Millimetres$/, "").replace(/^\w/, (first) => first.toLowerCase())}`;
    tools("take", one, (options) => assetDrawings(id, { annotated, settings, ...(detail && { detail }), ...options }).find((drawing) => drawing.id === one).svg);
    $("#parts").innerHTML = partList(parts);
    $("#sizes").innerHTML = table.map(([what, size]) => `<dt>${esc(what)}</dt><dd>${esc(size)}</dd>`).join("");
    $("#about").textContent = `${said.join(" ")}${more ? ` In the closer look: ${more[0].toLowerCase()}${more.slice(1)}` : ""} Illustrative, and not for construction. Sizes are assumed where no source is given.`;
    const options = { ...(detail && { detail }), ...(Object.keys(settings).length && { settings }), ...(!annotated && { annotated }) };
    code(`import { assetDrawings } from "processvg";

const drawings = assetDrawings("${id}"${Object.keys(options).length ? `, ${literal(options)}` : ""});
const { svg } = drawings.find(({ id }) => id === "${one}");`);
    saved.now();
  });
  const saved = afterwards(() => {
    if (!stage.isConnected) return;
    const turn = dials.find((one) => one.loop), inside = near?.t > 0.5 ? near.one.id : undefined;
    link = remember({ ...given(), ...(turn && at(turn) && !playing && { [turn.key]: Math.round(at(turn)) }), ...((inside || view !== views[0].id) && { view: inside ?? view }), ...(dial !== dials[0] && { dial: dial.key }), ...(picked && { part: picked }), ...(alone && { alone: 1 }) });
  });

  // ---- Hands on the stage

  const held = new Map();
  let grip, tapped;
  const mid = () => { const [a, b = a] = held.values(); return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, far: Math.hypot(a.x - b.x, a.y - b.y) }; };
  const here = ({ clientX, clientY }) => { const box = stage.getBoundingClientRect(); return { x: clientX - box.left, y: clientY - box.top }; };
  stage.addEventListener("pointerdown", (event) => {
    // A finger may land on one of the pins on its way to a pinch.
    if (event.button || event.target.closest(".out")) return;
    held.set(event.pointerId, here(event));
    grip = { ...mid(), moved: grip?.moved && held.size > 1, start: here(event) };
    if (held.size > 1) { grip.moved = true; for (const pointer of held.keys()) stage.setPointerCapture(pointer); }
  });
  stage.addEventListener("pointermove", (event) => {
    if (!held.has(event.pointerId)) return;
    held.set(event.pointerId, here(event));
    const to = mid(), first = !grip.moved;
    if (first && Math.hypot(to.x - grip.start.x, to.y - grip.start.y) < 7) return;
    if (first && isHome()) return;
    if (first) stage.setPointerCapture(event.pointerId);
    halt();
    const factor = held.size > 1 && grip.far > 10 ? to.far / grip.far : 1, k = clamp(camera.k * factor, home.k, most());
    // The point that was between the fingers stays between them.
    const [x, y] = [camera.x + (grip.x - wide / 2) / camera.k, camera.y + (grip.y - high / 2) / camera.k];
    put({ k, x: x - (to.x - wide / 2) / k, y: y - (to.y - high / 2) / k });
    grip = { ...to, moved: true, start: grip.start };
  });
  const letGo = (event) => {
    if (!held.delete(event.pointerId)) return;
    const tap = event.type === "pointerup" && !grip.moved && Math.hypot(here(event).x - grip.start.x, here(event).y - grip.start.y) < 7;
    if (held.size) { grip = { ...mid(), moved: true, start: grip.start }; return; }
    if (!tap || event.target.closest?.("button")) return;
    const spot = here(event), time = performance.now();
    if (tapped && time - tapped.time < 320 && Math.hypot(spot.x - tapped.x, spot.y - tapped.y) < 24) {
      // The second of two taps zooms, and what the first one picked is put back.
      pick(tapped.before, false);
      tapped = undefined;
      if (isHome()) zoomAt(3, spot.x, spot.y, 420); else fly(home);
      return;
    }
    tapped = { ...spot, time, before: picked };
    const number = Number(event.target.closest?.("[data-number]")?.dataset.number) || partAt(event);
    pick(number === picked ? 0 : number, false);
  };
  stage.addEventListener("pointerup", letGo);
  stage.addEventListener("pointercancel", letGo);
  // Parts lie inside each other, so the smallest one under the finger is the one that is meant.
  function partAt({ clientX, clientY }) {
    const size = (one) => { const { width, height } = one.getBoundingClientRect(); return width * height; }, root = near?.t > 0.5 ? close : base;
    // A finger is wider than a line, so what is close by counts when nothing is under it.
    for (const reach of [0, 7, 13]) {
      const found = new Set((reach ? [[1, 0], [0, 1], [-1, 0], [0, -1], [0.7, 0.7], [-0.7, 0.7], [-0.7, -0.7], [0.7, -0.7]] : [[0, 0]]).flatMap(([x, y]) => document.elementsFromPoint(clientX + x * reach, clientY + y * reach)));
      const [one] = [...found].filter((each) => each.dataset.partNumber && root.contains(each)).sort((a, b) => size(a) - size(b));
      if (one) return Number.parseInt(one.dataset.partNumber, 10);
    }
    return 0;
  }
  // Two fingers are for the drawing. Without this, some browsers would zoom the page with it.
  for (const type of ["touchstart", "touchmove"]) stage.addEventListener(type, (event) => { if (event.touches.length > 1 && event.cancelable) event.preventDefault(); }, { passive: false });
  // A trackpad's pinch comes as a wheel with Ctrl. A plain wheel scrolls the page.
  stage.addEventListener("wheel", (event) => { if (!event.ctrlKey && !event.metaKey) return; event.preventDefault(); const { x, y } = here(event); zoomAt(Math.exp(-event.deltaY * (event.deltaMode ? 0.05 : 0.01)), x, y); }, { passive: false });

  pins.onclick = (event) => { const key = event.target.closest("[data-close]")?.dataset.close; if (key) { fly(onto(closer.find((one) => one.id === key))); out.focus({ preventScroll: true }); } };
  out.onclick = () => fly(home);
  $(".lens").onclick = (event) => { const what = event.target.closest("[data-zoom]")?.dataset.zoom; if (what === "whole") fly(home); else if (what) zoomAt(what === "more" ? 1.8 : 1 / 1.8, wide / 2, high / 2, 280); };
  $(".swap").onclick = (event) => { const to = event.target.closest("[data-view]")?.dataset.view; if (!to) return; stop(); if (to === view) { fly(home); return; } swap(to); pick(picked, false); rest.soon(); };
  $(".chips").onclick = (event) => { const key = event.target.closest("[data-dial]")?.dataset.dial; if (key) hold(dials.find((one) => one.key === key)); };
  $("#play").onclick = play;
  $("#part").onchange = (event) => pick(Number(event.target.value));
  $(".part").addEventListener("click", (event) => { const by = Number(event.target.closest("[data-step]")?.dataset.step); if (by) pick((picked + by + all.length + 1) % (all.length + 1)); });
  $(".index").onclick = (event) => { const number = Number(event.target.closest("[data-part-of]")?.dataset.partOf); if (number) pick(number === picked ? 0 : number); };
  $("#focus").onclick = focus;
  $("#alone").onclick = () => { alone = !alone; pick(picked, false); };
  $("#annotated").onchange = () => rest.now();
  $("#link").onclick = () => { saved.now(); copy(link, "Link"); };
  $("#reset").onclick = () => { stop(); for (const key of Object.keys(values)) delete values[key]; turnTo(dials[0]); swap(views[0].id); pick(0); rest.now(); };

  // ---- As the address says

  const asks = wanted.get("view"), place = closeUps(id, values).find((one) => one.id === asks), part = Number(wanted.get("part")) || 0;
  let begun = false;
  turnTo(dials.find((one) => one.key === wanted.get("dial")) ?? dials[0]);
  new ResizeObserver(() => {
    const box = stage.getBoundingClientRect();
    if (!box.width || !box.height || box.width === wide && box.height === high) return;
    const inside = near?.t > 0.5 ? near.one.id : undefined, atHome = !camera || isHome();
    [wide, high] = [box.width, box.height];
    if (!begun) {
      begun = true;
      swap(place?.host ?? (views.some((one) => one.id === asks) ? asks : views[0].id), 0);
      alone = wanted.get("alone") === "1";
      pick(all.some((one) => one.number === part) ? part : 0, !place);
      if (place) put(onto(closer.find((one) => one.id === place.id)));
      rest.now();
      return;
    }
    home = frame();
    if (inside) put(onto(closer.find((one) => one.id === inside))); else if (atHome) put(home); else put(camera);
  }).observe(stage);
  rig.dataset.ready = EQUIPMENT_DETAILS[id].length ? "close" : "";
}
