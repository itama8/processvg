// Measures how smoothly the gallery follows a finger, in headless Chromium. It is one file with no dependencies, so it also runs on a phone in Termux.
//   node scripts/bench-gallery.mjs [name=]<folder or URL> ...   one or more copies of the gallery, compared in turn. Without any: this repo
//     --rounds 2      how often each copy is measured. The copies take turns, so a phone that gets hot slows them all
//     --throttle 6    makes the processor this many times slower, to stand in for a phone on a laptop
//     --port 9222     uses a browser that is already open, such as Chrome on the phone through adb, in place of a headless one
//   node scripts/bench-gallery.mjs --serve [port]                lends this working copy to a phone on the same Wi-Fi: only the files git tracks
// docs/bench.md says how to set up a phone.
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { networkInterfaces, tmpdir } from "node:os";
import { extname, join, resolve, sep } from "node:path";
import { parseArgs } from "node:util";

const LIVE = "https://itama8.github.io/processvg/";
const CASES = [
  { name: "MBBR, drag A", page: "structures/mbbr-reactor", take: '[data-cut="A-A"]', way: [0, -1] },
  { name: "MBBR, drag B", page: "structures/mbbr-reactor", take: '[data-cut="B-B"]', way: [1, 0] },
  { name: "SBR basin, drag A", page: "structures/sbr-basin", take: '[data-cut="A-A"]', way: [0, -1] },
  { name: "MBBR, length slider", page: "structures/mbbr-reactor", take: '[data-slide="lengthM"]', way: [1, 0] },
  { name: "Submersible pump, slider", page: "machines/pump-submersible", take: "[data-slide]", way: [1, 0] },
];
const STEPS = 24, TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2" };

const { values: options, positionals } = parseArgs({ allowPositionals: true, options: { rounds: { type: "string", default: "2" }, throttle: { type: "string", default: "1" }, port: { type: "string" }, serve: { type: "boolean" } } });
const number = (name) => { const value = Number(options[name]); if (!(value >= 1)) { console.error(`--${name} takes a number from 1`); process.exit(1); } return value; };
const rounds = Math.round(number("rounds")), throttle = number("throttle");
const sleep = (ms) => new Promise((done) => { setTimeout(done, ms); });
const middle = (all, part = 0.5) => all.toSorted((a, b) => a - b)[Math.min(all.length - 1, Math.floor(all.length * part))];

/** Serves a folder. `only` is the set of paths that may be asked for. */
function serve(folder, { host = "127.0.0.1", port = 0, only } = {}) {
  const root = resolve(folder);
  const server = createServer((request, answer) => {
    try {
      const path = decodeURIComponent(new URL(request.url, "http://x").pathname).replace(/^\//, "") || "index.html", file = resolve(root, path);
      if (!file.startsWith(root + sep) || only && !only.has(path)) throw new Error("not served");
      const body = readFileSync(file);
      answer.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "cache-control": "no-store" }).end(body);
    } catch { answer.writeHead(404).end("Not found"); }
  });
  return new Promise((done, fail) => { server.on("error", fail).listen(port, host, () => done(server)); });
}

async function lend() {
  const folder = resolve(import.meta.dirname, ".."), port = Number(positionals[0] ?? 8000);
  const only = new Set(execFileSync("git", ["ls-files", "-z"], { cwd: folder, encoding: "utf8" }).split("\0").filter((path) => path && !path.startsWith("private/")));
  // This file is lent even before it is committed.
  only.add("scripts/bench-gallery.mjs");
  await serve(folder, { host: "0.0.0.0", port, only });
  const at = Object.entries(networkInterfaces()).filter(([name]) => !/^(docker|br-|veth|virbr)/.test(name)).flatMap(([, all]) => all).filter(({ family, internal }) => family === "IPv4" && !internal).map(({ address }) => address);
  for (const address of at) console.log(`On the phone, in Termux:\n\n  curl -fO http://${address}:${port}/scripts/bench-gallery.mjs\n  node bench-gallery.mjs live=${LIVE} laptop=http://${address}:${port}/\n\nOr look at it in the phone's browser: http://${address}:${port}/\n`);
  console.log("Anyone on this network can read the files that git tracks here until you press Ctrl+C.");
}

