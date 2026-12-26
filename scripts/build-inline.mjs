// Bundles src/ into browser files that need nothing else: npm run build:inline. Writes dist/, which nobody edits by hand.
//   processvg.browser.js        the whole library, as the global ProcessVG
//   processvg.units.browser.js  structures and machines only, for hosts where size matters
//   structures.json             what each structure takes, and every diagnostic
//   explorer.html               examples/embed/explorer.html with the smaller file inside it
//   manifest.json               versions, sizes, entry points and licences
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const root = new URL("../", import.meta.url), folder = fileURLToPath(root), out = new URL("dist/", root);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const sha256 = (data) => createHash("sha256").update(data).digest("hex");
const REPO = "https://github.com/itama8/processvg", SITE = "https://itama8.github.io/processvg/";
/** Only these may go into a file that is given away. In particular, private/ may not. */
const ALLOWED = /^(src\/|vendor\/plotter\/assets\/foundation\/)[\w./-]+\.(mjs|json)$/;
export const BUNDLES = {
  "processvg.browser.js": { entry: "src/index.mjs", features: ["symbols", "scenes", "structures", "machines", "compact views", "asset sheets"] },
  "processvg.units.browser.js": { entry: "src/units.mjs", features: ["structures", "machines", "compact views"] },
};
const MIT = [{ name: "processvg", licence: "MIT", text: read("LICENSE") }, { name: "Plotter (roles and drafting helpers)", licence: "MIT", text: read("vendor/plotter/LICENSE") }];
/** The outlines of its letters are in src/instrument-font.mjs. */
const FONT = { name: "Cal Sans (outlines of letters)", licence: "OFL-1.1", text: read("vendor/plotter/assets/fonts/OFL.txt") };
const licencesOf = (files) => files.includes("src/instrument-font.mjs") ? [...MIT, FONT] : MIT;
export const { version } = JSON.parse(read("package.json"));

/** One hash for the content of all the files a bundle is made from. The same source has the same hash on every machine. */
export const sourceHash = (files) => sha256(files.toSorted().map((file) => `${file} ${sha256(read(file))}\n`).join("")).slice(0, 16);

// The library reads its data files with node:fs. A browser has none, so here such a file is imported, and becomes part of the bundle.
const dataInside = { name: "data-inside", setup(build) {
  build.onLoad({ filter: /[\\/]src[\\/].*\.mjs$/ }, ({ path }) => {
    const text = readFileSync(path, "utf8");
    if (!text.includes('from "node:fs"')) return undefined;
    const files = [];
    const contents = text.replace(/import \{ readFileSync \} from "node:fs";/, "")
      .replace(/JSON\.parse\(readFileSync\(new URL\("(\.\/data\/[\w.-]+\.json)", import\.meta\.url\)\)\)/g, (_, file) => `processvgData${files.push(file)}`);
    if (!files.length || /readFileSync|import\.meta/.test(contents)) throw new Error(`${path} reads files in a way that cannot be bundled`);
    return { contents: files.map((file, i) => `import processvgData${i + 1} from "${file}";`).join("") + contents, loader: "js" };
  });
} };

/** The text of a bundle and the files it is made from. `commit` is only written into it. */
export async function bundle(name, commit) {
  const { build } = await import("esbuild"), { entry } = BUNDLES[name];
  const make = (runtime, licences = []) => build({
    stdin: { contents: `export * from "./${entry}";\nexport const RUNTIME = Object.freeze(${JSON.stringify(runtime)});`, resolveDir: folder, sourcefile: "entry.mjs" },
    absWorkingDir: folder, bundle: true, minify: true, write: false, metafile: true, format: "iife", globalName: "ProcessVG", platform: "browser", target: "es2023", charset: "ascii", legalComments: "none",
    plugins: [dataInside], logLevel: "error",
    banner: { js: `/* processvg ${version} | ${REPO} | made by npm run build:inline, do not edit\n${licences.map(({ name: what, text }) => `\n${what}\n\n${text.trim()}\n`).join("")}*/` },
    // In a module, or inside a function, a var is not global.
    footer: { js: "globalThis.ProcessVG=ProcessVG;" },
  });
  const runtime = { name, version, commit, source: "0".repeat(16), status: "illustrative-review-only" };
  const files = Object.keys((await make(runtime)).metafile.inputs).filter((file) => file !== "entry.mjs");
  for (const file of files) if (!ALLOWED.test(file)) throw new Error(`${file} may not be in a bundle`);
  const code = (await make({ ...runtime, source: sourceHash(files) }, licencesOf(files))).outputFiles[0].text;
  if (licencesOf(files).some(({ text }) => text.includes("*/"))) throw new Error("A licence would end its comment");
  if (/<\/script|<!--/i.test(code)) throw new Error(`${name} could not be put inside a page`);
  return { code, files: files.toSorted() };
}

