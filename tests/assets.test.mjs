import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { seenBeyond } from "../src/structure-beyond.mjs";
import { CONSTRUCTION_DEFAULTS, EQUIPMENT, EQUIPMENT_DETAILS, EQUIPMENT_SETTINGS, assetDrawings, assetSheet, assetSheetHtml, createStructureModel, equipmentView, moveCut, projectStructure } from "../src/index.mjs";

const structures = Object.keys(CONSTRUCTION_DEFAULTS).map((kind) => createStructureModel(kind, { construction: true }));

test("every asset has a drawing of itself, with or without its notes, and a sheet", () => {
  for (const [asset, options] of [...Object.keys(EQUIPMENT).map((id) => [id]), ...structures.flatMap((model) => [[model, {}], [model, { equipment: true }]])]) {
    const sheet = assetSheet(asset, options), html = assetSheetHtml(asset, options);
    assert.doesNotMatch(html, /NaN|Infinity|undefined/, sheet.id);
    assert.ok(sheet.parts.every(({ name, known }) => name && known), sheet.id);
    // Each part is numbered once, and every number is in one of the drawings.
    const numbers = sheet.figures.flatMap(({ callouts = [] }) => callouts.map(({ number }) => number)).sort((a, b) => a - b);
    assert.deepEqual(numbers, sheet.parts.map(({ number }) => number), sheet.id);
    const [noted, bare] = [true, false].map((annotated) => assetDrawings(asset, { ...options, annotated }));
    assert.equal(noted.length, sheet.figures.length);
    for (const { svg } of noted) assert.match(svg, /viewBox="0 0 560 440"/);
    for (const { svg } of bare) assert.doesNotMatch(svg, /<text/);
  }
  assert.throws(() => assetSheet("pump"), /Unknown equipment/);
  assert.throws(() => equipmentView("pump-submersible", "bottom"), /Unknown view/);
  assert.throws(() => assetSheet(createStructureModel("anoxic-tank")), /needs a construction/);
});

test("dimensions on an equipment sheet measure what they say", () => {
  for (const id of Object.keys(EQUIPMENT)) {
    for (const { axis, from, to, text } of assetSheet(id).figures[1].dimensions) {
      const k = axis === "x" ? 0 : 1;
      assert.ok(Math.abs(Math.abs(to[k] - from[k]) - Number(text.match(/\d+/)[0])) < 1.5, `${id} ${text}`);
    }
  }
});

test("a structure without its equipment keeps its concrete, openings and water, and nothing else", () => {
  const built = new Set(["section-shell", "wall-outside", "footprint", "internal-concrete", "construction-joint", "launder", "wall-pipe", "floor-pipe", "sump-rim", "hopper-bottom", "corner-benching", "break-line", "coping"]);
  for (const model of structures) for (const view of ["section", "plan"]) {
    const all = projectStructure(model, { view }), bare = projectStructure(model, { view, equipment: false });
    assert.ok(bare.primitives.every(({ id }) => built.has(id)), `${model.kind} ${view}`);
    assert.deepEqual([bare.materials, bare.wet], [all.materials, all.wet]);
    assert.equal(bare.decanter, null);
    assert.ok(!("pumps" in bare));
  }
  assert.throws(() => projectStructure(createStructureModel("anoxic-tank"), { view: "section", equipment: false }), /with a construction/);
});

test("a line past the cut stops where something nearer covers it", () => {
  const box = (x0, x1, id) => ({ type: "path", closed: true, points: [[x0, 0], [x1, 0], [x1, 2], [x0, 2]], id });
  const seen = seenBeyond([box(4, 6, "cut")], [{ depth: 1, shapes: [{ type: "path", points: [[0, 1], [10, 1]], id: "pipe" }] }]);
  const spans = seen.map(({ points }) => points.map(([x]) => x).sort((a, b) => a - b)).map((xs) => [xs[0], xs.at(-1)]).sort((a, b) => a[0] - b[0]);
  assert.equal(spans.length, 2);
  [[0, 4], [6, 10]].forEach((span, i) => span.forEach((x, j) => assert.ok(Math.abs(spans[i][j] - x) < 0.01)));
});

