import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { closeUps, dialsOf, frameOf, boundsOf, topOf, viewAt, viewsOf } from "../lab/motion.mjs";
import { CITED, PAGES, SOURCES, readAt } from "../lab/references.mjs";
import { toLab, toSite } from "../scripts/lab.mjs";
import { EQUIPMENT, assetSheet } from "../src/index.mjs";

const root = new URL("../", import.meta.url), read = (path) => readFileSync(new URL(path, root), "utf8");

test("the lab is not linked from the site, asks not to be found, and points only to files that exist", () => {
  for (const path of ["index.html", "gallery/gallery.mjs", "README.md", "llms.txt"]) assert.doesNotMatch(read(path), /["'(/]lab\//, path);
  const page = read("lab/index.html");
  assert.match(page, /<meta name="robots" content="noindex">/);
  for (const [, link] of page.matchAll(/(?:href|src)="([^"#]+)"/g)) if (!/^https?:/.test(link)) assert.ok(existsSync(new URL(link, new URL("lab/", root))), link);
});

test("a page moves between the lab and the site without a change", () => {
  const site = read("index.html"), lab = read("lab/index.html");
  assert.equal(toSite(toLab(site)), site);
  assert.equal(toLab(toSite(lab)), lab);
  assert.doesNotMatch(toSite(lab), /noindex|\.\.\/|lab\//);
});

test("a browser can load everything the lab imports", () => {
  const seen = new Set();
  const visit = (url) => {
    if (seen.has(url.href)) return;
    seen.add(url.href);
    for (const [, name] of readFileSync(url, "utf8").matchAll(/^(?:import|export)\b[^;]*?\bfrom\s*["']([^"']+)["']/gm)) if (name.startsWith(".")) visit(new URL(name, url)); else assert.equal(name, "node:fs", `${url.pathname} imports ${name}`);
  };
  visit(new URL("lab/gallery.mjs", root));
  // Nothing in the lab may need the site's own page code, which a promotion replaces.
  assert.deepEqual([...seen].filter((href) => href.includes("/gallery/")), []);
});

test("every source that a machine names is one of its cited pages, and every page has a source", () => {
  assert.deepEqual(Object.keys(CITED), Object.keys(EQUIPMENT));
  for (const id of Object.keys(EQUIPMENT)) {
    const { parts, pieces } = assetSheet(id), handles = new Set(CITED[id].pages.flatMap(([, , , names]) => names));
    for (const { name, source } of [...parts, ...pieces]) if (source) assert.ok(handles.has(source), `${id}, ${name}: ${source}`);
    for (const [key, , , names] of CITED[id].pages) {
      assert.ok(SOURCES[PAGES[key].source], key);
      for (const name of names) assert.ok(name.startsWith(`${PAGES[key].source}:`), `${key} answers to ${name}`);
      assert.equal(Boolean(readAt(key)), PAGES[key].source !== "ME-2003", key);
    }
  }
});

test("the frame of a dial holds the machine wherever the dial is", () => {
  for (const id of Object.keys(EQUIPMENT)) for (const dial of dialsOf(id)) for (const { id: view } of viewsOf(id)) {
    const [x0, y0, x1, y1] = frameOf(id, view, dial, {}), top = topOf(dial, Object.fromEntries(dialsOf(id).map((one) => [one.key, one.value])));
    // Between the places that the frame is made from, a part on an arc may reach a little further.
    const slack = 0.02 * Math.max(x1 - x0, y1 - y0);
    for (let i = 0; i <= 7; i++) {
      const value = dial.min + (top - dial.min) * i / 7, box = boundsOf(viewAt(id, view, { [dial.key]: value }));
      assert.ok(box[0] >= x0 - slack && box[1] >= y0 - slack && box[2] <= x1 + slack && box[3] <= y1 + slack, `${id}, ${view}, ${dial.key} at ${value}`);
    }
  }
});

test("closer looks lie in the view that they belong to", () => {
  for (const id of Object.keys(EQUIPMENT)) for (const { id: name, host, centre: [x, y], radius } of closeUps(id, {})) {
    const [x0, y0, x1, y1] = boundsOf(viewAt(id, host, {}));
    assert.ok(viewsOf(id).some((one) => one.id === host) && radius > 0 && x > x0 && x < x1 && y > y0 && y < y1, `${id}, ${name}`);
  }
  assert.equal(closeUps("pump-submersible", { apart: 50 }).length, 0);
});