/** A headless browser, or the one that listens at `--port`. Answers the address of its tools and how to close it. */
async function browser() {
  if (options.port) return { at: `http://127.0.0.1:${options.port}`, close() {} };
  const profile = mkdtempSync(join(tmpdir(), "processvg-bench-")), names = process.env.CHROMIUM ? [process.env.CHROMIUM] : ["headless_shell", "chromium-browser", "chromium", "google-chrome"];
  for (const name of names) {
    // A phone has no /dev/shm, and Termux no sandbox.
    const child = spawn(name, ["--headless", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--hide-scrollbars", "--no-first-run", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
    const close = async () => {
      if (child.exitCode === null && child.signalCode === null) { const gone = new Promise((done) => { child.once("exit", done); }); child.kill("SIGKILL"); await gone; }
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    };
    const port = await new Promise((done, fail) => {
      let text = "";
      const late = setTimeout(() => fail(new Error(`${name} did not start in 30 s:\n${text}`)), 30000);
      child.on("error", (error) => { clearTimeout(late); if (error.code === "ENOENT") done(null); else fail(error); });
      child.on("exit", () => { clearTimeout(late); fail(new Error(`${name} stopped:\n${text}`)); });
      child.stderr.on("data", (more) => { text += more; const found = text.match(/ws:\/\/[^:]+:(\d+)/); if (found) { clearTimeout(late); done(found[1]); } });
    }).catch(async (error) => { await close(); throw error; });
    if (port) return { at: `http://127.0.0.1:${port}`, close };
  }
  rmSync(profile, { recursive: true, force: true });
  throw new Error(`No browser found (${names.join(", ")}). In Termux: pkg install x11-repo && pkg install chromium. Elsewhere, name one with CHROMIUM=`);
}

async function tab(at) {
  const answer = await fetch(`${at}/json/new?about:blank`, { method: "PUT" });
  if (!answer.ok) throw new Error(`The browser would not open a tab: ${answer.status}`);
  const { id, webSocketDebuggerUrl } = await answer.json(), socket = new WebSocket(webSocketDebuggerUrl), waiting = new Map();
  await new Promise((done, fail) => { socket.onopen = done; socket.onerror = () => fail(new Error("The browser did not answer")); });
  let serial = 0;
  socket.onmessage = ({ data }) => { const { id: one, result, error } = JSON.parse(data), wait = waiting.get(one); waiting.delete(one); if (error) wait?.fail(new Error(error.message)); else wait?.done(result); };
  socket.onclose = () => { for (const { fail } of waiting.values()) fail(new Error("The browser closed the tab")); };
  const send = (method, params = {}) => new Promise((done, fail) => { waiting.set(++serial, { done, fail }); socket.send(JSON.stringify({ id: serial, method, params })); });
  const ask = async (expression) => {
    const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  return { send, ask, close: async () => { socket.close(); await fetch(`${at}/json/close/${id}`).catch(() => {}); } };
}

/** One drag there and back, a step at a time. Answers the work of a step, how long each took to show, and where the line or slider was. */
async function measure({ send, ask }, base, { page, take, way: [dx, dy] }) {
  await send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await send("Page.navigate", { url: `${base}?bench=${Date.now()}#/${page}` });
  const wanted = JSON.stringify(take), end = Date.now() + 30000;
  while (!await ask(`document.readyState === "complete" && Boolean(document.querySelector(${wanted}) && document.querySelector(".bench .art svg"))`).catch(() => false)) {
    if (Date.now() > end) throw new Error(`${base} did not show ${page} in 30 s`);
    await sleep(100);
  }
  await ask(`document.fonts.ready.then(() => { document.querySelector(".bench .figure").scrollIntoView(); scrollBy(0, -60); })`);
  await sleep(400);
  const reach = () => ask(`(() => { const one = document.querySelector(${wanted}), box = one.getBoundingClientRect(), at = one.matches("input") ? (one.value - one.min) / (one.max - one.min) : .5;
    const x = one.matches("input") ? box.x + 8 + (box.width - 16) * at : box.x + box.width / 2, y = box.y + box.height / 2; return [x, y, one.contains(document.elementFromPoint(x, y))]; })()`);
  let [x, y, shown] = await reach();
  if (!shown) {
    // In a short window, such as half of a split screen, it is under the header or the sliders.
    await ask(`document.querySelector(${wanted}).scrollIntoView({ block: "center" })`);
    await sleep(300);
    [x, y, shown] = await reach();
  }
  if (!shown) throw new Error(`${take} on ${page} is not where a finger can take it`);
  const touch = (type, far = 0) => send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: x + dx * far, y: y + dy * far }] });
  const metrics = async () => Object.fromEntries((await send("Performance.getMetrics")).metrics.map(({ name, value }) => [name, value * 1000]));
  const place = () => ask(`(() => { const one = document.querySelector(${wanted}); return one.value || one.dataset.at; })()`);
  await send("Emulation.setCPUThrottlingRate", { rate: throttle });
  await touch("touchStart");
  await sleep(300);
  const from = await place(), before = await metrics(), took = [];
  let far;
  for (let step = 1; step <= STEPS; step++) {
    const start = performance.now();
    await touch("touchMove", 1.5 * Math.min(step, STEPS - step));
    // The second frame comes once the first has been drawn.
    await ask("new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(0))))");
    took.push(performance.now() - start);
    if (step === STEPS / 2) far = await place();
  }
  const after = await metrics();
  await touch("touchEnd");
  if (far === from) throw new Error(`${take} on ${page} did not move, so there is nothing to measure`);
  return { work: (after.TaskDuration - before.TaskDuration) / STEPS, script: (after.ScriptDuration - before.ScriptDuration) / STEPS, took };
}