/** The example with the runtime inside it, so that it needs no other file. */
export const insideExample = (code) => {
  const page = read("examples/embed/explorer.html"), tag = '<script src="../../dist/processvg.units.browser.js"></script>';
  if (page.split(tag).length !== 2) throw new Error("The example must load the runtime once");
  return page.replace(tag, () => `<script>${code.trim()}</script>`);
};

export async function structuresJson() {
  const { CONSTRUCTION_DEFAULTS, STRUCTURE_DIAGNOSTICS, STRUCTURE_RECORDS, structureSchema } = await import("../src/index.mjs");
  const built = Object.keys(CONSTRUCTION_DEFAULTS), all = Object.keys(STRUCTURE_RECORDS);
  return `${JSON.stringify({
    about: "What createStructureModel(kind, options) takes. Made from the library by npm run build:inline. A path such as water.currentRL is a nested option. Illustrative: no default or limit here is a design criterion.",
    diagnostics: Object.entries(STRUCTURE_DIAGNOSTICS).map(([code, [severity, message]]) => ({ code, severity, message })),
    diagnosticShape: { path: "the input it is about", code: "one of the codes above, when there is one", severity: "error | warning | info", message: "what is wrong and what to change" },
    structures: all.map((kind) => ({ built: built.includes(kind), ...structureSchema(kind) })) }, null, 1)}\n`;
}

function commitNow(files) {
  const git = (...args) => execFileSync("git", args, { cwd: folder, encoding: "utf8" }).trim();
  try { return git("rev-parse", "HEAD") + (git("status", "--porcelain", "--", ...files) ? "+modified" : ""); } catch { return "unknown"; }
}

async function main() {
  mkdirSync(out, { recursive: true });
  const { files } = await bundle("processvg.browser.js", ""), commit = commitNow([...new Set([...files, "src"])]), made = {};
  for (const [name, { entry, features }] of Object.entries(BUNDLES)) {
    const { code, files: from } = await bundle(name, commit);
    writeFileSync(new URL(name, out), code);
    made[name] = { file: name, url: `${SITE}dist/${name}`, format: "iife", global: "ProcessVG", bytes: Buffer.byteLength(code), gzipBytes: gzipSync(code, { level: 9 }).length, sha256: sha256(code), entry, features, source: sourceHash(from), sources: from, licences: licencesOf(from).map((one) => one.name), code };
  }
  writeFileSync(new URL("explorer.html", out), insideExample(made["processvg.units.browser.js"].code));
  writeFileSync(new URL("structures.json", out), await structuresJson());
  const { EQUIPMENT, CONSTRUCTION_DEFAULTS, STRUCTURE_RECORDS, SYMBOLS } = await import("../src/index.mjs");
  writeFileSync(new URL("manifest.json", out), `${JSON.stringify({
    name: "processvg", version, commit, repository: REPO, status: "Illustrative, and not for construction. A drawing that renders is not a checked design.",
    runtime: "One classic script. No imports, network, fonts, eval or Node. Needs a browser with ES2023 (2023 or later).",
    quickstart: `${SITE}docs/embed.md`, structures: `${SITE}dist/structures.json`, assets: `${SITE}drawings/assets/catalogue.json`, symbols: `${SITE}drawings/symbols/catalogue.json`, example: `${SITE}dist/explorer.html`, gallery: SITE,
    bundles: Object.values(made).map(({ code, ...one }) => one),
    contents: { machines: Object.keys(EQUIPMENT), builtStructures: Object.keys(CONSTRUCTION_DEFAULTS), structures: Object.keys(STRUCTURE_RECORDS), symbols: SYMBOLS.length },
    licences: [...MIT, FONT],
  }, null, 1)}\n`);
  for (const { file, bytes, gzipBytes } of Object.values(made)) console.log(`dist/${file}: ${(bytes / 1000).toFixed(0)} kB, ${(gzipBytes / 1000).toFixed(0)} kB gzipped`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
