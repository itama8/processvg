# Port names

A port is a point where a line joins a symbol. Every symbol names its ports with the same few words, so a drawing can say
"pump discharge to valve in" without knowing how the symbol was made.

```js
const pump = placeSymbol("pump-centrifugal", { x: 200, y: 220 });
const valve = placeSymbol("valve-gate", { x: 300, y: 211 });
routeLine("line-flow", [pump.port("discharge"), valve.port("in")]);

pump.connections; // [{ name: "suction", at: [191, 220], also: ["in", "inlet", "intake"] }, …]
pump.port("outfall"); // RangeError: pump-centrifugal has no port "outfall". It has: suction, discharge
```

`port(name)` answers the point in the drawing, after the symbol is moved, scaled and turned. The catalogue lists the same names
under `connections`, for a symbol placed at (0, 0).

## The words

| Name | Where |
|---|---|
| `in`, `out` | Anything that flow passes through: lines, fittings, valves, gates, weirs, meters, screens, strainers |
| `suction`, `discharge` | Pumps, blowers and compressors. `in` and `out` work too |
| `motive` | The driving fluid of an ejector |
| `branch` | The third leg of a three-way valve, and a dampener |
| `left`, `right`, `top`, `bottom` | Junctions and instrument bubbles, as they are on the drawing, also when turned |
| `instrument` | The signal end of a meter or sensor |
| `signal` | The top of a motor, solenoid, diaphragm or cylinder, on a valve or gate or by itself |
| `process` | Where an air valve, pressure tap, seal or sample point joins the pipe |
| `impulse`, `sample-in`, `sample-out` | Pressure and sample lines |
| `air`, `wash-water`, `seal-liquid` | Services |
| `screenings`, `grit`, `return-liquor` | What screens and grit equipment take out |
| `shaft`, `shaft-in`, `shaft-out` | Drives and what they turn |
| `power`, `power-in`, `power-out`, `control`, `fuel` | Motors, variable speed drives and engines |
| `mount` | Where an actuator, probe, thermowell or built-in motor is fixed |

A name says where a line joins, and not which way it flows: a valve's `in` is its left side before it is turned.

## Other names that work

Each family also has its own names, such as `air_inlet`, `gas_in` and `lower_intake`. They stay in `portNames` and `interfaces`,
and `port()` accepts them, with `_` or `-`. A word that could mean two ports is refused: an ejector has two inlets, so it
answers to `motive` and `suction` but not to `in`.

## What to know

- The names follow the drawing. A pump drawn without its shaft has no `shaft`; choose the variant that shows it.
- Some instruments still place their older drawing by default, with two ports. `{ mode: "candidate" }` gives all four sides.
- `water-level`, `modifier-spring-return`, `mixer` and the plain `screen-bar` have no ports. `screen-bar` has them with
  `{ variant: "candidate" }`.
- `port` and `connections` belong to the placed symbol itself. A copy such as `{ ...placed }`, or one saved as JSON, loses them.
- Tanks name the openings in their walls by what passes through them, such as `sewage-in` and `air-in`: see `model.ports`.