const cutAt = (model, id, at, options) => projectStructure(moveCut(model, id, at), { view: "section", cut: id, beyond: true, ...options });
const near = (a, b, why) => assert.ok(Math.abs(a - b) < 1e-6, `${why ?? ""} ${a} is not ${b}`);

test("either section line of every structure can be moved from wall to wall", () => {
  for (const model of structures) {
    const { kind, geometry: { lengthM: L, widthM: W, floorRL: F, wallTopRL: T } } = model, { wallM, slabM, pipe, overheadM } = model.construction;
    for (const [id, across, extent] of [["A-A", W, L], ["B-B", L, W]]) for (const part of [0.01, 0.12, 0.3, 0.49, 0.5, 0.7, 0.95, 0.99]) for (const equipment of [true, false]) {
      const shown = cutAt(model, id, across * part, { equipment }), out = wallM + pipe.projectionM + 1e-6;
      for (const one of shown.primitives) for (const [u, z] of one.points ?? [one.centre ?? one.at]) {
        assert.ok(u >= -out && u <= extent + out && z >= F - slabM - pipe.belowM - 1e-6 && z <= T + overheadM + 1e-6, `${kind} ${id} at ${part}: ${one.id} ${u}, ${z}`);
      }
      assert.ok(shown.materials.flatMap(({ rings }) => rings).flat(2).every(Number.isFinite));
      if (id === "A-A" && equipment) assert.doesNotMatch(assetSheetHtml(moveCut(model, id, across * part), { equipment }), /NaN|Infinity|undefined/);
    }
  }
  for (const one of structures) assert.ok(!assetSheet(one).notes.some((note) => /has been moved/.test(note)), one.kind);
  assert.ok(assetSheet(moveCut(structures[0], "B-B", 2)).notes.some((note) => /has been moved/.test(note)));
  const [model] = structures;
  for (const at of [0, 6, -1, NaN, "2"]) assert.throws(() => moveCut(model, "A-A", at), /must be between/);
  assert.throws(() => moveCut(model, "C-C", 1), /Unknown section cut/);
  assert.ok(model.cuts[0].step, "the model itself is left as it was");
  assert.equal(moveCut(model, "A-A", 2).cuts[0].step, undefined);
});

test("a moved cut is the same as one the model was made with", () => {
  for (const { kind, geometry: { widthM: W, lengthM: L } } of structures) {
    const made = createStructureModel(kind, { construction: true, cuts: { "A-A": [[0, W * 0.4], [L, W * 0.4]] } });
    assert.deepEqual(projectStructure(made, { view: "section", beyond: true }), cutAt(createStructureModel(kind, { construction: true }), "A-A", W * 0.4));
  }
});

test("a round tank off its middle is cut along a chord, in either direction", () => {
  const model = createStructureModel("secondary-clarifier", { construction: true, lengthM: 9, widthM: 9 }), { launder, wallM } = model.construction, R = 4.5;
  for (const id of ["A-A", "B-B"]) for (const off of [-4.2, -3, -0.5, 0.5, 3, 4.2]) {
    const shown = cutAt(model, id, R + off), half = Math.sqrt(R * R - off * off), outer = Math.sqrt((R + wallM) ** 2 - off * off);
    near(shown.span[0], R - half, id);
    const us = shown.materials.flatMap(({ rings }) => rings).flat().map(([u]) => u);
    near(Math.max(...us), R + outer, id);
    for (const [u, z] of shown.floor) near(z, model.civil.floorAt(...id === "A-A" ? [u, R + off] : [R + off, u]));
    // In the channel there is no open water, and nearer the middle it lies between the two lips.
    const inner = R - launder.widthM, segments = shown.levels[0].segments;
    if (Math.abs(off) > inner) assert.deepEqual(segments, []);
    else near(segments[0][1] - segments[0][0], 2 * Math.sqrt(inner ** 2 - off * off));
  }
  const ids = (off) => new Set(cutAt(model, "A-A", R + off).primitives.map(({ id }) => id));
  assert.ok(ids(-2).has("feedwell") && ids(-2).has("scraper-arm") && ids(-2).has("outside"));
  assert.ok(!ids(2).has("feedwell") && !ids(2).has("scraper-arm") && !ids(2).has("outside"), "what is behind the reader is not drawn");
});

