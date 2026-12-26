// What the README's pictures and moving pictures share: GitHub's two sets of colours, and drawings set in one sheet.
import { mkdirSync } from "node:fs";
import { esc } from "../src/index.mjs";

export const OUT = new URL("../docs/images/", import.meta.url);
mkdirSync(OUT, { recursive: true });
export const INK = { light: ["#1f2328", "#ffffff", "#cfe0f1"], dark: ["#e6edf3", "#0d1117", "#1f3a55"] };
let serial = 0;

/** One drawing placed in a box of the sheet, without its own style and with IDs that no other one has. */
export function inset(svg, [x, y, w, h], crop) {
  const n = ++serial, [, box] = svg.match(/viewBox="([^"]+)"/), body = svg.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "")
    .replace(/<style>[\s\S]*?<\/style>|<title[\s\S]*?<\/title>|<desc[\s\S]*?<\/desc>/g, "").replace(/id="([^"]+)"/g, `id="$1-${n}"`).replace(/url\(#([^)]+)\)/g, `url(#$1-${n})`);
  return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${crop ?? box}" fill="none" stroke="currentColor" stroke-width="1">${body}</svg>`;
}
export const words = (x, y, text, quiet = true) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="13" fill="currentColor" stroke="none"${quiet ? ' opacity="0.65"' : ""}>${esc(text)}</text>`;

export function picture(theme, title, width, height, parts) {
  const [ink, paper, fluid] = INK[theme];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(title)}" color="${ink}" font-family="ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif">
<style>:is(path,circle,rect,line){vector-effect:non-scaling-stroke}[data-processvg-fluid]{fill:${fluid};fill-opacity:1}g:has(>[data-processvg-fluid]){fill-opacity:1}</style>
<rect width="${width}" height="${height}" fill="${paper}" />
${parts.join("\n")}
</svg>
`;
}
