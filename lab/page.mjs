// What the pages of the gallery share: drawings put in a page, taken out of it as files, and written down in its address.
import { esc } from "../src/index.mjs";

export const $ = (selector, root = document) => root.querySelector(selector);
export const main = $("#main"), REPO = "https://github.com/itama8/processvg/blob/main/";
/** The top of the site, from the gallery's own folder. */
export const ROOT = new URL("../", import.meta.url);

/** An SVG for this page: its ink comes from the page, and its IDs are its own even when it is shown twice. */
let serial = 0;
export function here(svg, crop) {
  const n = ++serial;
  let out = svg.replace(/<style>[\s\S]*?<\/style>/, "").replace("<svg ", '<svg data-host-ink="" ').replace(/\bid="([^"]+)"/g, `id="$1-${n}"`)
    .replace(/url\(#([^)]+)\)/g, `url(#$1-${n})`).replace(/aria-(labelledby|describedby)="([^"]+)"/g, `aria-$1="$2-${n}"`).replace(/ width="[\d.]+" height="[\d.]+" role/, " role");
  if (crop) out = out.replace(/viewBox="[^"]+"/, `viewBox="${crop}"`);
  return out;
}
const sheet = document.createElement("style");
sheet.textContent = ".art svg :is(path,circle,rect,line,polyline,polygon,ellipse){vector-effect:non-scaling-stroke}";
document.head.append(sheet);
export const quietly = (svg) => svg.replace('role="img"', 'aria-hidden="true"').replace(/ aria-(labelledby|describedby)="[^"]+"/g, "").replace(/<title[\s\S]*?<\/title>|<desc[\s\S]*?<\/desc>/g, "");
/** Crops the drawings under an element to what is drawn in them. With `wide` only the height is cropped, so text keeps one size. */
export function fit(root, pad = 4, wide = false) {
  for (const svg of root.querySelectorAll("svg[data-fit]")) {
    const { x, y, width, height } = svg.getBBox();
    if (width && height) svg.setAttribute("viewBox", (wide ? [0, y - pad, 560, height + 2 * pad] : [x - pad, y - pad, width + 2 * pad, height + 2 * pad]).map((v) => v.toFixed(2)).join(" "));
  }
}
export const fitted = (svg) => svg.replace("<svg ", '<svg data-fit="" ');

// ---- Taking a drawing away

let hush;
export function say(text) { const box = $("#said"); box.textContent = text; box.classList.add("on"); clearTimeout(hush); hush = setTimeout(() => box.classList.remove("on"), 1800); }
export async function copy(text, what) {
  try { await navigator.clipboard.writeText(text); say(`${what} copied`); } catch { say("The browser did not allow copying. Download it instead."); }
}
export function save(blob, name) {
  const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
/** Black on white, for documents that take no SVG. Its lines grow with it, or they would be hairlines. */
export async function png(svg, name) {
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
export const TOOLS = `<div class="tools"><button type="button" data-do="copy">Copy<span> SVG</span></button><button type="button" data-do="svg"><span>Download </span>SVG</button><button type="button" data-do="png"><span>Download </span>PNG</button></div>`;
export const figure = (name, title, kind = "") => `<figure class="figure ${kind}" data-figure="${name}"><figcaption><h2>${esc(title)}</h2>${TOOLS}</figcaption><div class="art"></div></figure>`;
/** Joins a figure's buttons to its drawing. `source({ profile })` answers the SVG as it is at that moment. */
export function tools(name, file, source) {
  const root = $(`[data-figure="${name}"]`);
  for (const button of root.querySelectorAll("[data-do]")) button.setAttribute("aria-label", `${button.textContent}: ${$("h2", root).textContent}`);
  root.onclick = async (event) => {
    const what = event.target.closest("[data-do]")?.dataset.do;
    if (what === "copy") copy(await source({}), "SVG");
    if (what === "svg") save(new Blob([await source({})], { type: "image/svg+xml" }), `${file}.svg`);
    if (what === "png") png(await source({ profile: "print" }), file);
  };
}
export const codeBlock = `<section><h2>Code</h2><pre id="code" tabindex="0"></pre><button type="button" id="copycode">Copy code</button></section>`;
export function code(text) { $("#code").textContent = text; $("#copycode").onclick = () => copy(text, "Code"); }
export const literal = (value) => JSON.stringify(value).replace(/"(\w+)":/g, " $1: ").replace(/,(?= )/g, ",").replace(/}/g, " }").replace(/\{ +}/g, "{}");
export const cite = (source) => source ? `<small>${esc(source)}</small>` : "";
export const partList = (parts) => `<ol class="parts">${parts.map(({ number, name, known, source }) => `<li><span class="n">${number}</span><span>${esc(name)}<small>${esc(known)}</small>${cite(source)}</span></li>`).join("")}</ol>`;
export const page = (name, about, figures, side, below = "") => { main.innerHTML = `<a class="back" href="#/">All drawings</a><div class="detail"><div><h1>${esc(name)}</h1><p>${esc(about)}</p>${figures}</div><aside>${side}</aside>${below && `<div class="below">${below}</div>`}</div>`; };

/** A slider with its name and its value. An upright one stands beside a drawing where there is room for that. */
export const slider = ({ key, text, min, max, step, upright }) => `<label class="slider ${key}${upright ? " upright" : ""}"><span>${text}</span><input type="range" data-slide="${key}" min="${min}" max="${max}" step="${step}"><output data-out="${key}"></output></label>`;
/** Crops each view to what is in it, and to `more` points round it. A crop only grows, so a drawing does not jump about while it is changed. */
export function framer() {
  const frames = {};
  return (view, svg, more = []) => {
    const { x, y, width, height } = svg.getBBox(), old = frames[view] ?? [Infinity, Infinity, -Infinity, -Infinity], all = [[x, y], [x + width, y + height], ...more];
    const [x1, y1, x2, y2] = frames[view] = [0, 1].map((k) => Math.min(old[k], ...all.map((at) => at[k] - 6))).concat([0, 1].map((k) => Math.max(old[k + 2], ...all.map((at) => at[k] + 6))));
    svg.setAttribute("viewBox", [x1, y1, x2 - x1, y2 - y1].map((v) => v.toFixed(2)).join(" "));
  };
}

/** Does the slow part of a change, such as the lists and the code under a drawing, once the reader stops moving things. */
export function afterwards(work) {
  let timer;
  return { now() { clearTimeout(timer); work(); }, soon() { clearTimeout(timer); timer = setTimeout(work, 150); } };
}

/** Keeps what was changed in the address, so that the page can be sent to someone or come back to. */
export const asked = () => new URLSearchParams(location.hash.split("?")[1] ?? "");
let later;
export function remember(changed) {
  clearTimeout(later);
  const path = location.hash.split("?")[0], query = new URLSearchParams(changed).toString();
  later = setTimeout(() => { if (location.hash.split("?")[0] === path) history.replaceState(null, "", path + (query && `?${query}`)); }, 250);
  return location.href.split("#")[0] + path + (query && `?${query}`);
}
/** A number from the address, on the slider's own steps and between its ends, or nothing. */
export const between = (text, min, max, step) => text === null || text === "" || !Number.isFinite(Number(text)) ? undefined : Math.min(max, Math.max(min, Number((min + Math.round((Number(text) - min) / step) * step).toFixed(4))));
