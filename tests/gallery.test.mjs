import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { SYMBOLS, symbolSvg } from "../src/index.mjs";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");

test("every symbol has a file of its own that matches the library and the catalogue", () => {
  const { symbols } = JSON.parse(read("drawings/symbols/catalogue.json"));
  const listed = [];
  for (const { id, states } of SYMBOLS) {
    const { files } = symbols.find((one) => one.id === id);
    assert.equal(files.length, states ? 2 : 1, id);
    for (const [index, { file, width, height }] of files.entries()) {
      const drawn = symbolSvg(id, states ? { closed: index === 1 } : {});
      const path = file.includes("/") ? file.replace(/^drawings\/symbols\//, "") : `svg/${file}`;
      assert.equal(read(`drawings/symbols/${path}`).trim(), drawn.svg.trim(), file);
      assert.deepEqual([width, height], [drawn.width, drawn.height], file);
      assert.ok(width > 0 && height > 0 && !/NaN|undefined/.test(drawn.svg), file);
      listed.push(path.replace("svg/", ""));
    }
  }
  assert.deepEqual(readdirSync(new URL("drawings/symbols/svg/", root)).sort(), listed.sort());
});

test("a browser can load everything the gallery imports", () => {
  const seen = new Set();
  const visit = (url) => {
    if (seen.has(url.href)) return;
    seen.add(url.href);
    for (const [, name] of readFileSync(url, "utf8").matchAll(/^(?:import|export)\b[^;]*?\bfrom\s*["']([^"']+)["']/gm)) {
      if (name.startsWith(".")) visit(new URL(name, url));
      else assert.equal(name, "node:fs", `${url.pathname} imports ${name}`);
    }
  };
  visit(new URL("gallery/gallery.mjs", root));
  assert.ok(seen.size > 10);
  const files = [...seen].flatMap((href) => [...readFileSync(new URL(href), "utf8").matchAll(/readFileSync\(new URL\("([^"]+)", import\.meta\.url\)/g)].map(([, path]) => new URL(path, href).href));
  assert.deepEqual(files, [new URL("src/data/family-09-final-models.json", root).href]);
});

test("the files that the README and the gallery point to exist", () => {
  const links = [...read("README.md").matchAll(/\]\(([^)#]+)\)|(?:src|srcset)="([^"]+)"/g)].map(([, a, b]) => a ?? b);
  const page = [...read("index.html").matchAll(/(?:href|src)="([^"#]+)"/g)].map(([, a]) => a);
  const drawings = [...read("gallery/gallery.mjs").matchAll(/\b(?:file|code): "([^"]+)"/g)].map(([, a]) => a);
  for (const link of [...links, ...page, ...drawings].filter((one) => !/^https?:/.test(one))) assert.ok(existsSync(new URL(link, root)), link);
});
