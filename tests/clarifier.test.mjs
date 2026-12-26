import assert from "node:assert/strict";
import { test } from "node:test";
import { assetDrawings, assetSheet, assetSheetHtml, compactView, composeStructure, createStructureModel, moveCut, projectStructure, structureSchema, validateStructure } from "../src/index.mjs";

const LAUNDERS = { count: 3, lengthM: 6, widthM: 0.45, depthM: 0.6 };
const build = (construction = {}, options = {}) => createStructureModel("primary-clarifier", { construction, lengthM: 25, widthM: 5, ...options });
const cut = (model, id, at, options) => projectStructure(moveCut(model, id, at), { view: "section", cut: id, beyond: true, ...options });
const close = (a, b, why = "", by = 1e-6) => assert.ok(Math.abs(a - b) < by, `${why} ${a} is not ${b}`);
const area = (ring) => Math.abs(ring.reduce((sum, [x, y], i) => sum + x * ring[(i + 1) % ring.length][1] - y * ring[(i + 1) % ring.length][0], 0)) / 2;
const levelAt = (line, u) => { const i = Math.max(1, line.findIndex(([v]) => v >= u)), [[a, za], [b, zb]] = [line[i - 1], line[i]]; return a === b ? zb : za + (zb - za) * (u - a) / (b - a); };
const FULL = { hopper: { widthM: "full" }, floorSlope: 0.01, launders: LAUNDERS };

test("the settings are opt-in: without them, or with nothing in them, the clarifier is drawn as before", () => {
  const drawn = (construction) => assetDrawings(build(construction), { equipment: true }).map(({ svg }) => svg);
  const plain = drawn(true);
  for (const same of [{}, { hopper: {} }, { floorSlope: 0 }, { launders: null, hopper: undefined }]) assert.deepEqual(drawn(same), plain);
  const { construction: c } = build(true);
  assert.ok(!c.launders && !c.scumPipe && !c.hopper.custom);
  assert.deepEqual([c.levels.hopperBottomRL, c.levels.hopperLipRL, c.levels.outletFloorRL], [100, 101, 101]);
  assert.throws(() => createStructureModel("anoxic-tank", { construction: { floorSlope: 0.01 } }), /Unknown construction field floorSlope/);
});

test("a hopper is as wide as it is asked to be, whatever its long section, and as deep as it is asked to be", () => {
  const plain = build(true).construction.hopper, wide = build({ hopper: { widthM: 3 } }).construction.hopper, deep = build({ hopper: { depthM: 1.5 } }).construction.hopper;
  close(plain.widthM, 0.6 + 2 / Math.tan(Math.PI / 3));
  for (const key of ["depthM", "lengthM", "bottomLengthM", "inletAngleDeg", "outletAngleDeg"]) close(wide[key], plain[key], key);
  assert.equal(wide.widthM, 3);
  close(wide.sideAngleDeg, 60);
  assert.equal(deep.depthM, 1.5);
  close(deep.bottomWidthM, 0.6);
  close(deep.sideAngleDeg, 60);
  const full = build({ hopper: { widthM: "full", bottomWidthM: 2 } });
  assert.ok(full.construction.hopper.fullWidth);
  assert.deepEqual([full.civil.pit.rim[1], full.civil.pit.rim[3]], [0, 5]);
  close(full.construction.hopper.sideAngleDeg, Math.atan(1 / 1.5) * 180 / Math.PI);
  // Upright against the walls: a trough.
  const box = build({ hopper: { widthM: "full", sideAngleDeg: 90, inletAngleDeg: 90, outletAngleDeg: 50 } }).construction.hopper;
  close(box.volumeM3, 5 * (0.6 + (0.6 + 1 / Math.tan(50 * Math.PI / 180))) / 2);
});

