// Opens the gallery in headless Chromium and works every machine by hand: turns each dial from end to end in each view, pinches, taps, zooms in
// to every closer look, and goes through the references. It checks that a dial never changes the drawing's scale or takes it off the stage.
//   node scripts/check-lab.mjs [page, lab/ unless given] [folder for screenshots]
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, resolve, sep } from "node:path";
import { EQUIPMENT } from "../src/index.mjs";

const root = resolve(import.meta.dirname, ".."), folder = process.argv[2] ?? "lab/", shots = process.argv[3], TYPES = { ".html": "text/html", ".css": "text/css", ".mjs": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
if (shots) mkdirSync(shots, { recursive: true });
const server = createServer((request, answer) => {
  const path = decodeURIComponent(new URL(request.url, "http://x").pathname).slice(1), file = resolve(root, path.endsWith("/") || !path ? `${path}index.html` : path);
  try { if (!file.startsWith(root + sep)) throw new Error("outside"); answer.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file)); } catch { answer.writeHead(404).end(); }
});
await new Promise((done) => { server.listen(0, "127.0.0.1", done); });
const site = `http://127.0.0.1:${server.address().port}/${folder}`, profile = mkdtempSync(join(tmpdir(), "processvg-lab-"));
const chrome = spawn(process.env.CHROMIUM ?? "chromium", ["--headless", "--disable-gpu", "--no-sandbox", "--hide-scrollbars", "--disable-renderer-backgrounding", "--disable-background-timer-throttling", "--disable-backgrounding-occluded-windows", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const problems = [], names = new Map(), waiting = new Map();
const end = () => new Promise((done) => { chrome.once("exit", done); chrome.kill("SIGKILL"); }).then(() => { server.close(); rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); });
const late = setTimeout(async () => { console.error("The check took too long"); await end(); process.exit(1); }, 75000);
const socket = new WebSocket(await new Promise((done, fail) => { let text = ""; chrome.on("error", fail); chrome.stderr.on("data", (more) => { text += more; const found = text.match(/ws:\/\/\S+/); if (found) done(found[0]); }); }));
await new Promise((done) => { socket.onopen = done; });
let serial = 0;
socket.onmessage = ({ data }) => {
  const { id, result, error, method, params, sessionId } = JSON.parse(data);
  if (id) { const { done, fail } = waiting.get(id); waiting.delete(id); if (error) fail(new Error(error.message)); else done(result); }
  if (method === "Runtime.exceptionThrown") problems.push(`${names.get(sessionId)}: ${params.exceptionDetails.exception?.description ?? params.exceptionDetails.text}`);
  if (method === "Network.responseReceived" && params.response.status >= 400) problems.push(`${names.get(sessionId)}: ${params.response.status} ${params.response.url}`);
};
const call = (method, params = {}, sessionId) => new Promise((done, fail) => { const id = ++serial; waiting.set(id, { done, fail }); socket.send(JSON.stringify({ id, method, params, sessionId })); });
const sleep = (ms) => new Promise((done) => { setTimeout(done, ms); });

async function open(name, hash, ready, { width = 390, height = 760, touch = true } = {}) {
  const { targetId } = await call("Target.createTarget", { url: "about:blank", newWindow: true }), { sessionId } = await call("Target.attachToTarget", { targetId, flatten: true }), send = (method, params) => call(method, params, sessionId);
  names.set(sessionId, name);
  await Promise.all([send("Page.enable"), send("Runtime.enable"), send("Network.enable"), send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 2, mobile: touch }), send("Emulation.setTouchEmulationEnabled", { enabled: touch }), send("Emulation.setFocusEmulationEnabled", { enabled: true })]);
  const run = async (expression) => { const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }); if (exceptionDetails) throw new Error(`${name}: ${exceptionDetails.exception?.description}`); return result.value; };
  const until = async (test, what) => { for (let i = 0; i < 100; i++) { if (await run(`Boolean(${test})`).catch(() => false)) return true; await sleep(60); } problems.push(`${name}: ${what ?? test} did not come`); return false; };
  await send("Page.navigate", { url: site + hash });
  await until(`document.querySelector(${JSON.stringify(ready)})`);
  await sleep(250);
  return { run, until, name, touch: (type, points) => send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) }),
    async shot(as) { if (shots) writeFileSync(join(shots, `${as}.png`), Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64")); },
    close: () => call("Target.closeTarget", { targetId }) };
}
const expect = (page, ok, what) => { if (!ok) problems.push(`${page.name}: ${what}`); };