test("a cut beside the middle of a pipe opens the wall less, and one past it not at all", () => {
  const model = createStructureModel("anoxic-tank", { construction: true }), z = model.ports[0].anchorM[2];
  const opening = (off) => {
    const zs = cutAt(model, "A-A", 3 + off).materials[0].rings.flat().filter(([u, v]) => u < 0 && Math.abs(v - z) < 0.2).map(([, v]) => v);
    return zs.length ? Math.max(...zs) - Math.min(...zs) : 0;
  };
  near(opening(0), 0.3);
  near(opening(0.09), 0.24);
  assert.equal(opening(0.16), 0);
});

test("the slab is thicker where a cut goes across the slope of its floor", () => {
  const settler = createStructureModel("tube-settler", { construction: true }), under = (at) => Math.min(...cutAt(settler, "B-B", at).materials[0].rings.flat().map(([, z]) => z));
  near(settler.civil.floorAt(2.4, 1) - under(2.4), 0.4 * Math.SQRT2);
  near(settler.civil.floorAt(4.5, 1) - under(4.5), 0.4);
});

test("the carriers of an MBBR end at its screen", () => {
  const mbbr = (x) => projectStructure(createStructureModel("mbbr-reactor", { construction: true, cuts: { "B-B": [[x, 0], [x, 6]] } }), { view: "section", cut: "B-B" }).primitives.some(({ id }) => id === "carrier");
  assert.deepEqual([mbbr(5), mbbr(11.6)], [true, false]);
});

test("the water stands lower past an overflow wall or a screen, and a cut there shows it", () => {
  for (const kind of ["receiving-chamber", "stilling-chamber", "screen-channel-assembly", "disc-filter"]) {
    const model = createStructureModel(kind, { construction: true }), { drop } = model.construction, { lengthM: L, widthM: W } = model.geometry, WL = model.water.wlRL;
    const [before, after] = cutAt(model, "A-A", W / 2).levels;
    assert.ok(before.rl === WL && after.rl === drop.tailRL && drop.tailRL < WL, kind);
    near(before.segments.at(-1)[1], drop.from, kind);
    near(after.segments[0][0], drop.to, kind);
    // Across, there is one level or the other.
    const high = (at) => Math.max(...cutAt(model, "B-B", at).wet.map(([, z]) => z));
    near(high(drop.from - 0.05), WL, kind);
    near(high(drop.to + 0.05), drop.tailRL, kind);
    assert.ok(drop.to < L);
  }
  // The discs stay under water, and the header goes through a hole in the partition.
  const { discs, crossWall } = createStructureModel("disc-filter", { construction: true }).construction;
  assert.ok(discs.z + discs.radius < 102.95 && Math.abs(crossWall.hole.z - discs.z) < 1e-9);
});

test("a screen channel is open at both ends and straight for five widths before its screen", () => {
  const model = createStructureModel("screen-channel-assembly", { construction: true }), { rack } = model.construction, { widthM: W, floorRL: F, wallTopRL: T } = model.geometry;
  assert.ok(rack.foot - rack.gates[0] >= 5 * W);
  assert.ok(model.civil.floorAt(0, W / 2) > model.civil.floorAt(10, W / 2), "the floor falls through the screen");
  // Lengthwise only the slab is cut. Across there are two walls on it.
  const top = (id, at) => Math.max(...cutAt(model, id, at).materials.flatMap(({ rings }) => rings).flat().map(([, z]) => z));
  assert.ok(top("A-A", W / 2) < F + 0.2);
  near(top("B-B", 3), T);
});

test("the corners of a detritor are benched outside the sweep of its rake, and nowhere else", () => {
  const model = createStructureModel("square-detritor", { construction: true }), { centre: [, y], radius } = model.construction.corners;
  const benched = (id, at) => cutAt(model, id, at).materials.filter(({ id: part }) => part === "benching").flatMap(({ rings }) => rings).flat();
  for (const [u] of benched("A-A", 0.5)) assert.ok(u <= model.geometry.lengthM - model.construction.launder.widthM + 1e-5);
  assert.ok(benched("A-A", 0.1).length > benched("A-A", y).length);
  assert.ok(benched("A-A", y).every(([u]) => Math.abs(u - model.construction.corners.centre[0]) >= radius - 0.2));
});

