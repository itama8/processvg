// Writes the asset library to drawings/assets: for each asset a sheet to read, its drawings as SVG, and one catalogue and
// one picture index of them all. Everything there is made from src/, so change that and not the files.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { assetDrawings, assetSheet, assetSheetHtml } from "../src/asset-sheet.mjs";
import { EQUIPMENT } from "../src/equipment.mjs";
import { esc } from "../src/render.mjs";
import { CONSTRUCTION_DEFAULTS } from "../src/structure-construction.mjs";
import { createStructureModel } from "../src/structures.mjs";

const out = new URL("../drawings/assets/", import.meta.url), font = "vendor/plotter/assets/fonts/CalSansVF.woff2";
// A bridge spans the whole of a clarifier only up to 9 m (SEW-2013-A:5.7.4.2.6.3), and that is how it is drawn.
const sizes = { "secondary-clarifier": { lengthM: 9, widthM: 9 }, "gravity-thickener": { lengthM: 9, widthM: 9 } };

const equipment = Object.keys(EQUIPMENT).map((id) => ({ folder: `equipment/${id}`, asset: id }));
const structures = Object.keys(CONSTRUCTION_DEFAULTS).flatMap((kind) => {
  const asset = createStructureModel(kind, { construction: true, ...sizes[kind] });
  return [{ folder: `structures/${kind}/with-equipment`, asset, options: { equipment: true } }, { folder: `structures/${kind}/structure-only`, asset, options: { equipment: false } }];
});

for (const group of ["equipment", "structures"]) rmSync(new URL(`${group}/`, out), { recursive: true, force: true });
const written = [...equipment, ...structures].map(({ folder, asset, options }) => {
  const { id, name, summary, parts, pieces, sizes: table, notes } = assetSheet(asset, options), at = new URL(`${folder}/`, out);
  mkdirSync(at, { recursive: true });
  writeFileSync(new URL("sheet.html", at), assetSheetHtml(asset, { ...options, font: `${"../".repeat(folder.split("/").length + 2)}${font}` }));
  const all = assetDrawings(asset, { ...options, details: true }).map(({ id: drawing, title, svg }) => {
    // The folder says which asset it is, so the file only says which view: section-a, section-b, plan, outside.
    const view = drawing.split("-").at(-1), file = `${folder}/${{ section: asset === id ? "section" : "section-a", across: "section-b" }[view] ?? (drawing.includes("-detail-") ? `detail-${view}` : view)}.svg`;
    writeFileSync(new URL(file, out), svg);
    return { title, file };
  }), first = assetSheet(asset, options).figures.length, views = all.slice(0, first), closeUps = all.slice(first);
  return { id, name, summary, sheet: `${folder}/sheet.html`, views, ...(closeUps.length && { closeUps }), parts, ...(pieces?.length && { pieces }), notes,
    sizes: table.map(([what, size, source]) => ({ what, size, source })) };
});
writeFileSync(new URL("catalogue.json", out), `${JSON.stringify({
  about: "Assets that can be looked at by themselves. Illustrative: sizes, and parts without a source, are assumed. Files are relative to this one.",
  equipment: written.slice(0, equipment.length), structures: written.slice(equipment.length) }, null, 1)}\n`);

const card = ({ name, sheet, views }, more = "") => `<li><a href="${sheet}"><img src="${views[0].file}" alt="" loading="lazy">${esc(name)}</a>${more}</li>`;
const pairs = Array.from({ length: structures.length / 2 }, (_, i) => written.slice(equipment.length + 2 * i, equipment.length + 2 * i + 2));
writeFileSync(new URL("index.html", out), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ProcessVG assets</title><style>
@font-face{font-family:"Cal Sans";src:url("../../${font}") format("woff2");font-weight:300 700}
:root{color-scheme:light dark;--paper:#fbfaf6;--ink:#171717;--quiet:#6b6a66;--rule:#dedcd4}
@media(prefers-color-scheme:dark){:root{--paper:#121314;--ink:#ededed;--quiet:#9b9a96;--rule:#2e3032}}
body{margin:0;background:var(--paper);color:var(--ink);font:400 15px/1.5 "Cal Sans",system-ui,sans-serif;font-variation-settings:"GEOM" 25}main{max-width:1240px;margin:auto;padding:40px 32px 64px}
h1{font-size:28px;font-weight:400;margin:0 0 4px}p{color:var(--quiet);margin:0;max-width:64ch}h2{font-size:15px;font-weight:400;color:var(--quiet);border-top:1px solid var(--rule);padding-top:10px;margin:36px 0 12px}
ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:24px 28px}a{color:inherit;text-decoration:none}li>a:first-child{display:block}a:hover,a:focus-visible{text-decoration:underline}
img{display:block;width:100%;aspect-ratio:560/440;margin-bottom:6px}li>a+a{color:var(--quiet);font-size:13px}
@media(max-width:600px){main{padding:24px 16px}}
</style></head><body><main><h1>Assets</h1><p>Each opens as a sheet with its views, numbered parts, sizes and sources. Illustrative, and not for construction.</p>
<h2>Equipment</h2><ul>${written.slice(0, equipment.length).map((one) => card(one)).join("")}</ul>
<h2>Structures</h2><ul>${pairs.map(([full, bare]) => card(full, `<a href="${bare.sheet}">Structure only</a>`)).join("")}</ul></main></body></html>
`);
console.log(`${written.length} asset sheets and ${written.flatMap(({ views, closeUps = [] }) => [...views, ...closeUps]).length} drawings in drawings/assets`);