async function bench() {
  const servers = [], copies = [];
  let open, view;
  const stop = async () => { await view?.close(); await open?.close(); for (const server of servers) { server.closeAllConnections(); server.close(); } };
  process.once("SIGINT", async () => { await stop(); process.exit(130); });
  try {
    for (const given of positionals.length ? positionals : [resolve(import.meta.dirname, "..")]) {
      const [, name, where] = given.match(/^(?:([\w.-]+)=)?(.+)$/);
      if (/^https?:/.test(where)) { copies.push({ name: name ?? new URL(where).host, base: where.replace(/\/?$/, "/") }); continue; }
      if (!statSync(join(where, "index.html"), { throwIfNoEntry: false })) throw new Error(`${where} has no index.html`);
      const server = await serve(where);
      servers.push(server);
      copies.push({ name: name ?? resolve(where).split(sep).at(-1), base: `http://127.0.0.1:${server.address().port}/` });
    }
    open = await browser();
    view = await tab(open.at);
    const { Browser: version } = await (await fetch(`${open.at}/json/version`)).json();
    await view.send("Page.enable");
    await view.send("Performance.enable");
    // A real phone's browser keeps its own screen.
    if (!options.port) {
      await view.send("Emulation.setDeviceMetricsOverride", { width: 412, height: 860, deviceScaleFactor: 2.625, mobile: true });
      await view.send("Emulation.setTouchEmulationEnabled", { enabled: true });
    }
    console.log(`${version} on ${process.platform} ${process.arch}, ${throttle === 1 ? "full speed" : `${throttle} times slower`}, ${rounds} × ${STEPS} steps each\nwork: milliseconds the page is busy for each step. 16.7 or less keeps up with a 60 Hz screen. slowest: 95% of steps showed within this many milliseconds.\n`);
    const wide = Math.max(8, ...copies.map(({ name }) => name.length)), found = new Map();
    for (const one of CASES) {
      const runs = copies.map(() => []);
      for (let round = 0; round < rounds; round++) for (const [i, { base }] of copies.entries()) runs[i].push(await measure(view, base, one));
      console.log(one.name);
      for (const [i, { name }] of copies.entries()) {
        const work = middle(runs[i].map((run) => run.work)), script = middle(runs[i].map((run) => run.script)), slow = middle(runs[i].flatMap((run) => run.took), 0.95);
        found.set(`${one.name}/${i}`, work);
        const times = i ? `   ${(found.get(`${one.name}/0`) / work).toFixed(1)}× less work than ${copies[0].name}` : "";
        console.log(`  ${name.padEnd(wide)}  work ${work.toFixed(1).padStart(6)}  (script ${script.toFixed(1).padStart(6)})  slowest ${slow.toFixed(0).padStart(4)}${times}`);
      }
    }
  } finally { await stop(); }
}

try { await (options.serve ? lend() : bench()); } catch (error) { console.error(error.message); process.exitCode = 1; }
