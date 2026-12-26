// One set of names for the points where lines join, whatever the symbol. The families name their ports in their own ways
// (`air_inlet`, `gas_in`, `influent`), and those names stay in `portNames` and `interfaces`. Here each also gets the shared one.

/** The shared name of each family's own port name. A name that is not here is already the shared one. */
const SHARED = {
  inlet: "in", influent: "in", gas_in: "in", ambient_inlet: "in", end_a: "in", solids_in: "in", grit_slurry_in: "in", slurry_in: "in", screenings_in: "in",
  liquid_in: "in", sewage_in: "in", raw_grit_in: "in", grit_in: "in",
  outlet: "out", effluent: "out", gas_out: "out", filtered_air_out: "out", end_b: "out", solids_out: "out", screened_out: "out", overflow_liquid: "out", liquid_out: "out",
  comminuted_out: "out", compacted_screenings: "out", dewatered_grit_out: "out", washed_grit_out: "out",
  screenings_discharge: "screenings", removed_screenings: "screenings", screenings_out: "screenings",
  underflow_grit: "grit", grit_slurry: "grit", grit_withdrawal: "grit", return_liquor: "return-liquor", wash_water: "wash-water", air_supply: "air", air_injection: "air",
  intake: "suction", lower_intake: "suction", liquid_intake: "suction", air_inlet: "suction", gas_inlet: "suction",
  upper_discharge: "discharge", mixed_discharge: "discharge", air_outlet: "discharge", gas_outlet: "discharge",
  motive_fluid: "motive", seal_liquid: "seal-liquid", drive: "shaft", input_shaft: "shaft-in", output_shaft: "shaft-out", shaft_a: "shaft-in", shaft_b: "shaft-out",
  electric_supply: "power", electric_in: "power-in", electric_out: "power-out", integral_mount: "mount",
};
/** Where the same word means something else on one symbol. */
const OWN = {
  "pump-inline": { inlet: "suction", outlet: "discharge" },
  "screenings-chute": { screenings_out: "out" },
};
/** Symbols drawn from the older sheets, which list their ports without names. */
const UNNAMED = {
  "fe-mag": ["in", "out", "instrument"], "fe-ultrasonic": ["instrument"], "fe-float": ["instrument"], "fe-hydrostatic": ["instrument"], "fe-flume": ["in", "out"], "fe-orifice": ["in", "out"],
  "screen-fine": ["in", "out"], "conveyor-screw": ["in", "out"], "grit-classifier": ["in", "out"], "grit-separator": ["in", "grit", "out"], container: ["in"], "mixer-static": ["in", "out"],
  "tank-open": ["in", "out"], "diffuser-grid": ["air"], decanter: ["out"],
};
/** Other words for a shared name. One that fits two ports of a symbol is refused, so nothing is joined by a guess. */
const ALSO = {
  in: ["inlet"], out: ["outlet"], suction: ["in", "inlet", "intake"], discharge: ["out", "outlet"], motive: ["in", "inlet"], shaft: ["drive"],
  "sample-in": ["in", "inlet"], "sample-out": ["out", "outlet"], process: ["in"], impulse: ["instrument"],
};
const SIGNALLED = new Set(["motor", "solenoid", "diaphragm", "cylinder"]);
const SIDES = ["left", "right", "top", "bottom"];
const plain = (name) => String(name).trim().toLowerCase().replace(/[\s_]+/g, "-");
const round = (value) => Math.round(value * 1000) / 1000 || 0;

/** The side of a symbol that a point is on in the drawing, so that "left" stays true when the symbol is turned. */
function side([px, py], { x = 0, y = 0 }) {
  const dx = px - x, dy = py - y;
  return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "top" : "bottom";
}

/** The top of an actuator that a signal works. A hand, a gearbox or a float works the others. */
function signal(actuator, head, operators, scale) {
  const { mechanism, extent } = operators[actuator]?.operator ?? {};
  if (!head || !SIGNALLED.has(mechanism)) return [];
  return [{ name: "signal", at: [0, 1].map((k) => round(head.point[k] - head.normal[k] * extent[1] * scale)) }];
}

/** Every named connection of a placed symbol: `{ name, at, also }`, where `also` lists the other names it answers to. */
export function connectionsOf(id, placed, at = {}, operators = {}) {
  const ports = placed.ports ?? [], scale = at.s ?? 1;
  let found;
  if (id.startsWith("inst-")) {
    // A bubble has no direction. Lines join it on its four sides, or on the ones its older drawing lists.
    const points = placed.anchors?.N ? Object.values(placed.anchors) : ports;
    found = points.map((point) => ({ name: side(point, at), at: point }));
  } else if (id.startsWith("operator-")) {
    const head = placed.anchors?.head;
    found = head ? [{ name: "mount", at: head.point }, ...signal(id, head, operators, scale)] : [];
  } else {
    const shown = placed.interfaces?.filter((port) => port.visible !== false).map((port) => port.id);
    const own = [placed.portNames, shown, UNNAMED[id]].find((names) => names?.length === ports.length) ?? [];
    found = own.map((name, i) => SIDES.includes(name) ? { name: side(ports[i], at), at: ports[i] } : { name: OWN[id]?.[name] ?? SHARED[name] ?? plain(name), at: ports[i], own: plain(name) });
    found.push(...signal(placed.metadata?.actuator?.headId, placed.anchors?.head, operators, scale));
  }
  const names = found.map(({ name }) => name), words = found.map(({ name, own }) => [...new Set([...(own ? [own] : []), ...(ALSO[name] ?? [])])].filter((word) => !names.includes(word)));
  return found.map(({ name, at: point }, i) => ({ name, at: [...point], also: words[i].filter((word) => !words.some((other, k) => k !== i && other.includes(word))) }));
}

/** The point of the connection with this name, or an error that says which names there are. */
export function findPort(id, connections, name) {
  const wanted = plain(name), found = connections.find((one) => one.name === wanted) ?? connections.find(({ also }) => also.includes(wanted));
  if (found) return [...found.at];
  throw new RangeError(connections.length ? `${id} has no port "${name}". It has: ${connections.map((one) => one.name).join(", ")}` : `${id} has no ports, so no line joins it`);
}
