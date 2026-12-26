import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { renderScene, validateScene, validateSheets } from "../src/index.mjs";

const example = (name) => JSON.parse(readFileSync(new URL(`../examples/scenes/${name}.json`, import.meta.url), "utf8"));
/** A sheet with a valve between two links. */
const sheet = (number, from, into, to, out) => ({
  title: `Sheet ${number}`, sheet: number,
  links: { A: { from, line: into }, B: { to, line: out, next: "V.out" } },
  symbols: { V: { id: "valve-gate", next: "A.out" } }, lines: [{ path: ["A", "V", "B"] }],
});
const one = sheet("P-1", "P-0", "L-01", "P-2", "L-12"), two = sheet("P-2", "P-1", "L-12", "P-3", "L-23");
const said = (list) => list.map(({ sheet, path, message }) => `${sheet} ${path}: ${message}`);
const errorsOf = (scene) => validateScene(scene).errors.map(({ path, message }) => `${path}: ${message}`).join("\n");

test("a link draws a flag with its line number and the other drawing, and lines join it", () => {
  assert.deepEqual(validateScene(one), { ok: true, errors: [], warnings: [] });
  const { svg, places } = renderScene(one);
  for (const words of ["L-01", "From P-0", "L-12", "To P-2"]) assert.ok(svg.includes(`>${words}</text>`), words);
  assert.match(svg, /<desc[^>]*>[^<]*line L-01 from P-0/);
  assert.ok(places.A[0] < places.V[0] && places.V[0] < places.B[0] && places.A[1] === places.B[1]);
});

test("a flag turns to the port it is next to", () => {
  const left = { title: "T", sheet: "P-1", units: { T: { label: "Tank" } }, links: { B: { to: "P-2", line: "L-1", next: "T.left" } }, lines: [{ path: ["T.left", "B"] }] };
  assert.ok(validateScene(left).ok);
  const { places } = renderScene(left), { svg } = renderScene(left), tip = svg.match(/<path d="M[^"]* Z"/g).map((d) => d.match(/-?[\d.]+/g).map(Number)).find((all) => all.length === 10);
  assert.ok(places.B[0] < places.T[0]);
  assert.ok(tip[4] < tip[0], "the flag points away from the tank");
});

test("a link says what is wrong with it", () => {
  const change = (more) => ({ ...structuredClone(one), ...more });
  assert.match(errorsOf(change({ sheet: undefined })), /^sheet: A drawing with links needs its own number/);
  assert.match(errorsOf(change({ sheet: "P-2" })), /links\.B: This link leads to P-2, which is this drawing/);
  assert.match(errorsOf(change({ links: { ...one.links, B: { ...one.links.B, from: "P-9" } } })), /links\.B: Say which drawing/);
  assert.match(errorsOf(change({ links: { ...one.links, B: { to: "P-2", next: "V.out" } } })), /links\.B\.line: Give the line its number/);
  assert.match(errorsOf(change({ lines: [{ path: ["B", "V", "A"] }] })), /lines\[0\]\.path\[0\]: B has no port "out"/);
  assert.match(errorsOf(change({ lines: [{ path: ["V.out", "A.out"] }] })), /A brings a line from another drawing/);
  assert.deepEqual(validateScene(change({ lines: [{ path: ["A", "V"] }] })).warnings.map(({ message }) => message), ["Nothing joins V.out", "Nothing joins B.in"]);
});

test("a set of drawings is right when both ends of every line agree", () => {
  const { ok, errors, warnings } = validateSheets([one, two]);
  assert.ok(ok);
  assert.deepEqual(errors, []);
  assert.deepEqual(said(warnings), [
    "P-1 links.A: P-0 is not one of these drawings, so its end of L-01 is not checked",
    "P-2 links.B: P-3 is not one of these drawings, so its end of L-23 is not checked",
  ]);
  assert.deepEqual(validateSheets([two, one]).errors, [], "in any order");
  assert.throws(() => validateSheets(one), /list of scenes/);
});

