# AGENTS.md

processvg draws P&IDs, process flow diagrams and treatment-structure sections as editable
SVG in the Plotter style. These notes are for coding agents (Claude Code, Codex, Sushi
contributors) working in or with this repo.

## Make a drawing

**Write a scene first.** Name the items, say what each is next to and what joins what. The library finds the places, routes
and labels, and checks the joints. The format is in `docs/scenes.md`, with examples in `examples/scenes/`.

```json
{
  "title": "Raw sewage pump",
  "symbols": {
    "IN": { "id": "inflow", "label": "From wet well" },
    "P1": { "id": "pump-centrifugal", "next": "IN.out", "tag": "P-101" },
    "NRV1": { "id": "valve-check", "next": "P1.discharge" },
    "V1": { "id": "valve-gate", "next": "NRV1.out", "gap": 24 },
    "OUT": { "id": "outflow", "next": "V1.out", "label": "To inlet works" }
  },
  "lines": [{ "path": ["IN", "P1", "NRV1", "V1", "OUT"] }]
}
```

`validateScene(scene)` answers `{ ok, errors, warnings }`, each with a `path` and what to write instead. Fix every error, and fix
or explain every warning. `renderScene(scene).svg` is the drawing. A line to another drawing is a `links` entry, and `validateSheets(scenes)` checks that both ends of a set agree. Use the code below only for what a scene cannot say.

Compose from the library. Never hand-write symbol geometry or invent a symbol ID.

```js
import { placeSymbol, routeLine, render, svgDoc } from "processvg"; // or ./src/index.mjs

const pump = placeSymbol("pump-centrifugal", { x: 200, y: 220 });
const outlet = pump.port("discharge");          // by name; it sits high on this pump
const valve = placeSymbol("valve-gate", { x: 300, y: outlet[1] }, { closed: false });
const pipe = routeLine("line-flow", [outlet, valve.port("in")]);
const body = render([...pump.shapes, ...pipe.shapes, ...valve.shapes,
  { t: [200, 250, "P-101"] }]);
const svg = svgDoc("p101", "Raw sewage pump", "Pump P-101 discharging through an open gate valve.", body);
```

- Canvas is 560 × 440. `placeSymbol(id, { x, y, s, q })` scales by `s` and turns `q`
  clockwise quarter turns. Join lines to ports by name, never to guessed coordinates:
  `placed.port("discharge")` answers a point in drawing space, and `placed.connections` lists them
  all. The names are shared by every symbol: `docs/ports.md`. A wrong name throws and lists the right ones.
- IDs, names, ports (`connections`) and sources for every symbol: `drawings/symbols/catalogue.json`.
- Shapes are `{ d, role?, fill?, dash? }`, `{ c: [x, y, r] }` or `{ t: [x, y, text], value? }`.
  Roles: `primary` (default), `secondary`, `signal`, `dot`, and every Plotter role
  (`dimension`, `leader`, `hidden`, `centerline`, `guide`, `hatch`, `proposed`, …) with ink and
  dash from `vendor/plotter/assets/foundation/standard.json`. For dimensions, arrows and
  rectangular hatching, use Plotter's helpers (`vendor/plotter/assets/foundation/index.mjs`).
- One symbol as a file of its own: `drawings/symbols/svg/<id>.svg`, and `<id>-closed.svg` for a
  closed valve or gate. `symbolSvg(id, { closed })` draws the same in code.
- `svgDoc(..., { profile: "print" })` for black on white; `{ theme: "light" | "dark" }` for an
  explicit screen background. The default follows the reader's colour scheme.
- `profile: "inline"` (in both `render` and `svgDoc`) is for hosts that cannot import modules or
  trust `<style>`, such as ChatGPT's inline UI. It uses attributes only, `currentColor` ink and no
  paper. Knockout mask IDs are scoped to the `svgDoc` id; use `render(shapes, { idPrefix })` when
  you inline without `svgDoc`.
- Line patterns, off-sheet connectors and elevation annotations: `docs/family-01.md`.
  What a structure section must show: `docs/structures.md`.

