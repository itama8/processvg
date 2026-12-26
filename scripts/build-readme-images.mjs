// The pictures in the README, in a light and a dark version for GitHub's two themes. They are drawings from the library,
// set side by side in one file because GitHub shows a README's SVG as an image, without the page's fonts or colours.
import { readFileSync, writeFileSync } from "node:fs";
import { SYMBOLS, assetDrawings, createStructureModel, renderScene, symbolSvg } from "../src/index.mjs";
import { INK, OUT, inset, picture, words } from "./readme-picture.mjs";

const save = (name, title, width, height, parts) => {
  for (const theme of Object.keys(INK)) writeFileSync(new URL(`${name}-${theme}.svg`, OUT), picture(theme, title, width, height, parts));
};

const round = { construction: true, lengthM: 9, widthM: 9 }, bare = { annotated: false, equipment: true };
const clarifier = createStructureModel("secondary-clarifier", round), of = (asset, view, options = bare) => assetDrawings(asset, options).find(({ id }) => id.endsWith(view)).svg;

save("hero", "A clarifier and a submersible pump, both cut open", 1200, 470, [
  inset(of(clarifier, "section"), [10, 15, 740, 440], "85 75 430 256"),
  inset(of("pump-submersible", "section", { annotated: false }), [770, 15, 420, 440], "90 5 370 415"),
]);

const chosen = ["valve-gate", "valve-butterfly", "valve-check", "valve-control", "act-motor", "gate-slide", "weir", "fitting-reducer-concentric", "pump-centrifugal", "pump-submersible", "pump-pc", "blower-lobe",
  "blower-centrifugal", "pump-archimedes", "screen-bar", "grit-separator", "inst-field", "inst-scada", "inst-computer", "fe-mag", "fe-level-radar", "fe-analysis-do", "mixer", "conveyor-screw"];
const short = { "valve-check": "Check valve", "blower-lobe": "Lobe blower", "blower-centrifugal": "Turbo blower" };
save("symbols", `${chosen.length} of the ${SYMBOLS.length} P&ID symbols`, 1200, 460, chosen.flatMap((id, i) => {
  const { svg, name } = symbolSvg(id), x = (i % 8) * 150, y = Math.floor(i / 8) * 150 + 10, { width, height } = symbolSvg(id), scale = Math.min(2.6, 110 / width, 92 / height), [w, h] = [width * scale, height * scale];
  return [inset(svg, [x + 75 - w / 2, y + 52 - h / 2, w, h]), words(x + 75, y + 124, short[id] ?? name.replace(/,.*| \(.*/, ""))];
}));

const machines = [["pump-submersible", "Submersible pump"], ["diffuser-disc", "Disc diffuser"], ["mixer-top-entry", "Top-entry mixer"], ["scraper-flight", "Chain and flight scraper"], ["scraper-rotary", "Rotating scraper"], ["decanter-floating", "Floating decanter"],
  ["pressure-sand-filter", "Pressure sand filter"], ["dewatering-centrifuge", "Dewatering centrifuge"], ["belt-press", "Belt press"]];
save("equipment", "Nine machines, cut open", 1200, 1110, machines.flatMap(([id, name], i) => {
  const x = (i % 3) * 400, y = Math.floor(i / 3) * 370;
  return [inset(of(id, "section", {}), [x + 10, y + 10, 380, 300]), words(x + 200, y + 340, name)];
}));

const built = [["sbr-basin", "SBR basin"], ["primary-clarifier", "Primary clarifier"], ["raw-sewage-wet-well", "Raw sewage wet well"], ["tube-settler", "Tube settler"], ["mbbr-reactor", "MBBR tank"], ["gravity-thickener", "Gravity thickener"],
  ["screen-channel-assembly", "Screen channel"], ["square-detritor", "Detritor"], ["disc-filter", "Disc filter"]];
save("structures", "Nine treatment structures in section", 1200, 960, built.flatMap(([kind, name], i) => {
  const x = (i % 3) * 400, y = Math.floor(i / 3) * 320, model = createStructureModel(kind, kind === "gravity-thickener" ? round : { construction: true });
  return [inset(of(model, "section"), [x + 10, y + 5, 380, 270], "85 60 430 305"), words(x + 200, y + 295, name)];
}));

save("inlet-works", "Inlet works P&ID", 1120, 740, [inset(readFileSync(new URL("../drawings/inlet-works-pid.svg", import.meta.url), "utf8"), [0, 0, 1120, 740], "-32 38 560 370")]);
// The scene is read from the README itself, so the picture is always of what is written there.
const written = JSON.parse(readFileSync(new URL("../README.md", import.meta.url), "utf8").match(/```json\n([\s\S]*?)```/)[1]);
save("scene", written.title, 1000, 200, [inset(renderScene(written).svg, [0, 0, 1000, 200], "90 170 380 76")]);
console.log("README pictures in docs/images");