// Every dial, in every view, from end to end. `k` is the scale: how many px one unit of the drawing is.
const DIALS = `(async () => { const out = [], $ = (s) => document.querySelector(s), all = (s) => [...document.querySelectorAll(s)], frame = () => new Promise((d) => requestAnimationFrame(() => requestAnimationFrame(d))), settle = async () => { for (let same = 0, last, i = 0; same < 3 && i < 120; i++) { await frame(); const now = $(".ink").getAttribute("viewBox"); same = now === last ? same + 1 : 0; last = now; } };
  const stage = $(".stage"), wheel = $(".dial"), ink = $(".ink"), k = () => stage.clientWidth / ink.viewBox.baseVal.width, key = (name) => wheel.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true }));
  if (document.documentElement.scrollWidth > innerWidth) out.push("the page spills over sideways");
  const swap = $(".swap"); if (swap.scrollWidth > swap.clientWidth + 1) out.push("the names of the views do not fit");
  for (const [what, one] of [["dial", wheel], ["play", $("#play")]]) if (one.getBoundingClientRect().bottom > innerHeight + 1) out.push(what + " is under the fold");
  let turned = 0;
  for (const view of all("[data-view]")) for (const chip of all("[data-dial]")) {
    view.click(); chip.click(); await settle();
    if (view.getAttribute("aria-pressed") !== "true") continue;
    const name = view.textContent + ", " + chip.textContent, before = k(), start = $(".base").innerHTML; let changed = false; turned++;
    key("Home");
    for (let i = 0; i <= 10; i++) { await frame();
      const box = $(".base").getBoundingClientRect(), on = stage.getBoundingClientRect();
      if (box.left < on.left || box.right > on.right || box.top < on.top - 1 || box.bottom > on.bottom + 1) { out.push(name + ": leaves the stage at " + wheel.getAttribute("aria-valuetext") + " " + [box.left - on.left, on.right - box.right, box.top - on.top, on.bottom - box.bottom].map(Math.round)); break; }
      if (Math.abs(k() / before - 1) > 0.001) { out.push(name + ": changes scale at " + wheel.getAttribute("aria-valuetext")); break; }
      if ($(".base").innerHTML !== start) changed = true;
      if (/NaN|undefined/.test($(".base").innerHTML)) { out.push(name + ": draws NaN"); break; }
      key("PageUp"); }
    if (!changed) out.push(name + ": changes nothing");
    $("#reset").click(); await frame(); }
  if (!turned) out.push("no dial was turned");
  return out; })()`;
const LOOKS = `(async () => { const out = [], $ = (s) => document.querySelector(s), frame = () => new Promise((d) => requestAnimationFrame(d)), settle = async () => { for (let same = 0, last, i = 0; same < 3 && i < 120; i++) { await frame(); const now = $(".ink").getAttribute("viewBox"); same = now === last ? same + 1 : 0; last = now; } }; $("#reset").click(); await settle();
  for (const key of [...document.querySelectorAll("[data-close]")].map((one) => one.dataset.close)) {
    $('[data-close="' + key + '"]').click(); await settle();
    if ($(".out").hidden || $(".close").dataset.of !== key || $(".close").style.opacity < 0.95) out.push(key + ": did not come up");
    $(".out").click(); await settle();
    if (!$(".out").hidden || $(".close").style.display !== "none") out.push(key + ": did not go back"); }
  for (const option of [...$("#part").options].slice(1)) { $("#part").value = option.value; $("#part").onchange({ target: $("#part") }); await frame(); }
  $("#part").value = 0; $("#part").onchange({ target: $("#part") });
  return out; })()`;

