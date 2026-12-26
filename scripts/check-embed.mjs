// Opens dist/explorer.html in headless Chromium with no network, at phone and desktop widths, light and dark. It works the controls, and
// checks that nothing is asked for, spills over, is cut off or is too small to read, and that drawings match Node's byte for byte.
//   node scripts/check-embed.mjs [folder for screenshots]
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as P from "../src/index.mjs";

const page = new URL("../dist/explorer.html", import.meta.url).href, shots = process.argv[2], profile = mkdtempSync(join(tmpdir(), "processvg-"));
if (shots) mkdirSync(shots, { recursive: true });
const chrome = spawn(process.env.CHROMIUM ?? "chromium", ["--headless", "--disable-gpu", "--no-sandbox", "--hide-scrollbars", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--host-resolver-rules=MAP * ~NOTFOUND", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const stop = setTimeout(() => { console.error("Chromium took too long"); chrome.kill("SIGKILL"); process.exit(1); }, 40000);
const endpoint = await new Promise((done, fail) => { let text = ""; chrome.on("error", fail); chrome.stderr.on("data", (more) => { text += more; const found = text.match(/ws:\/\/\S+/); if (found) done(found[0]); }); });
const socket = new WebSocket(endpoint), waiting = new Map();
await new Promise((done) => { socket.onopen = done; });
let serial = 0;
const problems = [], requests = new Set(), sessions = new Map();
socket.onmessage = ({ data }) => {
  const { id, result, error, method, params, sessionId } = JSON.parse(data);
  if (id && waiting.has(id)) { const { done, fail } = waiting.get(id); waiting.delete(id); if (error) fail(new Error(error.message)); else done(result); }
  if (method === "Network.requestWillBeSent" && params.request.url !== page) requests.add(params.request.url);
  if (method === "Runtime.exceptionThrown") problems.push(`${sessions.get(sessionId)}: ${params.exceptionDetails.exception?.description ?? params.exceptionDetails.text}`);
};
const call = (method, params = {}, sessionId) => new Promise((done, fail) => { const own = ++serial, late = setTimeout(() => fail(new Error(`${sessions.get(sessionId) ?? "browser"}: ${method} did not answer`)), 10000);
  const settled = (then) => (value) => { clearTimeout(late); then(value); };
  waiting.set(own, { done: settled(done), fail: settled(fail) }); socket.send(JSON.stringify({ id: own, method, params, sessionId })); });

const CHECK = `(() => { const out = [], wide = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > wide) out.push("spills over sideways: " + document.documentElement.scrollWidth);
  for (const svg of document.querySelectorAll("#pv svg")) { const box = svg.getBoundingClientRect(), name = svg.querySelector("title").textContent;
    if (box.width < 100 || box.right > wide + 1) out.push(name + " does not fit");
    for (const mark of svg.querySelectorAll("text,path,circle")) { const b = mark.getBoundingClientRect();
      if (b.left < box.left - 1.5 || b.right > box.right + 1.5 || b.top < box.top - 1.5 || b.bottom > box.bottom + 1.5) { out.push(name + ": cut off " + mark.outerHTML.slice(0, 120)); break; } }
    const words = [...svg.querySelectorAll("text")].map((one) => [one, one.getBoundingClientRect()]);
    for (const [one] of words) { const px = 10 * box.width / svg.viewBox.baseVal.width; if (px < 11.5) { out.push(name + ": text is " + px.toFixed(1) + " px"); break; } }
    words.forEach(([one, a], i) => words.slice(i + 1).forEach(([two, b]) => { if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 3 && b.top < a.bottom - 3) out.push(name + ": " + one.textContent + " lies on " + two.textContent); })); }
  for (const one of document.querySelectorAll("#pv button, #pv select, #pv input")) { if (one.offsetParent && one.getBoundingClientRect().height < 36) out.push("small control " + one.outerHTML.slice(0, 80)); if (one.offsetParent && one.tagName === "INPUT" && !one.labels.length) out.push("no label"); }
  return out; })()`;
const click = (selector) => `document.querySelector('${selector}').click()`;
const slide = (name, value) => `(() => { const one = document.querySelector('[data-in="${name}"]'); one.value = ${value}; one.dispatchEvent(new Event("input")); })()`;
const pick = (id, value) => `(() => { const one = document.getElementById("${id}"); one.value = "${value}"; one.onchange(); })()`;
const says = (pattern) => `${pattern}.test(document.querySelector(".problem").textContent) ? [] : ["problem line says: " + document.querySelector(".problem").textContent]`;
const drawing = `document.querySelector("#pv svg").outerHTML`;
const STEPS = [
  ["well", []],
  ["well-moved", [slide("length", 12), slide("A-A", 1.5), slide("B-B", 4)], says("/^$/")],
  ["well-refused", [slide("pumps", 6), slide("width", 3)], says("/Pumps do not fit.*still shown/")],
  ["sbr", [click('[data-page="sbr"]')]],
  ["sbr-low", [slide("level", 103.4)], says("/^$/")],
  ["sbr-swing", [slide("level", 104.6), click('[data-decanter="decanter-swing-arm"]')], says("/^$/")],
  ["sbr-refused", [slide("arm", 0.5)], says("/arm is too short.*still shown/i")],
  ["pump", [click('[data-page="machine"]')], `document.querySelectorAll('#pv [data-part="impeller"][stroke="#d9541e"]').length > 5 ? [] : ["the impeller is not lit"]`],
  ["pump-elevation", [pick("pv-view", "elevation")]],
  ...["diffuser-disc", "mixer-top-entry", "decanter-floating"].map((id) => [id, [pick("pv-machine", id)]]),
];
const model = P.createStructureModel("raw-sewage-wet-well", { construction: true });
const same = [["compactView('pump-submersible',{labels:true})", P.compactView("pump-submersible", { labels: true })], ["compactView(ProcessVG.createStructureModel('raw-sewage-wet-well',{construction:true}),{cut:'B-B'})", P.compactView(model, { cut: "B-B" })], ["structureSchema('sbr-basin')", P.structureSchema("sbr-basin")]];

async function look(width, scheme) {
  const { targetId } = await call("Target.createTarget", { url: "about:blank" }), { sessionId } = await call("Target.attachToTarget", { targetId, flatten: true }), name = `${width}-${scheme}`;
  sessions.set(sessionId, name);
  const run = async (expression) => { const { result, exceptionDetails } = await call("Runtime.evaluate", { expression, returnByValue: true }, sessionId); if (exceptionDetails) problems.push(`${name}: ${exceptionDetails.exception?.description}`); return result.value; };
  await Promise.all(["Runtime.enable", "Network.enable", "Page.enable"].map((method) => call(method, {}, sessionId)));
  await call("Emulation.setDeviceMetricsOverride", { width, height: 800, deviceScaleFactor: 1, mobile: width < 600 }, sessionId);
  await call("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: scheme }] }, sessionId);
  await call("Page.navigate", { url: page }, sessionId);
  for (let i = 0; i < 200 && !(await run(`document.readyState === "complete" && Boolean(document.querySelector("#pv svg"))`)); i++) await new Promise((done) => setTimeout(done, 25));
  let before;
  for (const [step, actions, expect] of STEPS) {
    before = await run(drawing);
    for (const action of actions) await run(action);
    problems.push(...[...await run(CHECK) ?? ["no answer"], ...expect ? await run(expect) ?? [] : []].map((what) => `${name} ${step}: ${what}`));
    if (/moved|low|swing/.test(step) && await run(drawing) === before) problems.push(`${name} ${step}: nothing was redrawn`);
    if (shots) { const { data } = await call("Page.captureScreenshot", { format: "png", captureBeyondViewport: true }, sessionId); writeFileSync(join(shots, `${step}-${name}.png`), Buffer.from(data, "base64")); }
  }
  for (const [code, wanted] of same) if (await run(`JSON.stringify(ProcessVG.${code})`) !== JSON.stringify(wanted)) problems.push(`${name}: ${code} is not what Node makes`);
  await call("Target.closeTarget", { targetId });
}
try {
  // One page at a time: a page in the background may not be painted, and then a screenshot of it never comes.
  for (const width of [320, 375, 1100]) for (const scheme of ["light", "dark"]) await look(width, scheme);
} finally { clearTimeout(stop); chrome.kill(); await new Promise((done) => { if (chrome.exitCode !== null || chrome.signalCode) done(); else chrome.once("exit", done); }); rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); }
if (requests.size) problems.push(`Asked for: ${[...requests].join(", ")}`);
console.log(problems.length ? problems.join("\n") : `ok: ${STEPS.length} steps at 320, 375 and 1100 px, light and dark, with no network and no requests`);
process.exit(problems.length ? 1 : 0);
