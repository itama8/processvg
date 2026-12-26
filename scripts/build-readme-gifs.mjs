// The moving pictures in the README, each in a light and a dark version. It needs Chromium and ffmpeg, so it is not part of
// `npm run build`: run `npm run build:gifs` when the gallery or these drawings change. CHROMIUM names another browser.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { assetDrawings, assetSheet, createStructureModel, esc, moveCut, placeSymbol, render, routeLine, svgDoc } from "../src/index.mjs";
import { INK, OUT, inset, picture, words } from "./readme-picture.mjs";

const ROOT = fileURLToPath(new URL("../", import.meta.url)), FPS = 20;
const TYPES = { ".html": "text/html", ".mjs": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2" };
const ease = (t) => t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2;
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/** The parts of the repo that the gallery uses, and nothing else. */
const server = createServer((ask, answer) => {
  const name = path.normalize(decodeURIComponent(new URL(ask.url, "http://x").pathname)).slice(1) || "index.html";
  if (!/^(index\.html$|(gallery|src|vendor|drawings)\/)/.test(name)) return answer.writeHead(404).end();
  try { const body = readFileSync(path.join(ROOT, name)); answer.writeHead(200, { "content-type": TYPES[path.extname(name)] ?? "application/octet-stream" }).end(body); } catch { answer.writeHead(404).end(); }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const SITE = `http://127.0.0.1:${server.address().port}/`;

const running = [];
/** A browser of its own for each picture, because Chromium does not draw a tab that is behind another. */
async function launch() {
  const profile = mkdtempSync(path.join(tmpdir(), "processvg-"));
  const browser = spawn(process.env.CHROMIUM ?? "chromium", ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--hide-scrollbars", "--no-first-run", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  running.push({ browser, profile });
  const port = await new Promise((done, fail) => {
    browser.on("error", fail);
    browser.on("exit", () => fail(new Error("Chromium stopped")));
    browser.stderr.on("data", (text) => { const found = String(text).match(/ws:\/\/[^:]+:(\d+)/); if (found) done(found[1]); });
  });
  for (let i = 0; i < 100; i++) {
    const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(({ type }) => type === "page");
    if (page) return page.webSocketDebuggerUrl;
    await wait(50);
  }
  throw new Error("Chromium opened no page");
}

/** One page of the browser: sends it commands, and keeps the frames of a moving picture. */
async function open(theme, width, height) {
  const socket = new WebSocket(await launch()), waiting = new Map(), frames = [];
  await new Promise((done) => { socket.onopen = done; });
  let last = 0;
  socket.onmessage = ({ data }) => { const { id, result, error } = JSON.parse(data), one = waiting.get(id); waiting.delete(id); if (one) error ? one[1](new Error(error.message)) : one[0](result); };
  const send = (method, params = {}) => new Promise((done, fail) => { waiting.set(++last, [done, fail]); socket.send(JSON.stringify({ id: last, method, params })); });
  const run = async (expression) => {
    const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: theme }] });
  await send("Page.enable");
  return {
    send, run,
    until: async (test) => { for (let i = 0; i < 200; i++) { if (await run(`Boolean(${test})`)) return; await wait(50); } throw new Error(`Never came: ${test}`); },
    /** Adds what the page shows now, for a number of frames. */
    shoot: async (times = 1) => {
      await run("new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))");
      const { data } = await send("Page.captureScreenshot", { format: "png" });
      frames.push([Buffer.from(data, "base64"), times]);
    },
    save: async (name) => {
      const file = fileURLToPath(new URL(`${name}-${theme}.gif`, OUT));
      const ffmpeg = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "png", "-i", "-",
        "-filter_complex", "split[a][b];[a]palettegen=max_colors=64:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle", "-loop", "0", file], { stdio: ["pipe", "inherit", "inherit"] });
      const ended = new Promise((done, fail) => { ffmpeg.on("error", fail); ffmpeg.on("exit", (code) => code ? fail(new Error(`ffmpeg ended with ${code}`)) : done()); });
      for (const [png, times] of frames) for (let i = 0; i < times; i++) if (!ffmpeg.stdin.write(png)) await new Promise((done) => ffmpeg.stdin.once("drain", done));
      ffmpeg.stdin.end();
      await ended;
      socket.close();
      console.log(`${name}-${theme}.gif`, `${Math.round(statSync(file).size / 1024)} KB,`, `${(frames.reduce((sum, [, times]) => sum + times, 0) / FPS).toFixed(1)} s`);
    },
  };
}

