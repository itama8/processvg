// Shows that drawings look the same as at another commit: node scripts/compare-drawings.mjs [ref]. For each changed SVG and HTML sheet
// it takes out the attributes that only name things, and compares the rest byte for byte.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const root = new URL("../", import.meta.url), ref = process.argv[2] ?? "origin/main";
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 });
const bare = (text) => text.replace(/ data-(?:feature|part|callout|fluid)="[^"]*"/g, "");
const changed = git("diff", "--name-only", ref, "--", "drawings", "docs/images").split("\n").filter((file) => /\.(svg|html)$/.test(file));
const different = changed.filter((file) => {
  let before;
  try { before = git("show", `${ref}:${file}`); } catch { return true; }
  return !existsSync(new URL(file, root)) || bare(before) !== bare(readFileSync(new URL(file, root), "utf8"));
});
console.log(`${changed.length} drawings changed since ${ref}; ${changed.length - different.length} only in the names of their marks.`);
for (const file of different) console.log(`  looks different: ${file}`);
process.exitCode = different.length ? 1 : 0;
