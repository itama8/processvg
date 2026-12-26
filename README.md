# [processvg](https://itama8.github.io/processvg/)

A library of ready-to-use SVGs for process engineering, and a JavaScript API to compose P&IDs, equipment drawings and treatment-structure sections.

**[Open the interactive gallery](https://itama8.github.io/processvg/)** to search every symbol, machine and structure, resize a tank, drag its section line by its letters, change a machine or pick out one of its parts, take a pump apart, look at it close up, share what you made as a link, and copy or download the SVG, PNG or code.

Built on Pasquale Vitiello’s [Plotter](https://plotter.pasqualevitiello.com) ([source](https://github.com/pasqualevitiello/plotter)), vendored in [`vendor/plotter/`](vendor/plotter/).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/hero-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/images/hero-light.svg">
  <img alt="A circular clarifier and a submersible sewage pump, both drawn in section" src="docs/images/hero-light.svg" width="1200">
</picture>

## Ready-to-use SVGs

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/gallery-dark.gif">
  <source media="(prefers-color-scheme: light)" srcset="docs/images/gallery-light.gif">
  <img alt="The gallery in use: a search for “clarifier”, its section line dragged across the plan, and the tank made wider" src="docs/images/gallery-light.gif" width="1200">
</picture>

You do not need to write code to use these drawings. Download an SVG from the [gallery](https://itama8.github.io/processvg/) or take it straight from the repository:

- **P&ID symbols** in [`drawings/symbols/svg/`](drawings/symbols/svg/) — 151 symbols covering lines, valves, actuators, channel gates, instruments, primary elements, pumps, blowers, screening and grit. Valves and gates that open and close have a second file ending in `-closed.svg` (164 files in total).
- **Machines and built structures** in [`drawings/assets/`](drawings/assets/) — 12 machines and 18 water and wastewater treatment structures (each with and without equipment), as standalone SVGs and HTML sheets.

Every screen SVG adapts to the reader’s light or dark theme automatically through `prefers-color-scheme`.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/symbols-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/images/symbols-light.svg">
  <img alt="24 of the 149 P&ID symbols, including valves, gates, pumps, blowers, screens and instruments" src="docs/images/symbols-light.svg" width="1200">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/equipment-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/images/equipment-light.svg">
  <img alt="Nine of the machines cut open with numbered parts: submersible pump, disc diffuser, top-entry mixer, chain and flight scraper, rotating scraper, floating decanter, pressure sand filter, dewatering centrifuge and belt press" src="docs/images/equipment-light.svg" width="1200">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/structures-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/images/structures-light.svg">
  <img alt="Nine of the treatment structures in section: SBR basin, primary clarifier, raw sewage wet well, tube settler, MBBR tank, gravity thickener, screen channel, detritor and disc filter" src="docs/images/structures-light.svg" width="1200">
</picture>

## Compose drawings in code

processvg requires Node 20 or later and has no runtime dependencies. (Making `dist/` again needs esbuild, a development dependency: `npm ci`.) It is not published on npm; install it from GitHub or clone the repository:

```sh
npm install github:itama8/processvg
```

Everything in the public API is exported from [`src/index.mjs`](src/index.mjs).

### Describe a drawing and let the library lay it out

A scene is a drawing written as JSON. Name the items, say what each one is next to and what joins what. The library finds the places, routes the lines, checks the joints and draws it:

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

```js
import { renderScene } from "processvg";

const { svg, warnings } = renderScene(scene);
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/scene-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/images/scene-light.svg">
  <img alt="The drawing made from the scene: an arrow from the wet well, pump P-101, a check valve, a gate valve and an arrow to the inlet works" src="docs/images/scene-light.svg" width="1000">
</picture>

A mistake is named with its place and a fix, such as `P1 has no port "dischrge". Did you mean "discharge"?` The format is in [`docs/scenes.md`](docs/scenes.md), and you can [change a larger scene in the gallery](https://itama8.github.io/processvg/#/drawings/aeration-control) and watch the drawing follow.

### Render a single symbol

```js
import { symbolSvg } from "processvg";

const { svg } = symbolSvg("valve-gate", { closed: true });
```

### Compose a P&ID from symbols and ports

Place symbols on the 560 × 440 canvas and join their ports by name with `routeLine`. The names are the same across the library ([`docs/ports.md`](docs/ports.md)):

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/compose-dark.gif">
  <source media="(prefers-color-scheme: light)" srcset="docs/images/compose-light.gif">
  <img alt="A pump, a gate valve, the pipe between them and a label appearing one by one, each beside its line of code" src="docs/images/compose-light.gif" width="1000">
</picture>

```js
import { placeSymbol, routeLine, render, svgDoc } from "processvg";

const pump = placeSymbol("pump-centrifugal", { x: 200, y: 220 });
const discharge = pump.port("discharge");
const valve = placeSymbol("valve-gate", { x: 300, y: discharge[1] }, { closed: false });
const pipe = routeLine("line-flow", [discharge, valve.port("in")]);

const body = render([
  ...pump.shapes,
  ...pipe.shapes,
  ...valve.shapes,
  { t: [200, 250, "P-101"] },
]);

const svg = svgDoc(
  "p101",
  "Raw sewage pump",
  "Pump P-101 discharging through an open gate valve.",
  body,
);
```

A full P&ID composed this way is in [`examples/inlet-works-pid.mjs`](examples/inlet-works-pid.mjs):

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/inlet-works-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/images/inlet-works-light.svg">
  <img alt="Inlet works P&ID showing flow meter FIT-1, stilling chamber, two duty fine screens with level transmitters and a standby manual screen, followed by two grit chambers" src="docs/images/inlet-works-light.svg" width="1120">
</picture>

### Resize a structure and move its section line

Built structures come from one metric model. Resize the tank, move a section plane with `moveCut`, and generate the updated views with `assetDrawings`:

```js
import { createStructureModel, moveCut, assetDrawings } from "processvg";

const clarifier = createStructureModel("secondary-clarifier", {
  construction: true,
  lengthM: 9,
  widthM: 9,
});
const offset = moveCut(clarifier, "A-A", 4);
const drawings = assetDrawings(offset, { equipment: true }); // the section, then the plan
const { svg } = drawings[0];
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/section-line-dark.gif">
  <source media="(prefers-color-scheme: light)" srcset="docs/images/section-line-light.gif">
  <img alt="A section line moving across a round clarifier, with the section it cuts changing beside it" src="docs/images/section-line-light.gif" width="1000">
</picture>

Machines change with `settings`, and `EQUIPMENT_SETTINGS` lists what each one takes and its range:

```js
import { assetDrawings, EQUIPMENT_SETTINGS } from "processvg";

const drawings = assetDrawings("filter-press", { settings: { plates: 30, open: 400 } });
console.log(EQUIPMENT_SETTINGS["filter-press"]); // chamber, plates, open
```

`{ settings: { apart: 100 } }` draws the submersible pump or the disc diffuser in parts. Every shape of a numbered part has its ID as `data-part`, and `{ parts: true }` adds the number as `data-part-number`, for a page that lets a reader pick one.

The pump and the diffuser also have close-ups: the motor, seal chamber, impeller and coupling, and the rim, valve and saddle. `assetDrawings("pump-submersible", { detail: "seals" })` gives one with its place ringed in the section, and `EQUIPMENT_DETAILS` lists them. As files they are `detail-*.svg` beside the other views.

Pass `{ profile: "print" }` to `svgDoc` or `assetDrawings` for black ink on white paper, or `{ profile: "inline" }` for hosts that do not allow `<style>` elements.

### Put live drawings in one HTML page

[`dist/`](dist/) has the same library as one script with no imports, network calls or fonts, for chat widgets and other places that cannot load modules. [`docs/embed.md`](docs/embed.md) shows how, and [`dist/explorer.html`](dist/explorer.html) is a wet well, an SBR and four machines in one offline file ([open it](https://itama8.github.io/processvg/dist/explorer.html)).

## Before you use a drawing

processvg is a library of drawings, not a design tool. Nothing here is for construction. Dimensions and details without a cited source are assumed and illustrative. Symbols marked `Proposed` are not taken from a cited standard and need your firm’s agreement before use. Standards and references are listed in [`docs/sources.md`](docs/sources.md).

## For AI coding agents

Start with [`AGENTS.md`](AGENTS.md) for drawing rules, conventions and verification steps. Never hand-write symbol geometry or invent symbol IDs; look up IDs, ports and sources in:

- [`docs/embed.md`](docs/embed.md) — how to put live drawings in ChatGPT or any other HTML host, with [`dist/manifest.json`](dist/manifest.json) and [`dist/structures.json`](dist/structures.json) as data
- [`drawings/symbols/catalogue.json`](drawings/symbols/catalogue.json) — all 151 P&ID symbols and 24 structure records
- [`docs/scenes.md`](docs/scenes.md) — how to describe a P&ID as JSON, which is the easiest way for an agent to draw one
- [Engineering references](docs/scene-references.md) — why the examples use these arrangements and what they leave out
- [`drawings/assets/catalogue.json`](drawings/assets/catalogue.json) — all 12 machines and 18 built structures, with parts, sizes and file paths

See [`docs/agents.md`](docs/agents.md) for the inline render profile, Plotter role mapping and check exceptions.

## Repository layout

| Path | Contents |
|---|---|
| [`src/index.mjs`](src/index.mjs) | Public JavaScript API |
| [`drawings/symbols/`](drawings/symbols/) | Standalone symbol SVGs (`svg/`), legend sheets and [`catalogue.json`](drawings/symbols/catalogue.json) |
| [`drawings/assets/`](drawings/assets/) | Machine and structure SVGs, HTML sheets, [`index.html`](drawings/assets/index.html) and [`catalogue.json`](drawings/assets/catalogue.json) |
| [`dist/`](dist/) | The library as one browser script, made by `npm run build:inline` |
| [`examples/`](examples/) | Complete example drawings built from the library |
| [`docs/`](docs/) | Standards ([`sources.md`](docs/sources.md)), structure specs ([`structures.md`](docs/structures.md)), family notes ([`family-01.md`](docs/family-01.md)–[`family-09.md`](docs/family-09.md)) and agent guide ([`agents.md`](docs/agents.md)) |
| [`vendor/plotter/`](vendor/plotter/) | Unmodified upstream Plotter package |

From a clone (requires Node 20+ and Python 3):

```sh
npm run build    # regenerate drawings/ from src/ and examples/
npm run check    # check every drawing and run the test suite
npm run build:gifs  # record the README animations again (needs Chromium and ffmpeg)
npm run gallery  # serve the gallery at http://127.0.0.1:8000
```

## Licence

processvg is licensed under the [MIT License](LICENSE). Vendored Plotter is under its [MIT License](vendor/plotter/LICENSE), and the Cal Sans font is under the [SIL Open Font License 1.1](vendor/plotter/assets/fonts/OFL.txt). The gallery is set in Newsreader and IBM Plex, under the same licence ([Newsreader](gallery/fonts/newsreader-OFL.txt), [Plex](gallery/fonts/IBM-Plex-OFL.txt)).
