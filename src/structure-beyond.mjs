// What a reader sees past the plane of a section: every part on the far side, with whatever stands nearer taken out of it.
// The parts are flat outlines at a depth, so the nearest are drawn first and each one hides what is behind it.

const near = 1e-6;
const ringOf = ({ centre: [x, y], radius }) => Array.from({ length: 60 }, (_, i) => [x + radius * Math.cos(i * Math.PI / 30), y + radius * Math.sin(i * Math.PI / 30)]);
const outlineOf = (shape) => shape.type === "circle" ? ringOf(shape) : shape.points;

/** Whether a point is inside an outline or on its edge. An edge that lies on a nearer one is not drawn twice. */
function covers(ring, [x, y]) {
  let inside = false;
  for (const [i, [bx, by]] of ring.entries()) {
    const [ax, ay] = ring[(i + ring.length - 1) % ring.length], dx = bx - ax, dy = by - ay, long = dx * dx + dy * dy;
    if (long > 0) {
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / long));
      if (Math.hypot(ax + t * dx - x, ay + t * dy - y) < near) return true;
    }
    if (ay > y !== by > y && x < ax + (y - ay) * dx / dy) inside = !inside;
  }
  return inside;
}

/** Where along a-b it crosses the edges of an outline, as parts of its length. */
function crossings([ax, ay], [bx, by], ring) {
  const ux = bx - ax, uy = by - ay, out = [];
  for (const [i, [dx, dy]] of ring.entries()) {
    const [cx, cy] = ring[(i + ring.length - 1) % ring.length], vx = dx - cx, vy = dy - cy, det = ux * vy - uy * vx;
    if (Math.abs(det) < 1e-12) {
      // Along the same line: the ends of the edge are where it may begin or stop to be covered.
      const long = ux * ux + uy * uy;
      if (long > 0) for (const [px, py] of [[cx, cy], [dx, dy]]) out.push(((px - ax) * ux + (py - ay) * uy) / long);
      continue;
    }
    const t = ((cx - ax) * vy - (cy - ay) * vx) / det, w = ((cx - ax) * uy - (cy - ay) * ux) / det;
    if (w >= -1e-9 && w <= 1 + 1e-9) out.push(t);
  }
  return out.filter((t) => t > 0 && t < 1);
}

/** The least and the greatest of an outline, on each axis. An outline is asked for many times, so its box is kept. */
const boxes = new WeakMap();
function boxOf(ring) {
  if (!boxes.has(ring)) boxes.set(ring, [0, 1].map((k) => [Math.min(...ring.map((p) => p[k])), Math.max(...ring.map((p) => p[k]))]));
  return boxes.get(ring);
}
/** Whether a point is in the box of an outline. Most are not, and need no look at its edges. */
const inBox = ([[x0, x1], [y0, y1]], [x, y]) => x >= x0 - near && x <= x1 + near && y >= y0 - near && y <= y1 + near;

/** The pieces of a shape that no ring covers. A shape that is all there stays as it is. */
export function uncovered(shape, rings) {
  const points = outlineOf(shape), closed = shape.type === "circle" || shape.closed;
  const own = boxOf(points), over = rings.filter((ring) => boxOf(ring).every(([low, high], k) => low <= own[k][1] + near && high >= own[k][0] - near));
  const ends = closed ? [...points, points[0]] : points, runs = [];
  let whole = true, open = null;
  for (let i = 1; i < ends.length; i++) {
    const [a, b] = [ends[i - 1], ends[i]], at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const stops = [...new Set([0, ...over.flatMap((ring) => crossings(a, b, ring)), 1])].sort((p, q) => p - q);
    for (let k = 1; k < stops.length; k++) {
      if (stops[k] - stops[k - 1] < 1e-9) continue;
      const middle = at((stops[k] + stops[k - 1]) / 2);
      if (over.some((ring) => inBox(boxOf(ring), middle) && covers(ring, middle))) { whole = false; open = null; continue; }
      if (!open) runs.push(open = [at(stops[k - 1])]);
      open.push(at(stops[k]));
    }
  }
  if (whole) return [shape];
  // A closed outline that starts in the open is one run across its first corner, not two.
  if (closed && runs.length > 1 && runs[0][0].every((v, k) => Math.abs(v - runs.at(-1).at(-1)[k]) < near)) runs[0].unshift(...runs.pop().slice(0, -1));
  return runs.map((run) => ({ type: "path", points: run, closed: false }));
}

/**
 * `front`: outlines the plane itself goes through. `parts`: `{ depth, shapes, hides }`, of what is past it. `hides` is for
 * an outline that covers what is behind it without being drawn.
 * Answers the lines that are seen, each with its part's own fields.
 */
export function seenBeyond(front, parts) {
  const rings = front.map(outlineOf), out = [];
  for (const { shapes, hides = [] } of parts.toSorted((a, b) => a.depth - b.depth)) {
    for (const shape of shapes) for (const piece of uncovered(shape, rings)) {
      const { type, points, closed, centre, radius, ...rest } = shape;
      out.push({ ...rest, ...piece, beyond: true });
    }
    rings.push(...hides, ...shapes.filter((shape) => shape.type === "circle" || shape.closed).map(outlineOf));
  }
  return out;
}