test("the saved catalogue lists every asset, and its files are there", () => {
  const root = new URL("../drawings/assets/", import.meta.url), { equipment, structures: tanks } = JSON.parse(readFileSync(new URL("catalogue.json", root), "utf8"));
  assert.deepEqual(equipment.map(({ id }) => id), Object.keys(EQUIPMENT));
  assert.equal(tanks.length, 2 * structures.length);
  for (const { sheet, views } of [...equipment, ...tanks]) for (const file of [sheet, ...views.map(({ file }) => file)]) assert.ok(existsSync(new URL(file, root)), file);
});

test("a page that draws its own section lines can leave them out of the plan", () => {
  const model = createStructureModel("asp-aeration-tank", { construction: true });
  const [marked, bare] = [true, false].map((cutMarks) => assetDrawings(model, { cutMarks }));
  const plan = (drawings) => drawings.find(({ id }) => id.endsWith("plan")).svg;
  for (const letter of ["A", "B"]) {
    assert.equal(plan(marked).split(`>${letter}</text>`).length - 1, 2);
    assert.ok(!plan(bare).includes(`>${letter}</text>`));
  }
  for (const [i, { id, svg }] of marked.entries()) if (!id.endsWith("plan")) assert.equal(bare[i].svg, svg);
});

test("equipment can be changed to either end of its settings, and its dimensions still measure what they say", () => {
  assert.deepEqual(Object.keys(EQUIPMENT_SETTINGS), Object.keys(EQUIPMENT));
  for (const [id, own] of Object.entries(EQUIPMENT_SETTINGS)) {
    const before = assetDrawings(id).map(({ svg }) => svg), at = (pick) => Object.fromEntries(own.map((one) => [one.key, pick(one)]));
    for (const settings of [at(({ min }) => min), at(({ max }) => max), ...own.flatMap(({ key, min, max }) => [{ [key]: min }, { [key]: max }])]) {
      const drawings = assetDrawings(id, { settings }).map(({ svg }) => svg), why = `${id} ${JSON.stringify(settings)}`;
      for (const svg of drawings) assert.doesNotMatch(svg, /NaN|Infinity|undefined/, why);
      if (own.some(({ key, value }) => settings[key] !== undefined && settings[key] !== value)) assert.notDeepEqual(drawings, before, why);
      for (const { axis, from, to, text } of assetSheet(id, { settings }).figures[1].dimensions) {
        const k = axis === "x" ? 0 : 1;
        assert.ok(Math.abs(Math.abs(to[k] - from[k]) - Number(text.match(/\d+/)[0])) < 1.5, `${why} ${text}`);
      }
    }
    // A change is for one drawing only: the asset is itself again afterwards, and also after a setting that is refused.
    assert.throws(() => assetDrawings(id, { settings: { [own[0].key]: own[0].max + 1 } }), /must be from/);
    assert.throws(() => assetDrawings(id, { settings: { colour: 1 } }), /Unknown setting colour/);
    assert.deepEqual(assetDrawings(id, { settings: at(({ value }) => value) }).map(({ svg }) => svg), before, id);
    assert.deepEqual(assetDrawings(id).map(({ svg }) => svg), before, id);
  }
  assert.throws(() => assetSheet("filter-press", { settings: { plates: 9.5 } }), /whole number/);
  assert.throws(() => assetSheet(structures[0], { settings: {} }), /Only equipment takes settings/);
});

