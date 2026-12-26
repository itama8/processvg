// One symbol as an SVG file of its own, cropped to its ink, for anyone who wants the picture and not the library.
import { INSTRUMENT_PRESETS, byId, placeSymbol } from "./library.mjs";
import { render, svgDoc } from "./render.mjs";

const PAD = 3;

/** The extent of an SVG path of absolute M, L, A, Q, C and Z commands, as points it goes through. */
function pathPoints(d) {
  const out = [];
  let at = [0, 0], start = at;
  for (const [, command, rest] of d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    const values = (rest.match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/gi) ?? []).map(Number), size = { M: 2, L: 2, A: 7, Q: 4, C: 6, Z: 0 }[command];
    if (size === undefined) throw new RangeError(`Unsupported path command ${command}`);
    if (command === "Z") { at = start; continue; }
    for (let i = 0; i < values.length; i += size) {
      const v = values.slice(i, i + size), to = v.slice(-2), from = at;
      const curve = command === "A" ? arcAt(from, v) : command === "Q" ? (t) => [0, 1].map((k) => (1 - t) ** 2 * from[k] + 2 * t * (1 - t) * v[k] + t * t * to[k])
        : command === "C" ? (t) => [0, 1].map((k) => (1 - t) ** 3 * from[k] + 3 * t * (1 - t) ** 2 * v[k] + 3 * t * t * (1 - t) * v[k + 2] + t ** 3 * to[k]) : null;
      if (curve) for (let n = 1; n < 32; n++) out.push(curve(n / 32));
      out.push(to);
      at = to;
      if (command === "M" && i === 0) start = to;
    }
  }
  return out;
}

/** A point along an elliptical arc, by the SVG specification's change from end points to a centre (F.6.5). */
function arcAt([x1, y1], [rx, ry, turn, large, sweep, x2, y2]) {
  if (!rx || !ry || x1 === x2 && y1 === y2) return (t) => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
  const phi = turn * Math.PI / 180, [c, s] = [Math.cos(phi), Math.sin(phi)], dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
  const x = c * dx + s * dy, y = c * dy - s * dx, grow = Math.max(1, Math.sqrt((x / rx) ** 2 + (y / ry) ** 2)), [a, b] = [rx * grow, ry * grow];
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (a * a * b * b - a * a * y * y - b * b * x * x) / (a * a * y * y + b * b * x * x)));
  const cx = k * a * y / b, cy = -k * b * x / a, from = Math.atan2((y - cy) / b, (x - cx) / a);
  let by = Math.atan2((-y - cy) / b, (-x - cx) / a) - from;
  if (sweep && by < 0) by += 2 * Math.PI; else if (!sweep && by > 0) by -= 2 * Math.PI;
  return (t) => {
    const u = a * Math.cos(from + by * t) + cx, v = b * Math.sin(from + by * t) + cy;
    return [c * u - s * v + (x1 + x2) / 2, s * u + c * v + (y1 + y2) / 2];
  };
}

/** The box round some shapes: `[left, top, right, bottom]`. Text is measured by its length, so its box is only near. */
export function shapeBounds(shapes) {
  const points = shapes.flatMap((shape) => {
    if (shape.d) return pathPoints(shape.d);
    if (shape.c) { const [x, y, r] = shape.c; return [[x - r, y - r], [x + r, y + r]]; }
    if (shape.t) { const [x, y, text] = shape.t, wide = String(text).length * 6, left = { start: 0, end: wide }[shape.align] ?? wide / 2; return [[x - left, y - 9], [x - left + wide, y + 3]]; }
    if (shape.bounds) { const [a, b, c, d] = shape.bounds; return [[a, b], [c, d]]; }
    return [];
  });
  const [xs, ys] = [0, 1].map((k) => points.map((point) => point[k]));
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/** The options that draw a symbol the way its legend sheet shows it. */
export function symbolOptions(id) {
  const symbol = byId[id];
  if (!symbol) throw new RangeError(`Unknown symbol: ${id}`);
  if (Object.hasOwn(INSTRUMENT_PRESETS, id)) return { mode: "candidate" };
  if (symbol.cat === "Primary elements") return { mode: "current" };
  // At this size a closed valve can be drawn filled, and needs no NC beside it.
  if (symbol.states && (symbol.valve || symbol.gate)) return { renderScale: 4 };
  return symbol.pump ? { variant: symbol.pump.defaultVariant } : {};
}

/**
 * A symbol as a standalone SVG, cropped to its ink. `closed` for the symbols that have states, `scale` for how large it is
 * shown, and `profile` and `theme` as in `svgDoc`. Answers `{ svg, width, height, ports }` with the ports in the SVG's own units.
 */
export function symbolSvg(id, { closed, scale = 4, profile, theme, ...options } = {}) {
  const symbol = byId[id], drawn = { ...symbolOptions(id), ...(closed !== undefined && { closed }), ...options };
  if (closed !== undefined && !symbol.states) throw new RangeError(`${id} has no open and closed states`);
  const [left, top, right, bottom] = shapeBounds(placeSymbol(id, { x: 0, y: 0 }, drawn).shapes);
  const x = Math.ceil(PAD - left), y = Math.ceil(PAD - top), width = Math.ceil(x + right + PAD), height = Math.ceil(y + bottom + PAD);
  const { shapes, ports = [], portNames } = placeSymbol(id, { x, y }, drawn), name = `${symbol.name}${closed === undefined ? "" : `, ${symbol.stateLabels?.[closed ? 1 : 0].toLowerCase() ?? (closed ? "closed" : "open")}`}`;
  const svg = svgDoc(`${id}${closed ? "-closed" : ""}`, name, `P&ID symbol. Source: ${symbol.src.map(({ std, ref }) => [std, ref].filter(Boolean).join(" ")).join("; ")}.`, render(shapes, { profile }), { profile, theme, width, height });
  return { svg: svg.replace(`width="${width}" height="${height}" role`, `width="${width * scale}" height="${height * scale}" role`), name, width, height,
    ports: ports.map((point, i) => ({ ...(portNames?.[i] && { name: portNames[i] }), at: Array.isArray(point) ? point : point.point ?? point.at })) };
}