/** The gallery in use: search, open a tank, drag its section line, resize it. */
async function gallery(theme) {
  const page = await open(theme, 1200, 660);
  await page.send("Page.navigate", { url: SITE });
  await page.until(`document.querySelector(".cards svg") && document.fonts.status === "loaded"`);
  await wait(500);
  // The browser's own pointer is not in its screenshots, so one is drawn.
  await page.run(`document.body.insertAdjacentHTML("beforeend", '<svg id="pointer" width="22" height="26" viewBox="0 0 22 26" style="position:fixed;z-index:9;left:0;top:0;pointer-events:none"><path d="M2 2V20L7 15.5L10.4 23L14 21.4L10.6 14.2H17Z" fill="var(--ink)" stroke="var(--paper)" stroke-width="1.5"/></svg>')`);
  let at = [560, 420];
  const mouse = (type, [x, y], held = false) => page.send("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" && !held ? "none" : "left", buttons: held ? 1 : 0, clickCount: type === "mouseMoved" ? 0 : 1 });
  const put = async (to, held) => { at = to; await mouse("mouseMoved", to, held); await page.run(`document.querySelector("#pointer").style.translate = "${to[0] - 2}px ${to[1] - 2}px"`); };
  const move = async (to, count, held = false) => { const from = at; for (let i = 1; i <= count; i++) { const t = ease(i / count); await put([0, 1].map((k) => from[k] + (to[k] - from[k]) * t), held); await page.shoot(); } };
  const middle = (selector) => page.run(`(() => { const { x, y, width, height } = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return [x + width / 2, y + height / 2]; })()`);
  const press = async () => { await mouse("mousePressed", at, true); };
  const release = async () => { await mouse("mouseReleased", at); };

  await put(at);
  await page.shoot(12);
  await move(await middle("#search"), 12);
  await press(); await release();
  for (const letter of "clarifier") { await page.send("Input.insertText", { text: letter }); await wait(60); await page.shoot(2); }
  await wait(300);
  await page.shoot(12);
  await move(await middle('[data-item="structures/secondary-clarifier"]'), 14);
  await press(); await release();
  await page.until(`document.querySelector('[data-figure="plan"] svg')`);
  await page.shoot(16);

  // The pointer takes the line where it leaves the plan on the left, clear of the bridge.
  const [x0, y0, metre] = await page.run(`(() => { const svg = document.querySelector('[data-figure="plan"] .art svg'), mark = [...svg.querySelectorAll("text")].find((one) => one.textContent === "A").getBoundingClientRect(), box = svg.getBoundingClientRect(), circles = [...svg.querySelectorAll("circle")].map((one) => one.getBoundingClientRect().width); return [box.x + box.width * .34, mark.y + mark.height / 2 - 5, box.width / 560 * 30]; })()`);
  await move([x0, y0], 14);
  await press();
  await move([x0, y0 + metre * 4], 44, true);
  await page.shoot(8);
  await move([x0, y0 + metre * 1.6], 26, true);
  await release();
  await page.shoot(8);

  const slide = await page.run(`(() => { const one = document.querySelector('[data-slide="lengthM"]'), { x, y, width, height } = one.getBoundingClientRect(), part = (one.value - one.min) / (one.max - one.min); return [x + 8 + (width - 16) * part, y + height / 2, width - 16]; })()`);
  await move([slide[0], slide[1]], 16);
  await press();
  await move([slide[0] + slide[2] * 0.4, slide[1]], 30, true);
  await release();
  await page.shoot(36);
  await page.save("gallery");
}

const clarifier = createStructureModel("secondary-clarifier", { construction: true, lengthM: 9, widthM: 9 });
const view = (asset, name) => assetDrawings(asset, { annotated: false, equipment: true }).find(({ id }) => id.endsWith(name)).svg;

