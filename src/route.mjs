// Finds the way of a line between two ports: only level and upright, round what is in the way, with few bends.
const CLEAR = 10, BEND = 24, THROUGH = 4000, ALONG = 3000, CROSS = 40, EPS = 1e-6;
const AXES = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const round = (value) => Math.round(value * 1000) / 1000 || 0;
const same = (a, b) => Math.abs(a[0] - b[0]) < EPS && Math.abs(a[1] - b[1]) < EPS;

/** Whether the inside of a box `[left, top, right, bottom]` is on a level or upright segment. */
export function hitsBox([a, b], [left, top, right, bottom]) {
  return Math.max(a[0], b[0]) > left + EPS && Math.min(a[0], b[0]) < right - EPS && Math.max(a[1], b[1]) > top + EPS && Math.min(a[1], b[1]) < bottom - EPS;
}
/** How two segments meet: "along" when one lies on the other, "cross" when they cross, or nothing when they only touch. */
export function meeting([a, b], [c, d]) {
  const level = (p, q) => Math.abs(p[1] - q[1]) < EPS, first = level(a, b), second = level(c, d);
  const spans = (k, p, q, r, s) => Math.min(Math.max(p[k], q[k]), Math.max(r[k], s[k])) - Math.max(Math.min(p[k], q[k]), Math.min(r[k], s[k]));
  if (first === second) { const k = first ? 0 : 1; return Math.abs(a[1 - k] - c[1 - k]) < EPS && spans(k, a, b, c, d) > EPS ? "along" : undefined; }
  const [[p, q], [r, s]] = first ? [[a, b], [c, d]] : [[c, d], [a, b]], x = r[0], y = p[1];
  return x > Math.min(p[0], q[0]) + EPS && x < Math.max(p[0], q[0]) - EPS && y > Math.min(r[1], s[1]) + EPS && y < Math.max(r[1], s[1]) - EPS ? "cross" : undefined;
}
export const segmentsOf = (points) => points.slice(1).map((point, i) => [points[i], point]);

/** Leaves a port the way it faces, clear of its own symbol when there is room. */
function stub({ at, normal, box }, other) {
  if (!normal) return at;
  const [k, sign] = normal[0] ? [0, normal[0]] : [1, normal[1]], edge = box ? Math.max(0, sign * ((sign > 0 ? box[k + 2] : box[k]) - at[k])) : 0, ahead = sign * (other[k] - at[k]) - edge;
  const out = edge + (ahead > EPS && ahead < 2 * CLEAR ? ahead / 2 : CLEAR);
  return at.map((value, i) => i === k ? value + sign * out : value);
}
function simplify(points) {
  const out = [];
  for (const point of points.map((one) => one.map(round))) {
    if (out.length && same(out.at(-1), point)) continue;
    const [a, b] = out.slice(-2);
    if (b && (Math.abs(a[0] - b[0]) < EPS && Math.abs(b[0] - point[0]) < EPS || Math.abs(a[1] - b[1]) < EPS && Math.abs(b[1] - point[1]) < EPS)) out.pop();
    out.push(point);
  }
  return out;
}

/** `from` and `to` are `{ at, normal, box }`, the last two only when they are ports. Answers the points of the line. */
export function route(from, to, { boxes = [], lines = [] } = {}) {
  const drawn = lines.flatMap(segmentsOf);
  const toll = (segment) => boxes.reduce((sum, box) => sum + (hitsBox(segment, box) ? THROUGH : 0), 0)
    + drawn.reduce((sum, other) => { const how = meeting(segment, other); return sum + (how === "along" ? ALONG : how ? CROSS : 0); }, 0);
  const [dx, dy] = [0, 1].map((k) => to.at[k] - from.at[k]);
  if ((Math.abs(dx) < EPS || Math.abs(dy) < EPS) && !same(from.at, to.at)) {
    const way = [Math.sign(round(dx)), Math.sign(round(dy))], agrees = (normal, sign) => !normal || normal[0] === sign * way[0] && normal[1] === sign * way[1];
    if (agrees(from.normal, 1) && agrees(to.normal, -1) && toll([from.at, to.at]) < CROSS * 3) return [from.at.map(round), to.at.map(round)];
  }
  const start = stub(from, to.at), end = stub(to, from.at);
  const lanes = [0, 1].map((k) => [...new Set([start[k], end[k], (start[k] + end[k]) / 2, ...boxes.flatMap((box) => [box[k] - CLEAR, box[k + 2] + CLEAR])].map(round))].sort((a, b) => a - b));
  const [xs, ys] = lanes, at = (i, j) => [xs[i], ys[j]], key = (i, j, way) => (j * xs.length + i) * 4 + way;
  const [si, sj, ei, ej] = [xs.indexOf(round(start[0])), ys.indexOf(round(start[1])), xs.indexOf(round(end[0])), ys.indexOf(round(end[1]))];
  const facing = (normal, sign) => normal ? AXES.findIndex(([x, y]) => x === sign * normal[0] && y === sign * normal[1]) : -1, last = facing(to.normal, -1);
  const best = new Map(), before = new Map(), tolls = new Map(), heap = [];
  const push = (cost, state) => { let n = heap.push([cost, state]) - 1; while (n) { const up = (n - 1) >> 1; if (heap[up][0] <= heap[n][0]) break; [heap[up], heap[n]] = [heap[n], heap[up]]; n = up; } };
  const pop = () => {
    const top = heap[0], tail = heap.pop();
    if (heap.length) { heap[0] = tail; for (let n = 0; ;) { let low = n; for (const kid of [2 * n + 1, 2 * n + 2]) if (kid < heap.length && heap[kid][0] < heap[low][0]) low = kid; if (low === n) break; [heap[low], heap[n]] = [heap[n], heap[low]]; n = low; } }
    return top;
  };
  const first = facing(from.normal, 1);
  for (const way of first < 0 ? [0, 1, 2, 3] : [first]) { best.set(key(si, sj, way), 0); push(0, [si, sj, way]); }
  let found;
  while (heap.length) {
    const [cost, [i, j, way]] = pop(), here = key(i, j, way);
    if (cost > best.get(here)) continue;
    if (i === ei && j === ej && (last < 0 || way === last)) { found = here; break; }
    for (let next = 0; next < 4; next++) {
      if (next === (way + 2) % 4) continue;
      const turned = next === way ? 0 : BEND, [u, v] = [i + AXES[next][0], j + AXES[next][1]];
      // At the end a line may turn on the spot to face its port.
      const there = i === ei && j === ej && next === last ? [i, j] : [u, v];
      if (there[0] < 0 || there[1] < 0 || there[0] >= xs.length || there[1] >= ys.length) continue;
      const spot = there[0] === i && there[1] === j, name = `${Math.min(i, there[0])},${Math.min(j, there[1])},${next % 2}`, segment = [at(i, j), at(...there)];
      if (!spot && !tolls.has(name)) tolls.set(name, toll(segment));
      const total = cost + turned + (spot ? 0 : Math.abs(segment[0][0] - segment[1][0]) + Math.abs(segment[0][1] - segment[1][1]) + tolls.get(name)), to = key(...there, next);
      if (total < (best.get(to) ?? Infinity)) { best.set(to, total); before.set(to, here); push(total, [...there, next]); }
    }
  }
  const points = [];
  for (let state = found; state !== undefined; state = before.get(state)) { const cell = state >> 2; points.unshift(at(cell % xs.length, Math.floor(cell / xs.length))); }
  return simplify([from.at, ...(points.length ? points : [start, [end[0], start[1]], end]), to.at]);
}