test("the same hopper is in the plan, the long section and the cross-section, with its pipe at the lowest point", () => {
  for (const hopper of [{ widthM: 4, depthM: 1.4, bottomWidthM: 1.5, bottomLengthM: 0.8 }, { widthM: "full" }, { widthM: 4.9, depthM: 0.6 }, { widthM: "full", sideAngleDeg: 90, inletAngleDeg: 90 }, { inletAngleDeg: 75, outletAngleDeg: 50, sideAngleDeg: 55 }]) for (const floorSlope of [0, 0.02]) {
    const model = build({ hopper, floorSlope }), { civil: { pit, floorAt }, construction: { hopper: h, levels, slabM } } = model, [x, y, z] = model.ports.find(({ id }) => id === "sludge-out").anchorM;
    const plan = projectStructure(model, { view: "plan" }).primitives, ring = (id) => plan.find((one) => one.id === id).points;
    for (const [id, [x0, y0, x1, y1]] of [["sump-rim", pit.rim], ["hopper-bottom", pit.bounds]]) assert.deepEqual(ring(id), [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
    close(pit.rim[2] - pit.rim[0], h.lengthM); close(pit.rim[3] - pit.rim[1], h.widthM);
    close(floorAt(x, y), z); close(z, levels.hopperBottomRL);
    const along = projectStructure(model, { view: "section" }).floor, across = projectStructure(model, { view: "section", cut: "B-B" }).floor;
    for (const [floor, k] of [[along, 0], [across, 1]]) {
      const low = floor.filter(([, v]) => Math.abs(v - z) < 1e-9).map(([u]) => u);
      close(Math.min(...low), pit.bounds[k]); close(Math.max(...low), pit.bounds[k + 2]);
      if (pit.rim[k + 2] > pit.bounds[k + 2]) close(levelAt(floor, pit.rim[k + 2]), levels.hopperLipRL);
    }
    // The volume is that of the space under the lip.
    const n = 400; let sum = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) sum += Math.max(0, levels.hopperLipRL - floorAt((i + 0.5) / n * h.lengthM, (j + 0.5) / n * 5));
    close(sum * h.lengthM * 5 / n ** 2, h.volumeM3, "volume", h.volumeM3 * 0.003);
    // Everywhere, the slab is at least as thick as it is said to be.
    for (const [id, extent, places] of [["A-A", 25, [0.05, 0.4, 1, 2.5, 4.7]], ["B-B", 5, [0.1, 0.5, 1, 1.5, 2, 5, 20]]]) for (const at of places) {
      const shown = cut(model, id, at), under = shown.materials.find(({ id: name }) => name === "structure").rings.flat();
      for (let i = 1; i < 60; i++) {
        const u = extent * (i + 0.137) / 61, top = id === "A-A" ? floorAt(u, at) : floorAt(at, u);
        if (Math.abs(u - (id === "A-A" ? x : y)) < 0.15) continue;
        const crossings = shown.materials[0].rings.flatMap((points) => points.flatMap((b, k) => { const a = points[(k + points.length - 1) % points.length]; return (a[0] - u) * (b[0] - u) < 0 ? [a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0])] : []; }));
        const below = Math.min(...crossings), above = Math.min(...crossings.filter((v) => v > below + 1e-6));
        close(above, top, `${id} ${at} floor at ${u}`);
        assert.ok(top - below >= slabM - 1e-6, `${id} at ${at}: ${top - below} thick at ${u}`);
      }
      assert.ok(under.flat().every(Number.isFinite));
    }
  }
});

test("a hopper that cannot be is refused, and says why", () => {
  for (const [hopper, message] of [
    [{ widthM: 6 }, /6 m wide at its lip, and the tank only 5 m/], [{ widthM: 1 }, /hopper\.widthM 1 m is too small: its sides take 1\.155 m/], [{ widthM: 2, bottomWidthM: 3 }, /wider than/],
    [{ widthM: 3, bottomWidthM: 1, sideAngleDeg: 60 }, /do not meet/], [{ depthM: 3 }, /leaves less than/], [{ depthM: -1 }, /depthM must be a positive/], [{ widthM: "wide" }, /or "full"/],
    [{ bottomWidthM: 0.1 }, /sludge pipe/], [{ widthM: 3, sideAngleDeg: 90 }, /need a wall/], [{ outletAngleDeg: 90 }, /cannot be upright/], [{ lengthM: 24, bottomLengthM: 20 }, /no room for the scraper/], [{ lengthM: 30 }, /30 m long at its lip/],
    [{ width: 3 }, /Unknown hopper field width/], [{ sideAngleDeg: 95 }, /at most 90/]]) assert.throws(() => build({ hopper }), message, JSON.stringify(hopper));
  assert.throws(() => build({ hopper: 3 }), /must be an object/);
});

