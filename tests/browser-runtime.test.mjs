import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import * as P from "../src/index.mjs";
import { BUNDLES, bundle, insideExample, sourceHash, structuresJson, version } from "../scripts/build-inline.mjs";

const root = new URL("../", import.meta.url), read = (path) => readFileSync(new URL(path, root), "utf8");
const manifest = JSON.parse(read("dist/manifest.json"));
/** Only the language itself, and structuredClone. Anything else that a bundle reached for would be an error. */
const load = (name) => { const context = vm.createContext({ structuredClone }, { codeGeneration: { strings: false, wasm: false } }); vm.runInContext(read(`dist/${name}`), context); return context.ProcessVG; };
const loaded = Object.fromEntries(Object.keys(BUNDLES).map((name) => [name, load(name)]));
const full = loaded["processvg.browser.js"], units = loaded["processvg.units.browser.js"];
/** What a call answers or how it fails, as text, so that objects from two worlds can be compared. */
const answer = (library, ask) => { try { return JSON.stringify(ask(library)); } catch (error) { return `${error.name}: ${error.message}`; } };
const same = (libraries, ask, what) => { const wanted = answer(P, ask); for (const library of libraries) assert.equal(answer(library, ask), wanted, what); return wanted; };
const built = Object.keys(P.CONSTRUCTION_DEFAULTS), machines = Object.keys(P.EQUIPMENT), targets = ["pump-submersible", "diffuser-disc", "mixer-top-entry", "decanter-floating"];