async function hands() {
  const page = await open("touch", "#/machines/pump-submersible", ".stage .base path"), { run, touch } = page;
  const k = () => run(`document.querySelector(".stage").clientWidth / document.querySelector(".ink").viewBox.baseVal.width`), box = await run(`(() => { const b = document.querySelector(".stage").getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; })()`);
  const [cx, cy] = [box[0] + box[2] / 2, box[1] + box[3] / 2], home = await k();
  const pinch = async (from, to) => { await touch("touchStart", [[cx - from, cy], [cx + from, cy]]); for (let i = 1; i <= 8; i++) { const far = from + (to - from) * i / 8; await touch("touchMove", [[cx - far, cy], [cx + far, cy]]); } await touch("touchEnd", []); await sleep(80); };
  await pinch(30, 150);
  expect(page, await k() > home * 2, "a pinch does not zoom in");
  const before = await run(`document.querySelector(".ink").getAttribute("viewBox")`);
  await touch("touchStart", [[cx, cy]]); for (let i = 1; i < 6; i++) await touch("touchMove", [[cx + i * 10, cy + i * 6]]); await touch("touchEnd", []);
  expect(page, before !== await run(`document.querySelector(".ink").getAttribute("viewBox")`), "a finger does not move the drawing");
  await pinch(160, 20);
  expect(page, Math.abs(await k() / home - 1) < 0.02, "pinching out does not go home");
  const tap = async (x, y) => { await touch("touchStart", [[x, y]]); await touch("touchEnd", []); };
  const spot = await run(`(() => { const b = document.querySelector('[data-number="5"] .hit').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })()`);
  await tap(...spot); await sleep(400);
  expect(page, await run(`document.querySelector("#part").value`) === "5", "a tap on a number does not pick its part");
  await run(`document.querySelector("#alone").click()`);
  expect(page, await run(`document.querySelector(".base").dataset.picked`) === "alone", "a part is not isolated");
  await run(`document.querySelector("#focus").click()`); await sleep(750);
  expect(page, await k() > home * 1.3, "Zoom to does not zoom");
  await run(`document.querySelector("#reset").click()`); await sleep(100);
  // The dial under a thumb, all the way to its end.
  const [dx, dy] = await run(`(() => { const b = document.querySelector(".dial").getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })()`);
  await touch("touchStart", [[dx - 120, dy]]); for (let i = 1; i <= 12; i++) await touch("touchMove", [[dx - 120 + i * 22, dy]]); await touch("touchEnd", []); await sleep(400);
  expect(page, Number(await run(`document.querySelector(".dial").getAttribute("aria-valuenow")`)) === 100, "the dial does not follow a thumb");
  await page.until("/apart=100/.test(location.hash)", "the dial in the address");
  await page.shot("apart");
  await run(`document.querySelector("#play").click()`); await sleep(1900);
  expect(page, await run(`document.querySelector(".dial").getAttribute("aria-valuenow")`) === "0", "Play does not go back");
  await run(`document.querySelector("#play").click(); document.querySelector('[data-view="plan"]').click()`); await sleep(300);
  expect(page, await run(`document.querySelector("#play").getAttribute("aria-label")`) !== "Stop", "another view does not stop what plays");
  await page.close();
  const back = await open("address", "#/machines/pump-submersible?view=seals&part=21&alone=1", ".stage .base path");
  expect(back, await run2(back, `document.querySelector(".close").dataset.of === "seals" && document.querySelector("#part").value === "21" && document.querySelector(".close").dataset.picked === "alone"`), "an address does not bring its closer look back");
  await back.shot("seals");
  await back.close();
}
const run2 = (page, expression) => page.run(expression);

async function references() {
  const page = await open("references", "#/references", ".plate svg"), { run } = page;
  expect(page, await run(`document.querySelectorAll(".plate").length`) === Object.keys(EQUIPMENT).length, "a machine is missing");
  expect(page, await run(`document.documentElement.scrollWidth <= innerWidth`), "the page spills over sideways");
  await run(`document.querySelector('[data-lights]:not(:disabled)').click()`);
  expect(page, await run(`document.querySelectorAll(".plate svg .on").length > 0`), "a source lights nothing");
  await page.shot("references");
  await run(`document.querySelector('[data-only="WS-2024-B"]').click()`);
  expect(page, await run(`[...document.querySelectorAll(".plate")].filter((one) => !one.hidden).map((one) => one.id).join()`) === "plate-pressure-sand-filter", "a source does not choose its machines");
  await page.close();
  const list = await open("list", "", ".cards svg");
  await list.run(`document.querySelector('a[href="#/structures/sbr-basin"]').click()`); await list.until(`document.querySelector(".bench .ink svg")`);
  await list.run(`location.hash = "#/drawings/inlet-works"`); await list.until(`document.querySelector(".art svg text")`, "a scene from the site's folder");
  await list.run(`location.hash = "#/references/belt-press"`); await list.until(`Math.abs(document.querySelector("#plate-belt-press").getBoundingClientRect().top - 64) < 12`, "the plate that the address names");
  await list.close();
}

async function machine(id) {
  const [page, wide] = await Promise.all([open(id, `#/machines/${id}`, ".stage .base path"), open(`${id}, wide`, `#/machines/${id}`, ".stage .base path", { width: 1366, height: 800, touch: false })]);
  await page.shot(id);
  const found = await Promise.all([page.run(DIALS), wide.run(LOOKS)]);
  problems.push(...found[0].map((one) => `${id}: ${one}`), ...found[1].map((one) => `${id}: ${one}`));
  await Promise.all([page.close(), wide.close()]);
}
// A few at a time: more would slow each other down, and the machine they run on.
const jobs = [hands, references, ...Object.keys(EQUIPMENT).map((id) => () => machine(id))];
const work = async () => { for (let job = jobs.shift(); job; job = jobs.shift()) await job().catch((error) => problems.push(String(error))); };
await Promise.all(Array.from({ length: 6 }, work));
clearTimeout(late);
await end();
console.log(problems.length ? problems.join("\n") : `Every machine keeps its size and stays on the stage, and every closer look opens (${folder}).`);
process.exit(problems.length ? 1 : 0);