test("a sloped floor meets the hopper, and the slab, the water and the scraper follow it", () => {
  for (const floorSlope of [0.01, 0.05]) for (const hopper of [undefined, { widthM: "full", depthM: 0.8 }]) {
    const model = build({ floorSlope, hopper }), { construction: { levels, slabM }, civil: { pit, floorAt, primitives } } = model, lip = pit.rim[2];
    close(levels.outletFloorRL, levels.hopperLipRL + floorSlope * (25 - lip));
    close(levels.hopperLipRL, 100 + pit.rise);
    close(floorAt(lip - 1e-7, 2.5), floorAt(lip + 1e-7, 2.5), "no gap");
    const along = projectStructure(model, { view: "section" });
    close(levelAt(along.floor, lip), levels.hopperLipRL);
    close(along.floor.at(-1)[1], levels.outletFloorRL);
    assert.ok(along.wet.some(([u, z]) => Math.abs(u - 25) < 1e-9 && Math.abs(z - levels.outletFloorRL) < 1e-9), "the water ends at the floor");
    const surface = along.levels[0]; assert.equal(surface.rl, 103.75);
    for (const at of [5, 12, 22]) {
      const across = cut(model, "B-B", at), zs = across.materials[0].rings.flat().map(([, z]) => z);
      close(across.floor[0][1], levels.hopperLipRL + floorSlope * (at - lip));
      close(across.floor[0][1] - Math.min(...zs), slabM * Math.hypot(1, floorSlope));
    }
    // The flights clear the slab along their whole thickness, and the chain keeps its distance from it.
    const flights = primitives.filter(({ id }) => id === "scraper-flight"), low = flights.filter(({ run }) => run === "out");
    assert.ok(low.length > 5);
    for (const { min, max } of flights) assert.ok(min[2] > floorAt(max[0], 2.5) + 0.02);
    const wheels = primitives.filter(({ id }) => id === "sprocket-shaft").map(({ x, z }) => z - floorAt(x, 2.5));
    close(wheels[0], 0.4); close(wheels[1], 0.4);
  }
  assert.throws(() => build({ floorSlope: -0.01 }), /from 0 to 0\.1/);
  assert.throws(() => build({ floorSlope: 1 }), /0\.01 is 1 in 100/);
  assert.throws(() => build({ floorSlope: 0.1 }), /hopper lip is at RL 101 m and the floor at the outlet at RL 103\.325 m/);
  const shifted = build({ floorSlope: 0.01 }, { floorRL: 50, water: { wlRL: 53.75 } }).construction.levels;
  close(shifted.hopperLipRL, 51);
});

