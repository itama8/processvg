// What equipment is drawn with: points along curves, and a sheet that collects a view's lines, cut faces and fluid.
// Millimetres, with y up.

export const rad = (degrees) => degrees * Math.PI / 180;
/** Points along an arc, in degrees anticlockwise from the right. */
export const arc = (x, y, r, from, to, ry = r) => {
  const steps = Math.max(2, Math.ceil(Math.abs(to - from) / 2.5));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = rad(from + (to - from) * i / steps);
    return [x + r * Math.cos(a), y + ry * Math.sin(a)];
  });
};
/** Points along a cubic curve. */
export const curve = (a, b, c, d) => Array.from({ length: 17 }, (_, i) => {
  const t = i / 16, u = 1 - t;
  return [0, 1].map((k) => u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k]);
});
export const mirror = (points) => points.map(([x, y]) => [-x, y]);
export const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** Collects what a view shows. */
export function sheet() {
  const primitives = [], materials = [], fluid = [];
  const line = (id, points, role = "primary", closed = false) => primitives.push({ id, type: "path", role, points, closed });
  return {
    line,
    shape: (id, points, role = "primary") => line(id, points, role, true),
    circle: (id, x, y, radius, role = "primary") => primitives.push({ id, type: "circle", role, centre: [x, y], radius }),
    /** A part the plane goes through: its outline, hatched one way or the other so that parts that touch differ. */
    cut: (id, points, lean = 1) => {
      line(id, points, "section", true);
      materials.push({ id, rings: [points], lean });
    },
    both(draw) { draw((points) => points, 1); draw(mirror, -1); },
    flow: (points) => fluid.push(points),
    keep: (parts) => primitives.push(...parts),
    done: () => ({ primitives, materials, fluid }),
  };
}

/** Points turned anticlockwise about zero, then moved. */
export const turned = (points, degrees, [x, y] = [0, 0]) => {
  const c = Math.cos(rad(degrees)), s = Math.sin(rad(degrees));
  return points.map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]);
};
/** The outline of a straight bar or pipe between two points, so much to each side of the line between them. */
export const bar = ([x0, y0], [x1, y1], half) => {
  const long = Math.hypot(x1 - x0, y1 - y0), dx = (y1 - y0) / long * half, dy = (x1 - x0) / long * half;
  return [[x0 - dx, y0 + dy], [x1 - dx, y1 + dy], [x1 + dx, y1 - dy], [x0 + dx, y0 - dy]];
};
/** The line where a drawing leaves off something that goes on: straight, with one kink in the middle. */
export const brokenOff = ([x0, y0], [x1, y1], kink) => {
  const long = Math.hypot(x1 - x0, y1 - y0), u = [(x1 - x0) / long, (y1 - y0) / long], m = [(x0 + x1) / 2, (y0 + y1) / 2];
  const at = (along, off) => [m[0] + u[0] * along - u[1] * off, m[1] + u[1] * along + u[0] * off];
  return [[x0, y0], at(-kink, 0), at(-kink / 3, kink), at(kink / 3, -kink), at(kink, 0), [x1, y1]];
};
export const freeze = (value) => {
  if (value && typeof value === "object" && !Object.isFrozen(value)) { Object.freeze(value); Object.values(value).forEach(freeze); }
  return value;
};

/** Outlines for a structure, in metres, without roles: the structure says how they are drawn. */
export const inMetres = ({ primitives }) => freeze(primitives.map(({ id, type, points, closed, centre, radius }) => type === "circle"
  ? { id, type, centre: centre.map((v) => v / 1000), radius: radius / 1000 }
  : { id, type, closed, points: points.map((point) => point.map((v) => v / 1000)) }));
