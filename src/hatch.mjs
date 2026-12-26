/**
 * Lines at 45 degrees inside a region, each as its two ends. The region is a list of rings read by the even-odd rule.
 * All lines lie on one field, so regions that share a pitch and a lean line up.
 */
export function hatchRings(rings, pitch, lean = 1) {
  if (!(pitch > 0)) throw new RangeError("Hatch pitch must be positive");
  const place = ([x, y]) => y - lean * x;
  const places = rings.flat().map(place);
  const lines = [];
  for (let index = Math.ceil(Math.min(...places) / pitch); index * pitch < Math.max(...places); index++) {
    const at = index * pitch, ends = [];
    for (const ring of rings) for (const [i, a] of ring.entries()) {
      const b = ring[(i + 1) % ring.length], from = place(a) - at, to = place(b) - at;
      if (from >= 0 === to >= 0) continue;
      const part = from / (from - to);
      ends.push([a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part]);
    }
    ends.sort((a, b) => a[0] - b[0]);
    for (let i = 0; i + 1 < ends.length; i += 2) lines.push([ends[i], ends[i + 1]]);
  }
  return lines;
}