test("three launders come out of the outlet channel, in the plan and in both sections", () => {
  const model = build(FULL), { construction: { launders, launder, levels }, civil, water: { wlRL: WL } } = model, edge = 25 - launder.widthM;
  assert.deepEqual(launders.parts.map(({ id }) => id), ["launder-1", "launder-2", "launder-3"]);
  close(launders.channelEdgeX, edge); close(launders.upstreamX, edge - 6);
  for (const { min, max } of launders.parts) { close(max[0] - min[0], 6); close(max[1] - min[1], 0.45); close(max[2] - min[2], 0.6); assert.equal(max[2], WL); }
  const ids = (shown) => new Set(shown.primitives.map(({ partId }) => partId).filter(Boolean)), plan = projectStructure(model, { view: "plan" });
  assert.deepEqual([...ids(plan)].sort(), ["launder-1", "launder-2", "launder-3", "scum-baffle", "scum-pipe"]);
  for (const { id, min, max } of launders.parts) {
    const points = plan.primitives.filter(({ partId }) => partId === id).flatMap((one) => one.points);
    close(Math.min(...points.map(([x]) => x)), min[0]); close(Math.min(...points.map(([, y]) => y)), min[1]); close(Math.max(...points.map(([, y]) => y)), max[1]);
  }
  // Across: three troughs, and the water between them. What is cut is their walls and floor.
  const cutFaces = (shown) => shown.primitives.filter(({ id, role }) => id === "outlet-launder" && role === "section");
  const across = cut(model, "B-B", 21), t = launders.thicknessM;
  assert.equal(cutFaces(across).length, 3);
  for (const { points } of cutFaces(across)) close(area(points), 0.45 * 0.6 - (0.45 - 2 * t) * (0.6 - t));
  close(area(across.wet), 5 * (WL - across.floor[0][1]) - 3 * 0.45 * 0.6);
  assert.equal(across.levels[0].segments.length, 4);
  // Their end walls are solid, before them there is nothing cut, and in the channel's lip there are three openings.
  close(area(cutFaces(cut(model, "B-B", launders.upstreamX + t / 2))[0].points), 0.45 * 0.6);
  assert.equal(cutFaces(cut(model, "B-B", launders.upstreamX - 0.1)).length, 0);
  assert.equal(cutFaces(cut(model, "B-B", 24.8)).length, 0);
  const lip = cut(model, "B-B", edge + 0.05).materials.at(-1).rings[0], openings = lip.filter(([, z]) => Math.abs(z - levels.launderInvertRL) < 1e-9);
  assert.equal(openings.length, 6);
  // Along: through the middle of one, through its side, and between two.
  const along = (y) => cut(model, "A-A", y), rings = (y) => along(y).materials.at(-1).rings[0], channel = area(rings(1.6));
  close(area(rings(2.5)), channel + 6 * t + (0.6 - t) * t - launder.thicknessM * (launder.depthM - launder.thicknessM));
  close(area(rings(2.5 - 0.2)), channel + 6 * 0.6);
  assert.equal(cutFaces(along(1.6)).length, 0);
  assert.ok(along(1.6).primitives.some(({ partId, beyond }) => partId === "launder-2" && beyond), "the next one shows past the cut");
  assert.ok(!along(4.8).primitives.some(({ id }) => id === "outlet-launder"));
  // The launders never fall below the channel's floor, and never touch the scraper.
  assert.ok(levels.launderInvertRL >= levels.channelInvertRL - 1e-9);
  assert.ok(civil.primitives.filter(({ id }) => id === "scraper-flight").every(({ max }) => max[2] < levels.launderUndersideRL));
  const svg = assetDrawings(model, { equipment: true }).map((one) => one.svg);
  for (const id of ["launder-1", "launder-3", "scum-baffle", "scum-pipe"]) assert.ok(svg.at(1).includes(`data-part="${id}"`), id);
  assert.ok(composeStructure(model, { view: "plan" }).svg.includes('data-part="launder-2"'));
  assert.ok(compactView(model, { view: "plan" }).svg.includes('data-part="launder-3"'));
});

test("longer launders move the scum baffle and the pipe before it by as much", () => {
  const at = (lengthM) => {
    const model = build({ launders: { ...LAUNDERS, lengthM } }), one = (id) => model.civil.primitives.find((part) => part.id === id);
    return { x0: model.construction.launders.upstreamX, baffle: one("scum-baffle").min[0], pipe: one("scum-pipe").x, port: model.ports.find(({ id }) => id === "scum-out").anchorM[0] };
  };
  const [short, long] = [at(4), at(9.5)];
  for (const key of ["x0", "baffle", "pipe", "port"]) close(short[key] - long[key], 5.5, key);
  for (const { x0, baffle, pipe, port } of [short, long]) assert.ok(pipe < baffle && baffle < x0 && pipe === port);
  assert.throws(() => build({ launders: LAUNDERS }, { portAnchors: { "scum-out": [20, 5, 103.75] } }), /before the scum baffle/);
});

test("launders that do not fit are refused, and say why", () => {
  for (const [change, message] of [[{ count: 8 }, /8 launders 0\.45 m wide do not fit across 5 m/], [{ widthM: 1.6 }, /1\.467 m wide at most/], [{ lengthM: 23 }, /22\.22 m long at most/], [{ depthM: 2.5 }, /into the scraper/],
    [{ widthM: 0.2 }, /leave no channel inside/], [{ count: 0 }, /Leave launders out/], [{ count: 1.5 }, /whole number/], [{ depthM: undefined }, /also needs depthM/], [{ thickness: 1 }, /Unknown launders field thickness/], [{ lengthM: 0.1 }, /too short/]]) {
    assert.throws(() => build({ launders: { ...LAUNDERS, ...change } }), message, JSON.stringify(change));
  }
  assert.doesNotThrow(() => build({ launders: { ...LAUNDERS, lengthM: 22.22 } }));
});

