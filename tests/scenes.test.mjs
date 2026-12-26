import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { SYMBOLS, renderScene, validateScene } from "../src/index.mjs";
import { hitsBox, meeting, route, segmentsOf } from "../src/route.mjs";

const root = new URL("../", import.meta.url), read = (path) => readFileSync(new URL(path, root), "utf8");
const examples = readdirSync(new URL("examples/scenes/", root)).map((file) => [file.replace(".json", ""), JSON.parse(read(`examples/scenes/${file}`))]);
const pump = (more = {}) => ({ title: "Pump", symbols: { P1: { id: "pump-centrifugal" }, V1: { id: "valve-gate", next: "P1.discharge" } }, lines: [{ path: ["P1.discharge", "V1"] }], ...more });
const only = (symbols, more) => ({ title: "Test", symbols, ...more });
const firstError = (scene) => { const { ok, errors } = validateScene(scene); assert.equal(ok, false); return errors[0]; };

test("the example scenes have no errors or warnings, and match their files", () => {
  assert.ok(examples.length >= 5);
  for (const [name, scene] of examples) {
    assert.deepEqual(validateScene(scene), { ok: true, errors: [], warnings: [] }, name);
    const { svg } = renderScene(scene);
    assert.equal(renderScene(structuredClone(scene)).svg, svg, name);
    assert.equal(read(`drawings/scenes/${name}.svg`).trim(), svg.trim(), `${name}: run npm run build:scenes`);
    assert.ok(!/NaN|undefined/.test(svg), name);
    for (const options of [{ profile: "print" }, { theme: "dark" }, { profile: "inline" }]) assert.notEqual(renderScene(scene, options).svg, svg, name);
  }
});

test("the scenes in the guides work", () => {
  let seen = 0;
  for (const file of ["docs/scenes.md", "docs/agents.md", "AGENTS.md", "README.md"]) for (const [, text] of read(file).matchAll(/```json\n([\s\S]*?)```/g)) {
    assert.deepEqual(validateScene(JSON.parse(text)), { ok: true, errors: [], warnings: [] }, file);
    seen++;
  }
  assert.ok(seen >= 4);
});

test("an error says where it is and what to write instead", () => {
  const cases = [
    [null, "", /object/], [{ title: "Empty" }, "symbols", /at least one/], [pump({ title: undefined }), "title", /title/],
    [pump({ symbls: {} }), "symbls", /Did you mean "symbols"/],
    [only({ P1: { id: "pump-centrifugl" } }), "symbols.P1.id", /Did you mean "pump-centrifugal"/], [only({ P1: {} }), "symbols.P1.id", /with id/], [only({ P1: { id: "__proto__" } }), "symbols.P1.id", /Unknown/],
    [pump({ lines: [{ path: ["P1.dischrge", "V1"] }] }), "lines[0].path[0]", /Did you mean "discharge"/],
    [pump({ lines: [{ path: ["P1.discharge", "V2"] }] }), "lines[0].path[1]", /Did you mean "V1"/],
    [pump({ lines: [{ path: ["P1.discharge", "V1"] }, { path: ["P1.discharge", "V1.out"] }] }), "lines[1].path[0]", /already joined at lines\[0\]\.path\[0\]\. Add a joint/],
    [pump({ lines: [{ path: ["V1.in", "P1.discharge"] }] }), "lines[0].path[1]", /into the discharge/],
    [pump({ lines: [{ path: ["P1"] }] }), "lines[0].path", /two or more/], [pump({ lines: [{ path: [[0, 0], "V1"] }] }), "lines[0].path", /Add a joint/], [pump({ lines: [null] }), "lines[0]", /object/],
    [only({ P1: { id: "pump-centrifugal" }, F: { id: "inst-field", tag: "FIT-1", next: "P1", side: "above" } }, { lines: [{ path: ["F", "P1.discharge"] }] }), "lines[0].path[1]", /carries the process/],
    [only({ A: { id: "valve-gate", next: "B" }, B: { id: "valve-gate", next: "A" } }), "symbols.A.next", /wait for each other/], [only({ A: { id: "valve-gate", next: "A" } }), "symbols.A.next", /itself/],
    [only({ A: { id: "valve-gate" }, B: { id: "valve-gate" } }), "symbols.B", /next or at/], [only({ A: { id: "valve-gate" }, B: { id: "valve-gate", next: "A", gap: 900 } }), "size", /sheet has room/],
    [only({ F: { id: "inst-field", tag: "FIT1" } }), "symbols.F.tag", /LIT-2/], [only({ P: { id: "pump-centrifugal", closed: true } }), "symbols.P.closed", /no open and closed/],
    [{ title: "T", tank: { kind: "sbr-basn" } }, "tank.kind", /Did you mean "sbr-basin"/], [{ title: "T", tank: { kind: "sbr-basin", cuts: { "A-A": 99 } } }, "tank", /between/],
    [{ title: "T", tank: { kind: "secondary-clarifier", view: "across" } }, "tank.view", /no across/], [{ title: "T", tank: { kind: "sbr-basin" }, lines: [] }, "lines", /drawing of its own/],
  ];
  for (const [scene, path, words] of cases) { const error = firstError(scene); assert.equal(error.path, path, JSON.stringify(scene)); assert.match(error.message, words); }
  assert.throws(() => renderScene(pump({ title: "" })), (error) => error instanceof RangeError && error.errors[0].path === "title");
});

