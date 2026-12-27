// Moves the gallery between the lab, where changes are tried at /lab, and the site itself. Both load the same library from src/.
//   node scripts/lab.mjs diff      says which files differ
//   node scripts/lab.mjs promote   makes the site what the lab is
//   node scripts/lab.mjs reset     makes the lab what the site is, and drops what was tried there
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url), at = (path) => new URL(path, root), read = (path) => existsSync(at(path)) ? readFileSync(at(path), "utf8") : undefined;
const HIDDEN = '<meta name="robots" content="noindex">\n';
/** The page is the same in both places but for its paths, and only the lab asks not to be found. */
export const toSite = (html) => html.replace(HIDDEN, "").replaceAll("../lab/", "gallery/").replaceAll("../", "");
export const toLab = (html) => html.replace(/((?:href|src)=")gallery\//g, "$1../lab/").replaceAll('"./gallery/', '"./../gallery/').replace(/((?:href|src)=")(drawings|docs|dist)\//g, "$1../$2/").replace("<title>", `${HIDDEN}<title>`);
/** What stands in for node:fs, and the fonts, are only in the site's folder. The lab uses them from there. */
const own = (folder) => readdirSync(at(folder)).filter((name) => /\.(mjs|css)$/.test(name) && name !== "node-fs.mjs");

function wanted(way) {
  const [from, to] = way === "reset" ? ["gallery/", "lab/"] : ["lab/", "gallery/"], files = new Map(own(from).map((name) => [to + name, read(from + name)]));
  for (const name of own(to)) if (!files.has(to + name)) files.set(to + name, undefined);
  return way === "reset" ? files.set("lab/index.html", toLab(read("index.html"))) : files.set("index.html", toSite(read("lab/index.html")));
}

if (import.meta.main ?? process.argv[1] === new URL(import.meta.url).pathname) {
  const way = process.argv[2];
  if (!["diff", "promote", "reset"].includes(way)) { console.error("Say diff, promote or reset"); process.exit(1); }
  const changed = [...wanted(way)].filter(([path, text]) => read(path) !== text);
  for (const [path, text] of changed) {
    console.log(`${way === "diff" ? "differs" : text === undefined ? "removed" : "written"}: ${path}`);
    if (way !== "diff") if (text === undefined) rmSync(at(path)); else writeFileSync(at(path), text);
  }
  if (!changed.length) console.log("The lab and the site are the same.");
}