test("the sheet names the parts and gives the sizes and levels that were set", () => {
  const model = build(FULL), sheet = assetSheet(model, { equipment: true }), names = sheet.parts.map(({ name }) => name);
  for (const name of ["Outlet launders", "Outlet channel", "Scum baffle", "Scum pipe"]) assert.ok(names.includes(name), name);
  const sizes = Object.fromEntries(sheet.sizes);
  assert.deepEqual([sizes["Hopper lip"], sizes["Floor at the outlet"], sizes["Floor fall to the hopper"], sizes["Launders, length × width × depth"]], ["RL 101.00 m", "RL 101.23 m", "1 in 100", "3 of 6 × 0.45 × 0.6 m"]);
  assert.ok(sheet.notes.some((note) => /not shown/.test(note)));
});

test("at every size of the gallery's sliders and every section line it is drawn whole, or refused with a reason", () => {
  let drawn = 0, refused = 0;
  for (const construction of [FULL, { hopper: { widthM: 2.8, depthM: 1.2, inletAngleDeg: 80 }, floorSlope: 0.03 }, { launders: { ...LAUNDERS, count: 1 } }]) {
    for (const lengthM of [9, 18, 25, 45]) for (const widthM of [3, 5, 11]) for (const depthM of [3, 4.6, 9]) {
      let model;
      try { model = build(construction, { lengthM, widthM, depthM, water: { wlRL: 100 + depthM - 0.85 } }); } catch (error) {
        assert.ok(error instanceof RangeError && /RL|room|fit|wide/.test(error.message), error.message);
        refused++;
        continue;
      }
      drawn++;
      for (const part of [0.02, 0.3, 0.5, 0.88, 0.98]) {
        const moved = moveCut(moveCut(model, "A-A", widthM * part), "B-B", lengthM * part);
        for (const equipment of [true, false]) {
          const sheet = assetSheet(moved, { equipment });
          if (part === 0.3) assert.doesNotMatch(assetSheetHtml(moved, { equipment }), /NaN|Infinity|undefined/);
          assert.deepEqual(sheet.figures.flatMap(({ callouts = [] }) => callouts.map(({ number }) => number)).sort((a, b) => a - b), sheet.parts.map(({ number }) => number));
        }
        for (const [id, extent] of [["A-A", lengthM], ["B-B", widthM]]) for (const [u, z] of projectStructure(moved, { view: "section", cut: id, beyond: true }).materials.flatMap(({ rings }) => rings).flat()) {
          assert.ok(u >= -0.3 - 1e-6 && u <= extent + 0.3 + 1e-6 && z >= 100 - 0.4 - 1e-6 && z <= 100 + depthM + 1e-6, `${id} ${u} ${z}`);
        }
      }
    }
  }
  assert.ok(drawn > 50 && refused > 10, `${drawn} drawn, ${refused} refused`);
});

test("the schema lists the settings, and a check names the one that is wrong", () => {
  const { inputs } = structureSchema("primary-clarifier", { construction: FULL, lengthM: 25, widthM: 5 }), of = (path) => inputs.find((one) => one.path === `construction.${path}`);
  assert.deepEqual([of("hopper.widthM").default, of("floorSlope").default, of("floorSlope").maximum, of("launders.count").default], [5, 0.01, 0.1, 3]);
  assert.ok(structureSchema("primary-clarifier").inputs.some(({ path }) => path === "construction.launders.lengthM"));
  assert.ok(!structureSchema("anoxic-tank").inputs.some(({ path }) => path.startsWith("construction.hopper")));
  for (const [construction, path] of [[{ hopper: { widthM: 60 } }, "hopper"], [{ floorSlope: 3 }, "floorSlope"], [{ floorSlope: 0.1 }, "floorSlope"], [{ launders: { ...LAUNDERS, lengthM: 24 } }, "launders"], [{ launders: { ...LAUNDERS, count: 20 } }, "launders"]]) {
    const { ok, errors } = validateStructure("primary-clarifier", { construction, lengthM: 25, widthM: 5 });
    assert.deepEqual([ok, errors[0].path], [false, `construction.${path}`], errors[0].message);
  }
});
