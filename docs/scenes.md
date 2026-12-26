# Scenes

A scene is a drawing written as JSON. You name the items, say what each one is next to, and say what joins what. The library
checks the scene, finds the places, routes the lines round the items, finds room for the labels and draws it. You write no
coordinates and no path data.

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
import { renderScene, validateScene } from "processvg";

const { ok, errors, warnings } = validateScene(scene); // each { path, message }
const { svg, places } = renderScene(scene, { theme: "dark" }); // or { profile: "print" } or { profile: "inline" }
```

`renderScene` throws when there is an error, and the thrown error has the full lists as `errors` and `warnings`. `places` tells
where each item came to be. The same scene always gives the same SVG.

Larger examples are in [`examples/scenes/`](../examples/scenes/), and the gallery lets you change them and see the result:
[pumping](https://itama8.github.io/processvg/#/drawings/raw-sewage-pumping),
[aeration](https://itama8.github.io/processvg/#/drawings/aeration-control),
[dosing](https://itama8.github.io/processvg/#/drawings/chemical-dosing) and
[inlet works](https://itama8.github.io/processvg/#/drawings/inlet-works).

See the [engineering references](scene-references.md) for the equipment choices, operating assumptions and omissions in the examples.

## The parts of a scene

| Key | What it holds |
|---|---|
| `title` | Needed. The drawing's name, for screen readers and files. It is not drawn |
| `desc` | What the drawing shows, for readers who do not see it. Written for you if you leave it out |
| `sheet` | The number of this drawing, such as `"P-102"`. Needed when it has links |
| `size` | `[width, height]` of the sheet. `[560, 440]` if you leave it out |
| `symbols` | Symbols from the library, by a name you choose |
| `units` | Plain boxes and circles, for tanks and process units |
| `joints` | Dots where lines branch |
| `links` | Flags where a line goes to another drawing, or comes from one |
| `lines` | What joins what |
| `notes` | Words of their own |
| `tank` | A built tank in section or plan. A tank is a drawing by itself, with no other items |

## Where things go

The first item needs no place. Every other one says what it is `next` to, or has a place `at`. The drawing is then set in the
middle of the sheet.

| Key | Meaning |
|---|---|
| `next` | `"P1.discharge"`: in line with that port, on the side the port faces. `"P1"`: beside the whole item |
| `side` | `right`, `left`, `above` or `below`, to choose another side |
| `gap` | The distance, 40 if you leave it out. `[24, 74]` means 24 to the right and 74 down |
| `port` | Which of this item's own ports goes there. Usually `in`, found for you |
| `at` | `[x, y]`, for the rare item that is next to nothing |

Valves, gates and actuators turn to suit the pipe they are on. Give `turn` to decide it yourself.

## Symbols, units and joints

**Symbols** take an `id` from [`catalogue.json`](../drawings/symbols/catalogue.json), and if you need them:

- `tag`: `"P-101"`, or `"LIT-2"`, which goes inside an instrument's bubble
- `label`: text, or a list of up to three lines. `labelAt` chooses its side
- `closed`: `true` for a valve or gate that is normally closed
- `standby`: `true` draws it faint
- `turn`: 0, 90, 180 or 270, clockwise
- `scale`: from 0.5 to 4
- `options`: other options of `placeSymbol`

**Units** have a `shape` (`box` or `circle`), `width`, `height`, `label` and `standby`. Lines join them at `left`, `right`, `top` and
`bottom`, or at ports you name: `"ports": { "outlet": ["right", 0.8] }` is on the right side, 80% of the way down.

**Joints** have only a place. A line may join a joint from any side.

Port names are the same across the library: [`ports.md`](ports.md).

## Lines

`path` lists what the line passes, in the direction of flow. A bare name in the middle goes in at `in` and out at `out`. An end may
name its port, and `[x, y]` makes the line pass a point.

| `type` | Drawn for |
|---|---|
| `flow` | A process line with an arrow. The usual one |
| `process` | A process line without an arrow |
| `electric` | A signal. Chosen for you when a line joins an instrument |
| `data` | A data link |
| `pneumatic`, `hydraulic` | Instrument air, and oil or water that works an actuator. They go through valves: `["AIR", "SV1", "XV1"]` passes a solenoid valve and ends at the actuator |
| `shaft` | A drive |

`label` names the line, and `standby` draws it faint and dashed. A line that branches needs a joint, and a second line that
starts there.

`notes` are `{ "text", "next", "side", "gap" }`, or `{ "text", "at" }`. A note with neither goes to the foot of the sheet.

## More than one sheet

A link is a flag with the line's number and the other drawing's. It says `from` or `to`, never both, and has a place like any other
item. `label` says where the line goes, and `turn` and `standby` work as they do for a symbol.

```json
{
  "title": "Sludge pump",
  "sheet": "P-301",
  "links": {
    "IN": { "from": "P-201", "line": "150-WAS-201", "label": "Clarifiers" },
    "OUT": { "to": "P-302", "line": "100-WAS-301", "next": "P1.discharge", "label": "Thickening" }
  },
  "symbols": { "P1": { "id": "pump-pc", "next": "IN.out", "tag": "P-301" } },
  "lines": [{ "path": ["IN", "P1", "OUT"] }]
}
```

```js
import { validateSheets } from "processvg";

const { ok, errors, warnings } = validateSheets([p301, p302]); // each { sheet, path, message }
```

`validateSheets` checks each scene, and then that every line that leaves a drawing arrives on the other one with the same number. An
end that is missing, a number that differs, a line that is there twice and two drawings with one number are errors. A link to a
drawing that is not in the list is a warning, because its other end cannot be checked.

[Sheet P-301](../examples/scenes/sludge-pumping.json) and [sheet P-302](../examples/scenes/sludge-thickening.json) are such a pair.

## Tanks

```json
{
  "title": "SBR basin",
  "tank": { "kind": "sbr-basin", "lengthM": 18, "widthM": 8, "cuts": { "A-A": 2 }, "view": "section" }
}
```

`view` is `section` (A–A), `plan` or `across` (B–B, only for tanks that are not round). `cuts` moves a section line, in metres from the wall.
`equipment` and `notes` are `true` unless you say `false`. The kinds are the names under
[structures in the gallery](https://itama8.github.io/processvg/). Sizes are illustrative: nothing here checks a design.

## What is checked

**Errors** stop the drawing: a word, symbol, item or port that does not exist (with the nearest name that does), a signal line on
a process port, flow into a discharge or out of a suction, a link without its line number, two lines on one port without a joint, items that wait for each other,
and a drawing larger than its sheet.

**Warnings** do not: a process port that nothing joins, items or lines on top of each other, a label with little room, and a
`Proposed` symbol, which needs your firm's agreement. Fix them or be able to say why they are right.

A scene without errors is well joined. It is not a checked design.
