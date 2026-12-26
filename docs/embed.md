# Live drawings in one HTML page

For agents that build an interactive drawing in a chat widget, a sandboxed frame or any other page that cannot load modules. The
library runs in the page. You write inputs, controls and explanations. The library draws.

**Do not write equipment or tank geometry yourself, and do not change path data.** If the library cannot draw something, say so.

## Get it

| File | Size | Has |
|---|---|---|
| [`dist/processvg.units.browser.js`](https://itama8.github.io/processvg/dist/processvg.units.browser.js) | about 340 kB, 104 kB gzipped | 24 structures, 12 machines |
| [`dist/processvg.browser.js`](https://itama8.github.io/processvg/dist/processvg.browser.js) | about 720 kB, 227 kB gzipped | the same, and 151 P&ID symbols, scenes and instruments |
| [`dist/manifest.json`](https://itama8.github.io/processvg/dist/manifest.json) | | version, commit, exact sizes, hashes, IDs, licences |
| [`dist/structures.json`](https://itama8.github.io/processvg/dist/structures.json) | | what each structure takes, and every diagnostic |
| [`drawings/assets/catalogue.json`](https://itama8.github.io/processvg/drawings/assets/catalogue.json) | | parts, sizes, sources and finished SVG files |

From the repository, use the same paths under `https://raw.githubusercontent.com/itama8/processvg/main/`.

Take the smaller file unless you need symbols. Download it with a tool and put its text inside a `<script>` with a program. Do not
retype it, shorten it or rebuild it from the source files. It is safe inside `<script>`, needs no other file and makes no requests.
It needs a browser from 2023 or later.

**If your host cannot take 340 kB of script,** show finished SVG files from `drawings/assets/` and link to the
[gallery](https://itama8.github.io/processvg/), where structures can be resized and cut. Say that the picture is not live.

## Draw

```html
<div id="here" style="max-width:480px"></div>
<script>/* the text of processvg.units.browser.js */</script>
<script>
  const place = document.getElementById("here");
  const { svg, parts } = ProcessVG.compactView("pump-submersible", { view: "section", labels: true, width: place.clientWidth / 1.2 });
  place.innerHTML = svg;
  place.firstElementChild.style.cssText = "display:block;width:100%;height:auto";
</script>
```

`compactView(asset, options)` draws one view, cropped, with no title or notes. Its ink is `currentColor`, and it has no background and no
`<style>`, so it follows the theme of the page. The asset is a machine's ID or a built structure's model.

| Option | |
|---|---|
| `view` | Machines: see `assetInfo(id).views`. Structures: `section` or `plan` |
| `cut` | `A-A` (lengthwise) or `B-B` (across), for a structure's section |
| `width` | In drawing units, 240 unless given. Text is 10 units high, so for a place `w` px wide pass `w / 1.2` and it is 12 px |
| `labels` | `true` adds the part numbers, where the library has them, and the letters of the section lines |
| `equipment` | `false` leaves the machines out of a structure |
| `id` | Give each its own when one page shows the same view twice |

The answer has `svg`, `width`, `height`, `title`, `status` and the facts that go beside it: `parts`, `sizes` and `notes` for a machine;
`geometry`, `water`, `cuts`, `ports`, `components`, `decanter`, `evidenceGaps` and `diagnostics` for a structure. Set those in ordinary HTML text.

## A wet well that can be resized and cut

```js
const checked = ProcessVG.validateStructure("raw-sewage-wet-well",
  { construction: true, lengthM: 9, widthM: 6, parameters: { pumpCount: 2 } },
  { "A-A": 2.5, "B-B": 4 });            // section lines, in metres from the south wall and from the inlet wall
if (checked.ok) {
  plan.innerHTML = ProcessVG.compactView(checked.model, { view: "plan" }).svg;
  section.innerHTML = ProcessVG.compactView(checked.model, { cut: "A-A" }).svg;
} else {
  problem.textContent = checked.errors.map(({ message }) => message).join(" ");   // and keep the last drawing
}
```

Make one model for each change and draw every view from it. `construction: true` gives walls, pipes and machines as built. The six
structures without a construction have only the outline views of `composeStructure`, in the larger file.

## An SBR with a moving water level

```js
const level = ProcessVG.structureSchema("sbr-basin").inputs.find(({ path }) => path === "water.currentRL");  // minimum, maximum, default, unit
const checked = ProcessVG.validateStructure("sbr-basin",
  { construction: true, water: { currentRL: 104.2 }, decanter: { id: "decanter-swing-arm" } });       // or "decanter-floating"
if (checked.ok) {
  const { intakeM, angleDeg } = ProcessVG.solveStructureDecanter(checked.model);
}
```

Draw again on every `input` event of the slider. Do not make a set of pictures in advance. `angleDeg` is `null` for the floating one.

## Inputs and what can be wrong

`structureSchema(kind, options)` lists each input with its `path`, `type`, `unit`, `default` and limits, read from a model made with those
options. `dist/structures.json` has the same for every structure with nothing given. Ask again when a size changes, because the limits of
water levels and section lines follow it. `derived` lists counts that a built structure works out from its size and does not take.

**The limits are what the library can draw. They are not design criteria**, and `engineeringCriteria` is always empty. A size within them can
still be refused, such as when pumps no longer fit.

`validateStructure(kind, options, cuts)` answers `{ ok, errors, warnings, model }`. Each message has the `path` of its input, `severity`,
`message`, and a `code` when it is one of `STRUCTURE_DIAGNOSTICS`. There is a `model` only when `ok`. `createStructureModel` throws
instead, and says nothing about an input whose name it does not know.

## Parts, by name

`assetInfo(id)` answers a machine's `parts`: `{ id, number, name, known, source, assumed, views }`. In every SVG of that machine, compact
or not:

| Attribute | On | Stays the same |
|---|---|---|
| `data-part` | Every mark of a numbered part, and its number and leader | In all views of the asset, and between versions |
| `data-callout` | The number, its circle, line and dot. The value is the number | The number may change; use `data-part` |
| `data-part-number` | The same marks as `data-part`, only from `assetDrawings(id, { parts: true })` | The number may change; use `data-part` |
| `data-feature` | Every mark, by what it is, such as `vane` or `bolt` | In the asset |
| `data-fluid` | The tinted way of the fluid, such as `sewage`, `air` or `water` | In the asset |

In a structure from `compactView` or `composeStructure`, `data-part` is the `id` of a component, such as `pump-submersible-1`, `data-feature`
is what a mark is, and `data-port`, `data-medium` and `data-direction` are on each port. `compactView` also has `data-cut-line` on the section
lines in a plan, and `data-asset`, or `data-structure-asset`, on the group round it all.

```js
for (const mark of place.querySelectorAll('[data-part="impeller"]')) {
  if (mark.tagName !== "text") mark.setAttribute("stroke", "#d9541e");
  mark.parentNode.setAttribute("opacity", "1");    // quiet marks sit in a group at 0.32
}
for (const fluid of place.querySelectorAll("[data-fluid]")) fluid.setAttribute("fill", "#2f7fc4");
```

The pump and the diffuser have close-ups. `assetDrawings(id, { detail: "seals" })` gives the section with a ring round the place, and then the close-up;
`EQUIPMENT_DETAILS[id]` lists them. Pieces that only a close-up shows are in `assetSheet(id).pieces`: find one by `data-feature`. Its `data-part` is the
numbered part it belongs to, if there is one, and its `data-part-number` is its own number and then that part's.

A part can be hidden in a view: look in its `views`. The chamber of the filter press is a space, so only its number is marked. The numbered
parts of a structure's full sheet have no `id` yet.

## Say where it comes from

Show this with the drawing: the machine or structure's ID, `ProcessVG.RUNTIME.version` and `.commit`, and that it is illustrative and not for
construction. A part or size with `source: null` is assumed: say so. A `source` such as `SEW-2013-A:5.12.3.18` is a clause to look up. It
does not make the drawing a checked design. Do not present a default size as a recommendation.

## Test it

Open the page with the network off, at 320, 375 and 1000 px wide, in light and dark. Look for text under 11 px, anything cut off and
sideways scrolling. Give a wrong input and see that a message appears. The repository's own example does all this:
[`examples/embed/explorer.html`](../examples/embed/explorer.html), checked by `npm run check:embed`, and as one file in `dist/explorer.html`.

## For maintainers

`npm ci && npm run build:inline` makes `dist/` from `src/`. The bundler, esbuild, is a pinned development dependency; the library itself has
none. Only files in `src/` and Plotter's helpers can go in, and the build stops at anything else. `RUNTIME.source` is a hash of those files, and
a test fails when `dist/` is older than `src/`. `RUNTIME.commit` ends in `+modified` when the source was not committed: to publish, commit
`src/`, build, then commit `dist/`.