/** A section line that crosses a round tank and comes back, with the section it cuts beside it. */
async function sectionLine(theme) {
  const page = await open(theme, 1000, 380), there = 56, back = 34;
  for (let i = 0; i < there + back; i++) {
    const at = Math.round((0.4 + 4.1 * (i <= there ? ease(i / there) : 1 - ease((i - there) / back))) * 50) / 50, model = moveCut(clarifier, "A-A", at), { scale, at: [, y0] } = assetSheet(model).figures[1].placements[0], y = y0 - at * scale;
    const line = `<path d="M118 ${y}H482M118 ${y - 14}v14M482 ${y - 14}v14" stroke-width="2" stroke-dasharray="none" />`;
    const svg = picture(theme, "", 1000, 380, [inset(view(model, "plan").replace("</svg>", `${line}</svg>`), [10, 5, 400, 340], "105 32 390 360"), inset(view(model, "section"), [430, 20, 560, 320], "85 70 430 283"),
      words(210, 366, "Plan"), words(710, 366, `Section, ${at.toFixed(1)} m from the wall`)]);
    await page.run(`document.body.style.margin = 0; document.body.innerHTML = ${JSON.stringify(svg)}`);
    await page.shoot(i === 0 ? 10 : i === there ? 24 : 1);
  }
  await page.save("section-line");
}

/** The README's first drawing, put together line by line beside the code that does it. */
async function compose(theme) {
  const [ink, paper] = INK[theme], page = await open(theme, 1000, 330);
  const pump = placeSymbol("pump-centrifugal", { x: 200, y: 220 }), discharge = pump.port("discharge"), valve = placeSymbol("valve-gate", { x: 300, y: discharge[1] }, { closed: false });
  const pipe = (part) => routeLine("line-flow", [discharge, [discharge[0] + (valve.port("in")[0] - discharge[0]) * part, discharge[1]]]).shapes;
  const steps = [
    ['const pump = placeSymbol("pump-centrifugal",', "  { x: 200, y: 220 });", 'const discharge = pump.port("discharge");'],
    ['const valve = placeSymbol("valve-gate",', "  { x: 300, y: discharge[1] }, { closed: false });"],
    ['const pipe = routeLine("line-flow",', "  [discharge, valve.port(\"in\")]);"],
    ['const label = { t: [200, 250, "P-101"] };'],
  ];
  const show = async (step, part, times) => {
    const shapes = [...pump.shapes, ...(step > 0 ? valve.shapes : []), ...(step > 1 ? pipe(part) : []), ...(step > 2 ? [{ t: [200, 250, "P-101"] }] : [])];
    const open = step === 0 ? [discharge] : step === 1 ? [discharge, valve.port("in")] : [];
    const drawing = step < 0 ? "" : inset(svgDoc("p", "", "", render(shapes)).replace("</svg>", `${open.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4" fill="${paper}" />`).join("")}</svg>`), [540, 15, 450, 300], "165 172 165 110");
    let row = 0;
    const code = steps.map((lines, i) => lines.map((line) => `<text xml:space="preserve" x="24" y="${66 + 24 * row++ + i * 14}" font-family="ui-monospace, 'SF Mono', Menlo, Consolas, monospace" font-size="15" fill="${ink}" opacity="${i > step ? 0 : i === step ? 1 : 0.5}">${esc(line)}</text>`).join("")).join("");
    await page.run(`document.body.style.margin = 0; document.body.innerHTML = ${JSON.stringify(picture(theme, "", 1000, 330, [code, drawing]))}`);
    await page.shoot(times);
  };
  await show(0, 0, 30);
  await show(1, 0, 30);
  for (let i = 1; i <= 14; i++) await show(2, ease(i / 14) * 0.98 + 0.02, 1);
  await show(2, 1, 18);
  await show(3, 1, 60);
  await page.save("compose");
}

try {
  const only = process.argv.slice(2), all = { gallery, "section-line": sectionLine, compose };
  await Promise.all(Object.entries(all).filter(([name]) => !only.length || only.includes(name)).flatMap(([, make]) => Object.keys(INK).map((theme) => make(theme))));
} finally {
  server.close();
  server.closeAllConnections();
  await Promise.all(running.map(async ({ browser, profile }) => {
    if (browser.exitCode === null && browser.pid) { const gone = new Promise((done) => browser.once("exit", done)); browser.kill(); await gone; }
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }));
}