test("a number that differs, an end that is missing and a line that is there twice are errors", () => {
  assert.deepEqual(said(validateSheets([one, sheet("P-2", "P-1", "L-21", "P-3", "L-23")]).errors), ["P-1 links.B: This line is L-12 here and L-21 at links.A on P-2. Give both the same number"]);
  assert.deepEqual(said(validateSheets([one, sheet("P-2", "P-7", "L-12", "P-3", "L-23")]).errors), ["P-1 links.B: P-2 has no link from P-1 for L-12. Add one there"]);
  // Both say that the line leaves for the other.
  const wrongWay = sheet("P-2", "P-7", "L-72", "P-1", "L-12");
  assert.deepEqual(said(validateSheets([one, wrongWay]).errors), ["P-1 links.B: P-2 has no link from P-1 for L-12. Add one there", "P-2 links.B: P-1 has no link from P-2 for L-12. Add one there"]);
  const twice = structuredClone(one);
  twice.links.C = { to: "P-2", line: "L-12", at: [0, 200] };
  assert.deepEqual(said(validateSheets([twice, two]).errors), ["P-1 links.C: links.B already takes L-12 to P-2. Join the lines and use one link"]);
  assert.deepEqual(said(validateSheets([one, one]).errors), ["P-1 sheet: Two drawings have the number P-1"]);
});

test("a drawing with errors is reported once, and not blamed on its neighbours", () => {
  const broken = structuredClone(two);
  broken.symbols.V.id = "valve-gte";
  const { errors } = validateSheets([one, broken, { title: "No number", symbols: { V: { id: "valve-gate" } } }]);
  assert.deepEqual(errors.map(({ sheet, path }) => [sheet, path]), [["P-2", "symbols.V.id"], [2, "sheet"]]);
});

test("the two example sheets agree, and a change to one is found", () => {
  const pair = ["sludge-pumping", "sludge-thickening"].map(example);
  assert.ok(validateSheets(pair).ok);
  pair[1].links.IN.line = "100-WAS-310";
  assert.match(said(validateSheets(pair).errors).join(), /100-WAS-301 here and 100-WAS-310/);
});

test("instrument air goes through a solenoid valve to an actuator, and other signals do not", () => {
  const scene = (type) => ({
    title: "Air", symbols: {
      IA: { id: "inflow" }, SV: { id: "valve-3way", next: "IA.out", options: { actuator: { type: "solenoid" } } },
      XV: { id: "valve-ball", next: "SV.out", port: "in", gap: [60, 80], options: { actuator: { type: "pneumatic-cylinder" } } },
    }, lines: [{ path: ["IA", "SV", "XV"], type }],
  });
  for (const type of ["pneumatic", "hydraulic"]) assert.deepEqual(validateScene(scene(type)).errors, [], type);
  assert.ok(validateScene(scene("electric")).errors.length);
  const pump = scene("pneumatic");
  pump.symbols.IA = { id: "pump-centrifugal" };
  pump.symbols.SV.next = "IA.discharge";
  pump.lines[0].path[0] = "IA.discharge";
  assert.match(errorsOf(pump), /carries the process, so a pneumatic line does not join it/);
});

test("pipes leave a valve along the pipe, however wide its actuator is", () => {
  const { places, svg } = renderScene({ title: "Spring", symbols: {
    A: { id: "valve-ball", options: { actuator: { type: "pneumatic-cylinder", modifiers: ["modifier-spring-return"] } } }, B: { id: "valve-gate", next: "A.out", gap: 60 },
  }, lines: [{ path: ["A.out", "B.in"], type: "process" }] });
  assert.equal(places.A[1], places.B[1]);
  assert.ok(svg.includes(`<path d="M${places.A[0] + 8} ${places.A[1]} L${places.B[0] - 8} ${places.B[1]}" />`));
});

test("a tag does not cover the NC of a closed valve", () => {
  const { svg } = renderScene({ title: "NC", symbols: { V: { id: "valve-butterfly", closed: true, tag: "V-1" } } });
  const at = (word) => svg.match(new RegExp(`<text x="([\\d.]+)" y="([\\d.]+)"[^>]*>${word}<`)).slice(1).map(Number);
  const [tag, nc] = [at("V-1"), at("NC")];
  assert.ok(Math.abs(tag[1] - nc[1]) >= 10 || Math.abs(tag[0] - nc[0]) >= 20);
});