test("shapes carry the number of their part only when a page asks for it", () => {
  for (const id of Object.keys(EQUIPMENT)) {
    const plain = assetDrawings(id), marked = assetDrawings(id, { parts: true }), numbers = new Set();
    for (const [i, { svg }] of marked.entries()) {
      for (const [, number] of svg.matchAll(/ data-part-number="([^"]*)"/g)) numbers.add(Number(number));
      assert.doesNotMatch(plain[i].svg, /data-part-number/);
      assert.equal(svg.replace(/ data-part-number="[^"]*"/g, ""), plain[i].svg, id);
    }
    assert.deepEqual([...numbers].sort((a, b) => a - b), EQUIPMENT[id].parts.map((_, i) => i + 1), id);
  }
});

test("a pump and a diffuser come apart in their section, with every number still on its part, and nothing flows", () => {
  for (const id of ["pump-submersible", "diffuser-disc"]) {
    const [whole, outside] = assetDrawings(id), [apart, same] = assetDrawings(id, { settings: { apart: 100 } });
    assert.notEqual(apart.svg, whole.svg);
    assert.equal(same.svg, outside.svg);
    assert.equal(equipmentView(id, "section", { apart: 100 }).fluid.length, 0);
    assert.equal(assetSheet(id, { settings: { apart: 100 } }).parts.length, assetSheet(id).parts.length);
  }
});

test("a close-up shows its place in the section, stays inside its window, and numbers only what is in it", () => {
  for (const [id, views] of Object.entries(EQUIPMENT_DETAILS)) {
    const [section] = assetDrawings(id), { parts, pieces, details } = assetSheet(id), shown = new Set();
    assert.deepEqual(details.map((one) => one.id), views.map((one) => `${id}-detail-${one.id}`));
    for (const [i, { id: detail }] of views.entries()) {
      const [ringed, close] = assetDrawings(id, { detail, parts: true }), { placements: [{ view }], callouts } = details[i];
      assert.equal(close.id, details[i].id);
      assert.notEqual(ringed.svg.replace(/ data-part-number="[^"]*"/g, ""), section.svg);
      const { centre: [x, z], radius } = view.primitives.at(-1), edge = radius * 1.0001;
      for (const one of view.primitives) for (const [u, v] of one.points ?? []) assert.ok(Math.hypot(u - x, v - z) <= edge, `${id} ${detail} ${one.id}`);
      for (const ring of [...view.fluid, ...view.materials.flatMap(({ rings }) => rings)]) for (const [u, v] of ring) assert.ok(Math.hypot(u - x, v - z) <= edge, `${id} ${detail}`);
      for (const { number } of callouts) {
        assert.ok(number >= 1 && number <= parts.length + pieces.length);
        assert.match(close.svg, new RegExp(` data-callout="${number}"`));
        shown.add(number);
        const own = [...parts, ...pieces][number - 1], marks = [...close.svg.matchAll(/<(?:path|circle)[^>]* data-feature="([^"]*)"[^>]*>/g)].filter(([mark]) => !mark.includes("data-callout"));
        assert.ok(marks.some(([mark, feature]) => feature === own.id && mark.includes(` data-part-number="${number}`)), `${id} ${detail}: ${own.name}`);
      }
    }
    for (const { number, name } of pieces) assert.ok(shown.has(number), `${id}: ${name} is in no close-up`);
    for (const { key, min, max } of EQUIPMENT_SETTINGS[id]) for (const value of [min, max]) for (const { svg } of assetDrawings(id, { settings: { [key]: value }, details: true })) assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
    assert.throws(() => assetDrawings(id, { detail: "nowhere" }), /Unknown close-up nowhere/);
  }
  // With the pump up, the coupling is left without its claw.
  const numbers = (settings) => assetSheet("pump-submersible", { settings }).details.at(-1).callouts.map(({ number }) => number);
  assert.ok(numbers().includes(10) && !numbers({ lift: 600 }).includes(10) && numbers({ lift: 600 }).includes(12));
});

test("a section line that moves in steps draws what one placed there at once does", () => {
  const all = (model, sheet) => assetDrawings(model, { equipment: true, cutMarks: false, sheet }).map(({ svg }) => svg);
  const tank = () => createStructureModel("mbbr-reactor", { construction: true });
  let moved = tank();
  for (const [id, at] of [["A-A", 1], ["A-A", 2.5], ["B-B", 4], ["A-A", 5], ["B-B", 7.5]]) {
    moved = moveCut(moved, id, at);
    const alone = moved.cuts.reduce((made, { id: one, perpendicular }) => moveCut(made, one, perpendicular), tank());
    const sheet = assetSheet(moved, { equipment: true }), before = JSON.stringify(sheet.figures);
    assert.deepEqual(all(moved, sheet), all(alone), `${id} at ${at}`);
    assert.equal(JSON.stringify(sheet.figures), before, "drawing leaves the sheet as it was");
  }
});
