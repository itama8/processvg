import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { SCREENING_CANDIDATES, SYMBOLS, placePoint, placeSymbol, symbolOptions, symbolSvg } from "../src/index.mjs";

const NAMES = new Set([...readFileSync(new URL("../docs/ports.md", import.meta.url), "utf8").matchAll(/^\| (`.*?) \|/gm)].flatMap(([, cell]) => [...cell.matchAll(/`([^`]+)`/g)].map(([, name]) => name)));
/** Every symbol in every way it can be placed as a schematic. */
const placings = [
  ...SYMBOLS.flatMap((symbol) => [{}, symbolOptions(symbol.id), ...Object.keys(symbol.pump?.variants ?? {}).map((variant) => ({ variant }))].map((options) => [symbol.id, options])),
  ...Object.keys(SCREENING_CANDIDATES).map((id) => [id, { variant: "candidate" }]),
];
const near = (a, b, note) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01, `${note}: ${a} is not ${b}`);

test("every port has one documented name, and no name is guessed", () => {
  for (const [id, options] of placings) {
    const placed = placeSymbol(id, {}, options), { connections } = placed, note = `${id} ${JSON.stringify(options)}`;
    const names = connections.map(({ name }) => name), words = connections.flatMap(({ name, also }) => [name, ...also]);
    assert.ok(names.every((name) => NAMES.has(name)), `${note}: ${names}`);
    assert.equal(new Set(words).size, words.length, note);
    assert.ok(connections.length >= placed.ports.length, note);
    for (const point of placed.ports) assert.ok(connections.some(({ at }) => at[0] === (point.point ?? point)[0] && at[1] === (point.point ?? point)[1]), note);
    for (const { at, name, also } of connections) {
      assert.ok(at.length === 2 && at.every(Number.isFinite), `${note} ${name}: ${at}`);
      for (const word of [name, ...also]) assert.deepEqual(placed.port(word), at, `${note} ${word}`);
    }
  }
  const without = SYMBOLS.filter(({ id }) => !placeSymbol(id).connections.length).map(({ id }) => id);
  assert.deepEqual(without.sort(), ["mixer", "modifier-spring-return", "screen-bar", "water-level"]);
});

test("ports move, scale and turn with their symbol", () => {
  const sides = new Set(["left", "right", "top", "bottom"]);
  for (const [id, options] of placings) for (const at of [{ x: 40, y: 70, s: 2 }, { x: 40, y: 70, q: 1 }, { x: 5, y: 9, s: 1.5, q: 2 }, { q: 3 }]) {
    const home = placeSymbol(id, {}, options).connections, there = placeSymbol(id, at, options);
    if (id.startsWith("inst-") || home.some(({ name }) => sides.has(name))) {
      for (const { name, at: [x, y] } of there.connections) {
        const dx = x - (at.x ?? 0), dy = y - (at.y ?? 0);
        assert.ok({ left: dx < 0, right: dx > 0, top: dy < 0, bottom: dy > 0 }[name], `${id} ${JSON.stringify(at)} ${name}`);
      }
    } else for (const { name, at: point } of home) near(there.port(name), placePoint(point, at), `${id} ${JSON.stringify(options)} ${JSON.stringify(at)} ${name}`);
  }
});

test("a signal joins the top of an actuator, and only one that a signal works", () => {
  assert.deepEqual(placeSymbol("act-motor").port("signal"), [0, -23]);
  assert.deepEqual(placeSymbol("valve-control", { q: 1 }).port("signal"), [17, 0]);
  assert.deepEqual(placeSymbol("operator-solenoid", { x: 10, y: 20 }).port("signal"), [10, 8]);
  for (const id of ["act-hand", "valve-float-operated", "valve-gate", "operator-gearbox"]) assert.throws(() => placeSymbol(id).port("signal"), /has no port "signal"/);
});

test("other words work, and unclear or unknown ones are refused with the names there are", () => {
  const pump = placeSymbol("pump-inline");
  assert.deepEqual(pump.port("inlet"), pump.port("suction"));
  assert.deepEqual(placeSymbol("blower-screw").port("air_outlet"), placeSymbol("blower-screw").port("Discharge"));
  assert.throws(() => placeSymbol("pump-eductor").port("in"), /It has: motive, suction, discharge/);
  assert.throws(() => placeSymbol("valve-gate").port("discharge"), /valve-gate has no port "discharge". It has: in, out/);
  assert.throws(() => placeSymbol("mixer").port("in"), /mixer has no ports/);
});

test("a placed symbol copies, compares and saves as before", () => {
  const placed = placeSymbol("valve-gate");
  assert.ok(!Object.keys(placed).some((key) => key === "port" || key === "connections"));
  placed.connections[0].at[0] = 99;
  assert.notEqual(placed.port("in")[0], 99);
});

test("the catalogue and the symbol files give the same names", () => {
  const { symbols } = JSON.parse(readFileSync(new URL("../drawings/symbols/catalogue.json", import.meta.url), "utf8"));
  for (const { id, connections, files } of symbols) {
    assert.deepEqual(connections, placeSymbol(id).connections, id);
    assert.deepEqual(files[0].ports, symbolSvg(id, files.length > 1 ? { closed: false } : {}).ports, id);
  }
});