- One asset on a sheet, with numbered parts, sizes and sources: `assetSheetHtml(asset)`, or
  `assetDrawings(asset)` for the SVGs alone. `asset` is a key of `EQUIPMENT` (`pump-submersible`,
  `diffuser-disc`, `mixer-top-entry`, `scraper-flight`, `scraper-rotary`, `decanter-floating`,
  `pressure-sand-filter`, `activated-carbon-filter`, `ultrafiltration-skid`, `dewatering-centrifuge`, `filter-press`, `belt-press`) or a model from `createStructureModel(id, { construction: true })`. Structures
  come without equipment unless you pass `{ equipment: true }`. `npm run build:assets` writes
  them all to `drawings/assets/`: open `index.html`, or read `catalogue.json` for names, parts, sizes,
  sources and files.
  The rectangular clarifier's `construction` also takes `hopper`, `floorSlope` and `launders`: `docs/family-09.md`.
  `assetDrawings("filter-press", { settings: { plates: 30, open: 400 } })` changes a machine; `EQUIPMENT_SETTINGS[id]` lists what each takes, with its range.
  `apart: 100` takes the submersible pump or the disc diffuser apart. `parts: true` adds `data-part-number` to each shape; `data-part`, the ID of its part, is always there.
  `detail: "seals"` draws a close-up of the submersible pump or the disc diffuser beside its ringed section; `EQUIPMENT_DETAILS[id]` lists them, and
  `src/equipment-details.mjs` holds them. A piece that only a close-up shows has a number after the parts; its ID is `data-feature`, and `data-part` is the part it belongs to.
  `moveCut(model, "A-A", metres)` moves a section line parallel to a wall; the sheet and all views follow.

- In a host with no imports, such as a chat widget: `dist/processvg.units.browser.js` (structures and machines) or
  `dist/processvg.browser.js` (everything) is the library as one script. `compactView(asset, { view })` draws one view for a phone,
  `validateStructure(kind, options, cuts)` answers what is wrong in place of throwing, and `assetInfo(id)` lists parts by the
  `data-part` that finds them in the SVG. Read `docs/embed.md`.

## Before delivering

1. `python3 scripts/check.py drawing.svg` and fix every error. It runs Plotter's checker with
   the documented P&ID exceptions (print labels, legend density, theme stylesheet).
2. Render and look (`python3 vendor/plotter/scripts/render.py`), or say the visual review is pending.
3. Symbols whose source is `Proposed` must be called out as needing the firm's agreement.

## Rules of the house

- A valve or gate drawn filled is normally closed; hollow is open. A closed butterfly valve says `NC` instead.
- Tags stay simple (`FIT-1`, `LIT-2`); a computed difference is `DLT-1`.
- Labels follow Plotter: 10 units, weight 400, never bold or all caps for emphasis.
- Embedding hosts set ink with the `--plotter-ink` CSS custom property; do not edit the
  inline `<style>` per host.
- `private/` holds client drawings. Never commit it, quote it, or send it to an outside service.
- `vendor/plotter/` is upstream and unmodified; change it only by re-vendoring.

## Repo commands

```sh
npm run build    # regenerate drawings/ and the Family 01 gallery
npm run build:inline # dist/ from src/; needs `npm ci` for esbuild. Never edit dist/ by hand
npm run check:embed  # the offline example in headless Chromium, at phone and desktop widths
npm run check    # processvg check (Plotter + P&ID exceptions) on every drawing, plus node tests
npm run check:lab    # works every machine at /lab in headless Chromium, with touch
npm run lab promote  # makes the gallery what the lab is; `docs/lab.md`
npm run bench    # how much work a drag in the gallery is; `docs/bench.md` runs it on a phone
npm run review   # review/index.html
npm run build:gifs  # the README's moving pictures; needs Chromium and ffmpeg, so not part of build
npm run gallery  # the public gallery (index.html, gallery/) at http://127.0.0.1:8000
```

Try changes to the gallery in `lab/`, which is live at `/lab` and linked from nowhere. Do not change `gallery/` by hand: `docs/lab.md`.

The gallery has no build: the browser loads `src/` as it is. `src/` may import only `node:fs` from
Node, and only to read the file that `gallery/node-fs.mjs` provides.

How other agents and Omakase Sushi consume this repo, the Plotter alignment and the check
exceptions: `docs/agents.md`.
