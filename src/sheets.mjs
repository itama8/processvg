// A set of drawings: every line that leaves one must arrive on the other, with the same number. Format: docs/scenes.md.
import { validateScene } from "./scene.mjs";

/**
 * Checks some scenes one by one, and then the links between them. Answers `{ ok, errors, warnings }`, each
 * `{ sheet, path, message }`, where `sheet` is the scene's own number, or its place in the list if it has none.
 */
export function validateSheets(scenes) {
  if (!Array.isArray(scenes)) throw new TypeError("Expected a list of scenes");
  const errors = [], warnings = [], sheets = new Map(), ends = [];
  for (const [i, scene] of scenes.entries()) {
    const sheet = typeof scene?.sheet === "string" && scene.sheet.trim() ? scene.sheet : i;
    const found = validateScene(scene), own = (list) => list.map((one) => ({ sheet, ...one }));
    errors.push(...own(found.errors));
    warnings.push(...own(found.warnings));
    if (sheet === i) {
      if (!found.errors.some(({ path }) => path === "sheet")) errors.push({ sheet, path: "sheet", message: 'Each drawing of a set needs its own number, such as "P-102"' });
      continue;
    }
    if (sheets.has(sheet)) { errors.push({ sheet, path: "sheet", message: `Two drawings have the number ${sheet}` }); continue; }
    // The links of a scene with errors are not compared, but the drawing is known to be there.
    sheets.set(sheet, found.ok);
    if (found.ok) for (const [name, { from, to, line }] of Object.entries(scene.links ?? {})) ends.push({ sheet, path: `links.${name}`, line, out: to !== undefined, other: to ?? from });
  }

  const pairs = (a, b) => a.out !== b.out && a.sheet === b.other && a.other === b.sheet;
  const left = [];
  for (const [i, end] of ends.entries()) {
    const { sheet, path, line, out, other } = end, say = (list, message) => list.push({ sheet, path, message });
    const twin = ends.slice(0, i).find((one) => one.sheet === sheet && one.other === other && one.out === out && one.line === line);
    if (twin) { say(errors, `${twin.path} already takes ${line} ${out ? "to" : "from"} ${other}. Join the lines and use one link`); continue; }
    if (!sheets.has(other)) { say(warnings, `${other} is not one of these drawings, so its end of ${line} is not checked`); continue; }
    if (sheets.get(other) && !ends.some((one) => pairs(end, one) && one.line === line)) left.push(end);
  }
  // What is left on both drawings, one each way, is most likely one line with two numbers.
  for (const end of left) {
    const { sheet, path, line, out, other } = end, there = left.filter((one) => pairs(end, one)), here = left.filter((one) => one.sheet === sheet && one.other === other && one.out === out);
    if (there.length === 1 && here.length === 1) { if (out) errors.push({ sheet, path, message: `This line is ${line} here and ${there[0].line} at ${there[0].path} on ${other}. Give both the same number` }); continue; }
    errors.push({ sheet, path, message: `${other} has no link ${out ? "from" : "to"} ${sheet} for ${line}.${there.length ? ` It has: ${there.map((one) => one.line).join(", ")}` : " Add one there"}` });
  }
  return { ok: !errors.length, errors, warnings };
}