test("dist/ is made from src/ as it is now", async () => {
  assert.equal(manifest.version, version);
  for (const { file, bytes, sha256, source, sources } of manifest.bundles) {
    const code = read(`dist/${file}`);
    assert.equal(source, sourceHash(sources), `${file} is older than src/. Run npm run build:inline`);
    assert.equal(loaded[file].RUNTIME.source, source);
    assert.equal(loaded[file].RUNTIME.commit, manifest.commit);
    assert.deepEqual([Buffer.byteLength(code), createHash("sha256").update(code).digest("hex")], [bytes, sha256]);
    for (const one of sources) assert.match(one, /^(src|vendor\/plotter\/assets\/foundation)\//);
  }
  assert.equal(read("dist/structures.json"), await structuresJson());
  assert.equal(read("dist/explorer.html"), insideExample(read("dist/processvg.units.browser.js")));
});

test("building again gives the same bytes", async (t) => {
  try { await import("esbuild"); } catch { return t.skip("esbuild is not installed: npm ci"); }
  for (const name of Object.keys(BUNDLES)) assert.equal((await bundle(name, manifest.commit)).code, read(`dist/${name}`));
});

test("a bundle asks for nothing outside itself and can stand inside a page", () => {
  for (const name of Object.keys(BUNDLES)) {
    const code = read(`dist/${name}`);
    assert.doesNotMatch(code, /<\/script|<!--/i);
    assert.doesNotMatch(code, /\bfetch\(|XMLHttpRequest|WebSocket|\bimport\(|\brequire\(|\beval\(|new Function|import\.meta|["'`]node:|\bprocess\.(env|cwd|argv)/);
    assert.doesNotMatch(code.replace(/^\/\*[^]*?\*\//, ""), /[^\x00-\x7f]/, "only ASCII, whatever the encoding of the page");
    for (const words of ["Permission is hereby granted", "Pasquale Vitiello"]) assert.ok(code.includes(words));
  }
  assert.ok(read("dist/processvg.browser.js").includes("SIL OPEN FONT LICENSE"));
  assert.deepEqual(Object.keys(full).filter((key) => key !== "RUNTIME").sort(), Object.keys(P).sort());
  for (const key of Object.keys(units)) assert.ok(key === "RUNTIME" || key in P, key);
});

test("symbols, scenes and outline structures are the same in Node and in the bundle", () => {
  for (const { id, states } of P.SYMBOLS) for (const options of states ? [{}, { closed: true }] : [{}]) for (const profile of ["screen", "inline"]) same([full], (L) => L.symbolSvg(id, { ...options, profile }), id);
  for (const name of ["raw-sewage-pumping", "aeration-control", "chemical-dosing", "inlet-works"]) same([full], (L) => L.renderScene(JSON.parse(read(`examples/scenes/${name}.json`)), { profile: "inline" }), name);
  same([full], (L) => L.validateScene({ symbols: { P1: { id: "pump-centrifugl" } }, lines: [{ path: ["P1.dischrge", "X"] }] }), "a wrong scene");
  for (const kind of Object.keys(P.STRUCTURE_RECORDS)) {
    same([full, units], (L) => L.createStructureModel(kind), kind);
    same([full, units], (L) => L.structureSchema(kind), kind);
    for (const view of P.STRUCTURE_VIEWS) same([full], (L) => L.composeStructure(L.createStructureModel(kind), { view, profile: "inline" }), `${kind} ${view}`);
  }
});

test("built structures and machines are the same in Node and in both bundles", () => {
  for (const kind of built) {
    const make = (L) => L.createStructureModel(kind, { construction: true });
    same([full, units], make, kind);
    for (const equipment of [true, false]) same([full, units], (L) => L.assetDrawings(make(L), { equipment }), kind);
    for (const options of [{ view: "plan" }, { cut: "A-A" }, { cut: "B-B", labels: true }]) same([full, units], (L) => L.compactView(L.moveCut(make(L), "A-A", 0.9), options), kind);
  }
  for (const id of machines) {
    same([full, units], (L) => L.assetDrawings(id, { profile: "inline" }), id);
    same([full, units], (L) => L.assetInfo(id), id);
    for (const view of P.assetInfo(id).views) same([full, units], (L) => L.compactView(id, { view, labels: true }), `${id} ${view}`);
  }
});

test("the decanter solver and every refusal are the same in Node and in both bundles", () => {
  for (const id of P.DECANTER_IDS) for (let i = 0; i <= 16; i++) {
    const currentRL = 103.4 + i * 0.1, options = { construction: true, water: { currentRL }, decanter: { id } };
    same([full, units], (L) => { const { ok, errors, warnings, model } = L.validateStructure("sbr-basin", options); return { ok, errors, warnings, solved: model && L.solveStructureDecanter(model), svg: model && L.compactView(model).svg }; }, `${id} at ${currentRL}`);
  }
  for (const [kind, options, cuts] of WRONG) assert.match(same([full, units], (L) => L.validateStructure(kind, options, cuts), kind), /"ok":false/);
  for (const ask of [(L) => L.createStructureModel("tank"), (L) => L.compactView("pump"), (L) => L.compactView("pump-submersible", { view: "back" }), (L) => L.compactView(L.createStructureModel("sbr-basin")), (L) => L.compactView("diffuser-disc", { width: 20 })]) {
    assert.match(same([full, units], ask), /^RangeError: /);
  }
});

const WRONG = [
  ["raw-sewage-wet-wel", {}, {}, "kind", /Did you mean "raw-sewage-wet-well"/], ["sbr-basin", { lenghtM: 4 }, {}, "lenghtM", /Did you mean "lengthM"/], ["sbr-basin", { lengthM: "9" }, {}, "lengthM", /finite/],
  ["sbr-basin", { water: { currentRL: 109 } }, {}, "water.currentRL", /109 is not between 103.4 and 105.5/], ["sbr-basin", { water: { levelRL: 104 } }, {}, "water", /field/], ["sbr-basin", { decanter: { armLenghtM: 2 } }, {}, "decanter.armLenghtM", /Did you mean "decanter.armLengthM"/],
  ["sbr-basin", { decanter: { id: "decanter-swing-arm", armLengthM: 0.5 } }, {}, "decanter", /arm is too short/], ["raw-sewage-wet-well", { construction: true, parameters: { pumpCount: 9 } }, {}, "parameters.pumpCount", /1–6/],
  ["raw-sewage-wet-well", { construction: true, widthM: 1.5 }, {}, "parameters.pumpCount", /do not fit/], ["raw-sewage-wet-well", { construction: true }, { "A-A": 9 }, "cuts.A-A", /between 0 and 6 m/], ["raw-sewage-wet-well", {}, { "C-C": 1 }, "cuts.C-C", /Unknown section cut/],
];

test("a wrong input is named, with what to write instead, and gives no model", () => {
  for (const [kind, options, cuts, path, message] of WRONG) {
    const { ok, errors, model } = P.validateStructure(kind, options, cuts);
    assert.deepEqual([ok, model, errors[0].path], [false, undefined, path]);
    assert.match(errors[0].message, message);
  }
  const { ok, model } = P.validateStructure("raw-sewage-wet-well", { construction: true, lengthM: 12 }, { "A-A": 2, "B-B": 3 });
  assert.ok(ok);
  assert.deepEqual([model.geometry.lengthM, ...model.cuts.map((cut) => cut.perpendicular)], [12, 2, 3]);
});

test("the schema says what the model does", () => {
  const nest = (path, value, base) => { const [first, ...rest] = path.split("."); return { ...base, [first]: rest.length ? nest(rest.join("."), value, base?.[first]) : value }; };
  for (const kind of Object.keys(P.STRUCTURE_RECORDS)) for (const base of built.includes(kind) ? [{}, { construction: true }] : [{}]) {
    const { inputs, cuts, engineeringCriteria } = P.structureSchema(kind, base), accepts = (path, value) => { try { P.createStructureModel(kind, nest(path, value, base)); return true; } catch { return false; } };
    assert.deepEqual(engineeringCriteria, []);
    for (const input of inputs) {
      const { path, default: usual, minimum: low, maximum: high, exclusiveMinimum: above, exclusiveMaximum: below, when, type } = input, about = `${kind} ${path}`;
      if (when || path === "construction" || path.startsWith("construction.") || path === "decanter.obstacles" || input.equals || input.note?.startsWith("The diameter")) continue;
      if (usual !== null) assert.ok(accepts(path, usual), `${about} takes its default`);
      const byModel = !path.startsWith("decanter.");
      if (above !== undefined && byModel) assert.ok(!accepts(path, above), `${about} is more than ${above}`);
      if (below !== undefined && byModel) assert.ok(!accepts(path, below), `${about} is less than ${below}`);
      // At a limit something may still not fit, but it is then the room that is wrong, and not the number.
      const step = type === "integer" ? 1 : 0.001, refusal = (value) => answer(P, (L) => Boolean(L.createStructureModel(kind, nest(path, value, base))));
      for (const [limit, past] of [[low, low - step], [high, high + step]]) if (limit !== undefined && byModel) {
        assert.doesNotMatch(refusal(limit), /Invalid (review feature count|water level order)/, `${about} at ${limit}`);
        assert.match(refusal(past), /Invalid (review feature count|water level order)/, `${about} at ${past}`);
      }
    }
    const model = P.createStructureModel(kind, base);
    for (const { id, exclusiveMaximum: most } of cuts) { P.moveCut(model, id, most - 0.01); assert.throws(() => P.moveCut(model, id, most)); assert.throws(() => P.moveCut(model, id, 0)); }
  }
});

test("every option and every diagnostic in the source is in the schema", () => {
  const source = read("src/structures.mjs"), projections = read("src/structure-projections.mjs"), solver = read("src/structure-decanters.mjs");
  const read1 = new Set([...source.matchAll(/\boptions\.(\w+)/g)].map(([, key]) => key)), listed = read("src/structure-schema.mjs").match(/const OPTIONS = \[([^\]]+)\]/)[1].match(/\w+/g);
  assert.deepEqual([...read1].sort(), listed.sort());
  const codes = [...source.matchAll(/code: "(\w+)"/g), ...projections.matchAll(/"([A-Z]+_[A-Z_]+)"/g), ...solver.matchAll(/(?:flag|checkPoint)\((?:\w+, )?"([A-Z_]+)"/g)].map(([, code]) => code);
  assert.deepEqual([...new Set(codes)].sort(), Object.keys(P.STRUCTURE_DIAGNOSTICS).sort());
});

test("each numbered part has its marks and its number in the drawing, under one name", () => {
  const catalogue = JSON.parse(read("drawings/assets/catalogue.json")).equipment;
  for (const id of machines) {
    const { parts } = P.assetInfo(id), saved = catalogue.find((one) => one.id === id);
    assert.deepEqual(saved.parts.map((part) => [part.id, part.number, part.name]), parts.map((part) => [part.id, part.number, part.name]));
    assert.equal(new Set(parts.map((part) => part.id)).size, parts.length, id);
    const files = saved.views.map(({ file }) => read(`drawings/assets/${file}`)), marks = (svg, part) => svg.match(new RegExp(`<[^>]* data-part="${part}"[^>]*>`, "g")) ?? [];
    for (const { id: part, number, views } of parts) {
      const all = files.flatMap((svg) => marks(svg, part)), called = all.filter((mark) => mark.includes(`data-callout="${number}"`));
      // A circle, a line, a dot and the number.
      assert.equal(called.length, 4, `${id} ${part}`);
      if (`${id} ${part}` === "filter-press cake") { assert.deepEqual(views, []); continue; }
      assert.ok(all.length > called.length && views.length, `${id} ${part} has marks`);
      for (const view of views) assert.ok(marks(P.compactView(id, { view }).svg, part).length, `${id} ${part} in ${view}`);
    }
    if (targets.includes(id)) for (const svg of files) for (const mark of svg.match(/<path data-processvg-fluid[^>]*>/g) ?? []) assert.match(mark, /data-fluid="(sewage|air|water)"/);
  }
});

test("names are the only thing that part IDs add to a drawing", () => {
  const bare = (svg) => svg.replace(/ data-(feature|part|callout|fluid)="[^"]*"/g, "");
  assert.equal(P.render([{ d: "M0 0L1 1", data: { part: 'a"b' } }]), P.render([{ d: "M0 0L1 1" }]).replace(" />", ' data-part="a&quot;b" />'));
  for (const kind of built) assert.ok(P.assetDrawings(P.createStructureModel(kind, { construction: true })).every(({ svg }) => bare(svg) === svg), "the full sheets of structures are as they were");
});

test("compact views pass the checks, and nothing in them is outside or the wrong size", () => {
  const folder = mkdtempSync(join(tmpdir(), "processvg-compact-")), files = [];
  const well = P.createStructureModel("raw-sewage-wet-well", { construction: true }), sbr = (decanter) => P.createStructureModel("sbr-basin", { construction: true, decanter: { id: decanter } });
  try {
    for (const [asset, views] of [...machines.map((id) => [id, P.assetInfo(id).views.map((view) => ({ view }))]), ...[well, ...P.DECANTER_IDS.map(sbr)].map((model) => [model, [{ view: "plan" }, { cut: "A-A" }, { cut: "B-B" }]])]) for (const options of views) {
      for (const labels of [false, true]) {
        const { svg, width, height } = P.compactView(asset, { ...options, labels });
        assert.doesNotMatch(svg, /<style|<rect|NaN|undefined|Infinity/);
        assert.equal(width, 240);
        assert.ok(height <= width * 1.3 + 80);
        for (const [, x, y] of svg.matchAll(/<(?:text x|circle cx)="([-\d.]+)" (?:c?y)="([-\d.]+)"/g)) assert.ok(x >= 0 && x <= width && y >= 0 && y <= height, `${x}, ${y}`);
        if (!labels) { assert.doesNotMatch(svg, /<text/); files.push(join(folder, `${files.length}.svg`)); writeFileSync(files.at(-1), svg); }
      }
    }
    const said = execFileSync("python3", [fileURLToPath(new URL("scripts/check.py", root)), "--compact", ...files], { encoding: "utf8" });
    assert.equal(said.match(/: ok$/gm).length, files.length, said);
  } finally { rmSync(folder, { recursive: true, force: true }); }
});

test("a structure can have either decanter when it is built, and both follow the water", () => {
  for (const id of P.DECANTER_IDS) {
    const [low, high] = [103.6, 104.8].map((currentRL) => P.compactView(P.createStructureModel("sbr-basin", { construction: true, water: { currentRL }, decanter: { id } })));
    assert.notEqual(low.svg, high.svg);
    assert.ok(high.decanter.valid && high.decanter.intakeM[2] - low.decanter.intakeM[2] > 1.19);
    assert.equal(low.assetId, high.assetId);
  }
  const refused = P.createStructureModel("sbr-basin", { construction: true, decanter: { id: "decanter-swing-arm", armLengthM: 0.5 } });
  assert.throws(() => P.compactView(refused), /ARM_TRAVEL_UNREACHABLE/);
});