test("a doubtful drawing is drawn with a warning", () => {
  const about = (scene) => validateScene(scene).warnings.map(({ path, message }) => `${path}: ${message}`).join("\n");
  assert.match(about(pump()), /symbols\.P1: Nothing joins P1\.suction/);
  assert.match(about(only({ A: { id: "valve-gate", at: [0, 0] }, B: { id: "valve-gate", at: [5, 0] } })), /B is on top of A/);
  const proposed = SYMBOLS.find(({ src }) => src.some(({ std }) => std === "Proposed"));
  assert.match(about(only({ A: { id: proposed.id } })), /Agree on it with the firm/);
});

test("every symbol can be put in a scene", () => {
  for (const { id } of SYMBOLS) assert.ok(renderScene(only({ A: { id } })).svg.startsWith("<svg"), id);
});

test("an item next to a port is in line with it", () => {
  const { places } = renderScene(pump()), { places: down } = renderScene(only({ J: { id: "valve-gate" }, V: { id: "valve-gate", next: "J1", side: "below" } }, { joints: { J1: { next: "J.out" } } }));
  assert.ok(places.V1[0] > places.P1[0]);
  assert.ok(down.V[1] > down.J1[1] && down.V[0] === down.J1[0], "a valve on an upright pipe is turned to it");
});

test("words are never markup", () => {
  const { svg } = renderScene({ title: "<b>", desc: "<b>", symbols: { P: { id: "pump-centrifugal", tag: "<b>-1", label: "<b>" } }, units: { U: { next: "P", label: "<b>" } }, notes: [{ text: "<b>" }] });
  assert.ok(!svg.includes("<b>"));
  assert.ok(!renderScene({ title: "<b>", desc: "$& <b>", tank: { kind: "sbr-basin" } }).svg.includes("<b>"));
});

test("a route is level and upright, and goes round what is in the way", () => {
  const box = [40, -20, 60, 20], points = route({ at: [0, 0], normal: [1, 0] }, { at: [100, 0], normal: [-1, 0] }, { boxes: [box] });
  assert.deepEqual([points[0], points.at(-1)], [[0, 0], [100, 0]]);
  for (const [a, b] of segmentsOf(points)) { assert.ok(a[0] === b[0] || a[1] === b[1]); assert.ok(!hitsBox([a, b], box)); }
  assert.deepEqual(route({ at: [0, 0], normal: [1, 0] }, { at: [100, 0], normal: [-1, 0] }), [[0, 0], [100, 0]]);
  assert.equal(meeting([[0, 0], [10, 0]], [[5, -5], [5, 5]]), "cross");
  assert.equal(meeting([[0, 0], [10, 0]], [[5, 0], [20, 0]]), "along");
  assert.equal(meeting([[0, 0], [10, 0]], [[10, 0], [10, 5]]), undefined);
});

test("each example has an engineering reference linked to its scene and drawing", () => {
  const guide = read("docs/scene-references.md");
  for (const [name] of examples) {
    const section = guide.split(/^## /m).find((part) => part.split("\n")[0].toLowerCase().replaceAll(" ", "-") === name);
    assert.ok(section?.includes(`../examples/scenes/${name}.json`), name);
    assert.ok(section.includes(`../drawings/scenes/${name}.svg`), name);
  }
});

test("the example flow paths preserve the illustrated operating arrangements", () => {
  const scenes = Object.fromEntries(examples);
  const air = scenes["aeration-control"], pumps = scenes["raw-sewage-pumping"];
  const inlet = scenes["inlet-works"], dosing = scenes["chemical-dosing"];
  const has = (scene, ...path) => assert.ok(scene.lines.some((line) => line.path.join("/") === path.join("/")), path.join(" → "));
  assert.ok(!Object.values(air.symbols).some(({ id }) => id === "valve-control"));
  has(air, "AIC", "SEL");
  for (const i of [1, 2]) {
    assert.equal(air.symbols[`VFD${i}`].id, "drive-vfd");
    has(air, i === 1 ? "SEL.top" : "SEL.bottom", `VFD${i}.control`);
    has(air, `F${i}.out`, `IS${i}`, `B${i}`, `R${i}`, `DS${i}`, `C${i}`, "J");
    has(air, `R${i}`, `RV${i}`, `VENT${i}`);
    has(pumps, i === 1 ? "WW.a" : "WW.b", `SV${i}`, `P${i}.suction`);
    assert.ok(!pumps.symbols[`V${i}`].closed);
    has(inlet, "J2", `J${i + 2}`, `GI${i}`, `GC${i}`, `GO${i}`, "J5");
  }
  has(dosing, "J2", "PRV1", "TK1.return");
  assert.equal(dosing.units.TK1.ports.return[0], "top");
  has(dosing, "CAL.bottom", "VC", "JC");
  assert.equal(dosing.symbols.VC.closed, true);
});
