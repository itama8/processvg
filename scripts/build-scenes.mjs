// Draws every scene in examples/scenes as an SVG file in drawings/scenes.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { renderScene } from "../src/index.mjs";

const from = new URL("../examples/scenes/", import.meta.url), to = new URL("../drawings/scenes/", import.meta.url);
mkdirSync(to, { recursive: true });
const files = readdirSync(from).filter((file) => file.endsWith(".json")).sort();
for (const file of files) {
  const { svg, warnings } = renderScene(JSON.parse(readFileSync(new URL(file, from), "utf8")));
  for (const { path, message } of warnings) console.warn(`${file} ${path}: ${message}`);
  writeFileSync(new URL(file.replace(/json$/, "svg"), to), `${svg.trim()}\n`);
}
console.log(`${files.length} scenes in drawings/scenes`);
