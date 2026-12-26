// Construction layouts for the chambers of the inlet works and for two small process tanks, with the parts in them.
// Local metres and RL. As in structure-construction.mjs, a number without a clause beside it is assumed and illustrative.

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const every = (pitch, start, end) =>
  Array.from({ length: Math.max(0, Math.floor((end - start) / pitch + 1e-6) + 1) }, (_, i) => start + i * pitch);
const rect = (x0, y0, x1, y1) => ({ type: "path", closed: true, points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] });
const ring = (points) => ({ type: "path", closed: true, points });
const open = (...points) => ({ type: "path", closed: false, points });

/**
 * Two of these start from sizes of their own. A detritor is far shallower than the outline of one: 0.5 to 1.1 m of water
 * (ME-2003:F5-31). A screen needs a straight channel before it, five times as long as it is wide (SEW-2013-A:5.6.1.8).
 */
export const INLET_SIZES = Object.freeze({
  "screen-channel-assembly": Object.freeze({ lengthM: 11, widthM: 1.2, depthM: 2, waterM: 1.3 }),
  "square-detritor": Object.freeze({ lengthM: 7, widthM: 6, depthM: 1.9, waterM: 1.4 }),
});

// A bar rack that rakes clean itself leans 0 to 30 degrees from upright (ME-2003:5-1/1).
const RACK = Object.freeze({ lean: Math.tan(Math.PI / 12), aboveM: 1.25, frameM: 0.3, barM: 0.06, pitchM: 0.09 });
const GATE = Object.freeze({ aboveM: 1.5, thickM: 0.05, fromEndM: 0.5 });
const DISC = Object.freeze({ radiusM: 0.9, halfM: 0.05, pitchM: 0.75, headerM: 0.2 });

/**
 * A chamber that takes the inflow low and lets it over a wall into a well with the outlet. The well has a higher floor, so
 * that there is no dead pocket below the outlet, and benching keeps solids out of the corner before the wall.
 */
function overWall({ L, W, F, WL }, { wellM, wallM, plateM = 0, inletM }) {
  const h = WL - F, x1 = L - wellM, x0 = x1 - wallM, foot = Math.min(0.5, x0 * 0.25, h * 0.2);
  const out = Math.min(0.25, h * 0.1, wellM * 0.3), wellRL = F + Math.max(h * 0.4, h - 1.5), z = wellRL + 0.08 + out, inlet = Math.min(inletM, h * 0.1);
  const tailRL = z + out * 0.6;
  return {
    benched: true, floor: { points: [[0, F], [x0 - foot, F], [x0, F + foot], [x1, wellRL], [L, wellRL]] },
    crossWall: { x0, x1, topRL: WL - plateM }, drop: { from: plateM ? x0 - 0.02 : x0, to: x1, tailRL }, across: Math.max(x0 * 0.4, x0 - foot - 0.5),
    bores: { "sewage-in": inlet, "overflow-out": out },
    ports: { "sewage-in": [0, W / 2, F + inlet + 0.15], "overflow-out": [L, W / 2, z] },
  };
}

export const inletLayouts = ({ launderAt, overheadM }) => ({
  "receiving-chamber": (size) => ({ ...overWall(size, { wellM: Math.min(1.5, size.L * 0.28), wallM: 0.25, inletM: 0.3 }), ladder: true }),
  "stilling-chamber": (size) => {
    const layout = overWall(size, { wellM: Math.min(0.9, size.L * 0.26), wallM: 0.2, plateM: 0.1, inletM: 0.25 }), { x0 } = layout.crossWall;
    return { ...layout, stilling: Math.min(0.6, x0 * 0.3), weirPlate: x0, mounts: { weir: [x0, size.W / 2, size.WL] } };
  },
  "screen-channel-assembly"({ L, W, D, F, T, WL }) {
    const run = (D + RACK.aboveM) * RACK.lean, last = L - run - 1.6;
    const foot = Math.max(Math.min(GATE.fromEndM + 5 * W + 0.4, last), L * 0.35), step = Math.min(0.1, D * 0.05), at = foot + (WL - F) * RACK.lean;
    const gates = [GATE.fromEndM, L - GATE.fromEndM];
    return {
      open: ["west", "east"], over: { "screenings-out": "Over the wall, on the conveyor" }, rack: { foot, gates }, overheadM: 1.8, across: foot - 0.6,
      floor: { points: [[0, F + step], [foot - 0.05, F + step], [foot + 0.35, F], [L, F]] }, drop: { from: at, to: at, tailRL: WL - Math.min(0.12, (WL - F) * 0.1) },
      ports: { "sewage-in": [0, W / 2, (F + step + WL) / 2], "sewage-out": [L, W / 2, (F + WL) / 2], "screenings-out": [foot + run + 0.42, W, T] },
      mounts: { "screen-bar": [foot + D * RACK.lean / 2, W / 2, F + D / 2], "gate-slide-inlet": [gates[0], W / 2, F + D / 2], "gate-slide-outlet": [gates[1], W / 2, F + D / 2] },
    };
  },
  "square-detritor"({ L, W, F, WL, D }) {
    const rise = Math.min(0.5, D * 0.27), floor = F + rise, wide = Math.min(0.65, L * 0.15), before = Math.min(0.45, L * 0.1);
    const x = (before + L - wide) / 2, radius = Math.min((L - wide - before) / 2, W / 2) - 0.06, reach = Math.min(0.3, W * 0.08);
    const launder = { ...launderAt(WL, floor), widthM: wide, depthM: WL - floor }, boreM = Math.min(0.2, (launder.depthM - launder.thicknessM) * 0.4);
    const low = [W - 2.6 * reach, W - 1.6 * reach], inlet = Math.min(0.2, (WL - floor) * 0.25);
    return {
      launder: { ...launder, boreM, outletRL: WL - launder.depthM + launder.thicknessM + boreM }, overheadM, across: x,
      pit: { bounds: [x - reach / 2, low[0], x + reach / 2, low[1]], rim: [x - 2 * reach, W - 4.1 * reach, x + 2 * reach, W], rise },
      corners: { centre: [x, W / 2], radius, slope: 0.45, highM: (WL - floor) * 0.7, end: L - wide, but: [x - 2 * reach, W - 4.1 * reach, x + 2 * reach, W] }, rake: { x, radius, before },
      bores: { "sewage-in": inlet, "grit-out": 0.1 },
      ports: { "sewage-in": [0, W / 2, Math.max((floor + WL) / 2, floor + inlet + 0.2)], "sewage-out": [L, W / 2, WL - launder.depthM + launder.thicknessM + boreM], "grit-out": [x, (low[0] + low[1]) / 2, F] },
      mounts: { "grit-classifier": [x, (low[0] + low[1]) / 2, F] },
    };
  },
  "disc-filter"({ L, W, F, T, WL }) {
    // The discs stay under water, and the filtrate rises over a weir past the partition (ME-2003:11-5/1, F11-30).
    const chamber = Math.min(1.5, L * 0.28), wallM = 0.25, x1 = L - chamber, x0 = x1 - wallM, h = WL - F;
    const radius = Math.min(DISC.radiusM, W / 2 - 0.35 * Math.min(1, W / 2), h * 0.4), z = Math.min(F + 0.4 + radius, WL - 0.12 - radius), header = DISC.headerM * radius / DISC.radiusM;
    const tailRL = WL - Math.min(0.35, h * 0.12), own = launderAt(tailRL, F), launder = { ...own, widthM: Math.min(own.widthM, chamber * 0.45), lipRL: tailRL };
    const first = Math.min(1.5, x0 * 0.35), xs = every(DISC.pitchM, first, x0 - 0.4), at = xs[Math.floor((xs.length - 1) / 2)] ?? first;
    return {
      launder, crossWall: { x0, x1, topRL: T, hole: { y: W / 2, z, radius: header } }, drop: { from: x0, to: x1, tailRL },
      discs: { xs: xs.length ? xs : [first], z, radius, header }, overheadM, across: at - DISC.halfM - 0.03, bores: { "backwash-waste": 0.08 },
      ports: { "feed-in": [0, W / 2, WL - Math.min(0.45, h * 0.2)], "filtrate-out": [L, W / 2, launder.outletRL], "backwash-waste": [xs[0] ?? first, W, z] },
      mounts: { "operator-motor": [Math.min(0.75, first * 0.5), W / 2, T] },
    };
  },
  "polymer-preparation-tank"({ L, W, F, T }) {
    const out = [L * 0.8, W, F + 0.35];
    return { mixer: [L / 2, W / 2, F + 1.1], across: L / 2, wallBaffles: true, bores: { "water-in": 0.05, "polymer-in": 0.05, "solution-out": 0.05 },
      ports: { "water-in": [0, W / 2, T - 0.25], "polymer-in": [L, W / 2, T - 0.25], "solution-out": out }, mounts: { "pump-dosing": out } };
  },
});

/** The parts of these layouts. The helpers are those of `constructionParts`. */
export function inletParts(model, { box, cylinder, line, add, moved, drive }) {
  const { construction: c, water, ports, geometry: { lengthM: L, widthM: W, floorRL: F, wallTopRL: T } } = model, mid = W / 2, WL = water.wlRL ?? water.currentRL, t = c.wallM;
  const port = (id) => ports.find((one) => one.id === id).anchorM;
  if (c.crossWall) {
    const { x0, x1, topRL, hole } = c.crossWall;
    box("cross-wall", [x0, 0, F], [x1, W, topRL], false, undefined, { hole });
  }
  if (c.ladder) {
    // Against the far wall, clear of the way the sewage comes in.
    const x = c.crossWall.x0 * 0.45, y = W - 0.18, z0 = F + 0.25, rungs = every(0.3, z0 + 0.15, T - 0.1), sides = [x - 0.2, x + 0.2];
    box("ladder", [x - 0.23, y - 0.03, z0], [x + 0.23, W - 0.02, T], false, undefined, { outline: {
      elevation: [...sides.map((u) => rect(u - 0.03, z0, u + 0.03, T)), ...rungs.map((z) => open([sides[0] + 0.03, z], [sides[1] - 0.03, z]))],
      end: [rect(y - 0.03, z0, y + 0.03, T), ...[z0 + 0.4, T - 0.3].map((z) => open([y + 0.03, z], [W, z]))],
      plan: [...sides.map((u) => rect(u - 0.03, y - 0.03, u + 0.03, y + 0.03)), open([sides[0] + 0.03, y], [sides[1] - 0.03, y])] } });
  }
  if (c.stilling) {
    const inlet = port("sewage-in")[2], top = Math.min(WL - 0.3, inlet + 0.9), edge = Math.min(0.35, W * 0.15);
    box("stilling-baffle", [c.stilling, edge, F + 0.12], [c.stilling + 0.06, W - edge, Math.max(top, F + 0.3)]);
    box("weir-plate", [c.weirPlate - 0.02, 0.05, WL - 0.3], [c.weirPlate, W - 0.05, WL]);
  }
  if (c.rack) rack(model, { box, cylinder });
  if (c.rake) {
    const { x, radius, before } = c.rake, floor = F + c.pit.rise, z0 = floor + 0.08, z1 = Math.min(floor + 0.32, WL - 0.1), n = every(0.45, 0.45, radius - 0.12);
    drive(x, false);
    cylinder("rake-shaft", x, mid, z0, T, 0.06);
    const truss = (centre) => [-1, 1].flatMap((k) => [ring([[centre + k * 0.06, z0], [centre + k * (radius - 0.05), z0], [centre + k * (radius - 0.05), z0 + 0.05], [centre + k * 0.06, z1]]),
      open(...n.map((r, i) => [centre + k * r, i % 2 ? z1 + (z0 + 0.05 - z1) * r / radius : z0]))]);
    // Drawn along the tank. Across it, both arms are seen from their ends.
    box("rake-arm", [x - radius + 0.05, mid - 0.1, z0], [x + radius - 0.05, mid + 0.1, z1], false, undefined, { outline: { elevation: truss(x), end: [rect(mid - 0.1, z0, mid + 0.1, z1)],
      plan: [-1, 1].map((k) => rect(x + k * 0.06, mid - 0.1, x + k * (radius - 0.05), mid + 0.1)) } });
    for (const k of [-1, 1]) for (const r of n) {
      const u = x + k * r, h = 0.17;
      box("rake-blade", [u - h, mid - 0.16, floor + 0.01], [u + h, mid + 0.16, z0], false, undefined, { outline: { elevation: [rect(u - h, floor + 0.01, u + h, z0)], end: [rect(mid - 0.16, floor + 0.01, mid + 0.16, z0)],
        plan: [ring([[u - h, mid - k * 0.16], [u - h + 0.04, mid - k * 0.16], [u + h, mid + k * 0.16], [u + h - 0.04, mid + k * 0.16]])] } });
    }
    cylinder("rake-sweep", x, mid, floor, T, radius, { planOnly: true, role: "centerline" });
    // Benching rises from the edge of the sweep towards each corner.
    for (const [a, b] of [[0, 0], [L - c.launder.widthM, 0], [0, W], [L - c.launder.widthM, W]]) for (const part of [0.2, 0.4, 0.6, 0.8]) for (const edge of [0, 1]) {
      const end = edge ? [a, mid + (b - mid) * (1 - part * 0.55)] : [x + (a - x) * (1 - part * 0.55), b], far = Math.hypot(end[0] - x, end[1] - mid);
      if (far > radius + 0.12) line("corner-benching", [[x + (end[0] - x) * radius / far, mid + (end[1] - mid) * radius / far, F], [...end, F]], { planOnly: true });
    }
    for (const y of every(0.5, (W - 0.5 * Math.floor((W - 0.5) / 0.5)) / 2, W - 0.2)) {
      const k = Math.sign(y - mid + 1e-6), u = before * 0.55, low = floor + 0.3 * (WL - floor), high = Math.min(T, WL + 0.08);
      box("deflector", [u, y - 0.09, low], [u + 0.2, y + 0.09, high], false, undefined, { outline: { elevation: [rect(u, low, u + 0.2, high)], end: [rect(y - 0.09, low, y + 0.09, high)],
        plan: [ring([[u, y - k * 0.09], [u + 0.03, y - k * 0.09], [u + 0.2, y + k * 0.09], [u + 0.17, y + k * 0.09]])] } });
    }
  }
  if (c.discs) discs(model, { box, cylinder, line, add, drive });
  if (c.wallBaffles) {
    const deep = Math.min(0.3, W * 0.1), low = F + 0.3, high = WL - 0.15;
    if (high > low + 0.1) for (const [lo, hi] of [[[mid * 0 + L / 2 - 0.02, 0.05], [L / 2 + 0.02, 0.05 + deep]], [[L / 2 - 0.02, W - 0.05 - deep], [L / 2 + 0.02, W - 0.05]], [[0.05, mid - 0.02], [0.05 + deep, mid + 0.02]], [[L - 0.05 - deep, mid - 0.02], [L - 0.05, mid + 0.02]]]) {
      box("wall-baffle", [...lo, low], [...hi, high]);
    }
    for (const [id, k] of [["water-in", 1], ["polymer-in", -1]]) {
      const [x, y, z] = port(id), b = c.bores[id], u = x + k * 0.35, end = Math.max(z - 0.35, Math.min(z - 0.12, WL + 0.1));
      const bend = [[x, z + b], [u, z + b], [u + k * b, z], [u + k * b, end], [u - k * b, end], [u - k * b, z - b], [x, z - b]];
      box("fill-pipe", [Math.min(x, u) - (k < 0 ? b : 0), y - b, end], [Math.max(x, u) + (k > 0 ? b : 0), y + b, z + b], false, undefined, { outline: { elevation: [ring(bend)], end: [rect(y - b, end, y + b, z + b)], plan: [rect(x, y - b, u + k * b, y + b)] } });
    }
  }
}

/** A raked bar rack with its chute and conveyor, and a penstock at each end of the channel. */
function rack({ construction: c, water, geometry: { widthM: W, floorRL: F, wallTopRL: T } }, { box, cylinder }) {
  const { foot, gates } = c.rack, { lean, frameM, barM, pitchM, aboveM } = RACK, WL = water.wlRL, t = c.wallM, top = T + aboveM, mid = W / 2;
  const at = (z) => foot + (z - F) * lean, slant = (z0, z1, near, far) => ring([[at(z0) + near, z0], [at(z1) + near, z1], [at(z1) + far, z1], [at(z0) + far, z0]]);
  const bars = Math.max(2, Math.round((W - 0.2) / pitchM)), gap = (W - 0.2) / bars, ends = [0.03, W - 0.1];
  const bar = T + 0.35, sprockets = [F + 0.22, top - 0.18];
  box("screen-rack", [at(F), 0.1, F + 0.02], [at(bar) + barM, W - 0.1, bar], false, undefined, { outline: { elevation: [slant(F + 0.02, bar, 0, barM)],
    end: Array.from({ length: bars + 1 }, (_, i) => open([0.1 + i * gap, F + 0.02], [0.1 + i * gap, bar])), plan: [...Array.from({ length: bars + 1 }, (_, i) => open([at(F), 0.1 + i * gap], [at(bar), 0.1 + i * gap]))] } });
  box("screen-frame", [at(F) - frameM, 0.03, F + 0.02], [at(top), W - 0.03, top], false, undefined, { outline: {
    elevation: [slant(F + 0.12, top, -frameM, 0)], end: [...ends.map((y) => rect(y, F + 0.12, y + 0.07, top)), rect(0.1, top - 0.28, W - 0.1, top)],
    plan: ends.map((y) => rect(at(F) - frameM, y, at(top), y + 0.07)) } });
  const mids = sprockets.map((z) => [at(z) - frameM / 2, z]);
  const side = (off) => open(...mids.map(([x, z]) => [x + off, z]));
  // Rakes ride up the face of the rack and come back down behind the frame's middle.
  const rakes = every(0.75, F + 0.55, top - 0.45);
  box("screen-rake", [at(F) - frameM, 0.1, F + 0.1], [at(top) + 0.05, W - 0.1, top - 0.05], false, undefined, { outline: {
    elevation: [...mids.map(([x, z]) => ({ type: "circle", centre: [x, z], radius: 0.09 })), side(-0.09), side(0.09), ...rakes.map((z) => rect(at(z) - 0.06, z - 0.02, at(z) + 0.05, z + 0.02))],
    end: rakes.map((z) => rect(0.12, z - 0.03, W - 0.12, z + 0.03)), plan: [] } });
  const [mx, mz] = mids[1], w = Math.min(0.5, W);
  box("screen-drive", [mx - 0.14, mid - w / 2, top], [mx + 0.14, mid + w / 2, top + 0.26], false, undefined, { outline: { elevation: [{ type: "circle", centre: [mx, top + 0.13], radius: 0.13 }],
    end: [rect(mid - w / 2, top, mid - w / 2 + 0.16, top + 0.26), rect(mid - w / 2 + 0.16, top + 0.04, mid + w / 2, top + 0.22)], plan: [rect(mx - 0.13, mid - w / 2, mx + 0.13, mid + w / 2)] } });
  // The chute starts where the bars end, and drops the screenings on the conveyor.
  const cx = c.portAnchors["screenings-out"][0], x0 = at(bar) + barM;
  box("screenings-chute", [x0, 0.1, T + 0.3], [cx + 0.1, W - 0.1, bar + 0.25], false, undefined, { outline: { elevation: [ring([[x0, bar], [cx - 0.12, T + 0.32], [cx + 0.1, T + 0.32], [cx + 0.1, bar + 0.25], [x0 + 0.07, bar + 0.25]])], end: [rect(0.1, T + 0.32, W - 0.1, bar + 0.25)],
    plan: [rect(x0, 0.1, cx + 0.1, W - 0.1)] } });
  box("screenings-conveyor", [cx - 0.19, 0, T], [cx + 0.19, W + t, T + 0.3], false, undefined, { outline: {
    elevation: [open([cx - 0.17, T + 0.3], [cx - 0.17, T + 0.17], [cx - 0.12, T + 0.06], [cx, T + 0.02], [cx + 0.12, T + 0.06], [cx + 0.17, T + 0.17], [cx + 0.17, T + 0.3]), { type: "circle", centre: [cx, T + 0.17], radius: 0.12 }, { type: "circle", centre: [cx, T + 0.17], radius: 0.03 }],
    end: [rect(0, T + 0.02, W + t, T + 0.3)], plan: [rect(cx - 0.17, 0, cx + 0.17, W + t), ...every(0.15, 0.1, W + t - 0.1).map((y) => open([cx - 0.12, y - 0.05], [cx + 0.12, y + 0.05]))] } });
  for (const [i, x] of gates.entries()) {
    const partId = `gate-slide-${i ? "outlet" : "inlet"}`, high = T + GATE.aboveM, half = GATE.thickM / 2, leaf = Math.min(WL + 0.12, T), tall = Math.min(WL + 0.15 - F, high - 0.3 - leaf);
    box("gate-frame", [x - 0.08, 0, F], [x + 0.08, W, high], false, partId, { outline: { elevation: [rect(x - 0.08, F, x + 0.08, high - 0.12)],
      end: [rect(0, F, 0.08, high - 0.12), rect(W - 0.08, F, W, high - 0.12), rect(0, high - 0.24, W, high - 0.12)], plan: [rect(x - 0.08, 0, x + 0.08, 0.08), rect(x - 0.08, W - 0.08, x + 0.08, W)] } });
    box("gate-leaf", [x - half, 0.04, leaf], [x + half, W - 0.04, leaf + tall], false, partId, { outline: { elevation: [rect(x - half, leaf, x + half, leaf + tall)],
      end: [rect(0.04, leaf, W - 0.04, leaf + tall), ...[1, 2].map((k) => open([0.04, leaf + tall * k / 3], [W - 0.04, leaf + tall * k / 3]))], plan: [rect(x - half, 0.04, x + half, W - 0.04)] } });
    cylinder("gate-spindle", x, mid, leaf + tall, high + 0.15, 0.02, { partId });
    box("gate-wheel", [x - 0.1, mid - 0.2, high - 0.12], [x + 0.1, mid + 0.2, high + 0.08], false, partId, { outline: { elevation: [rect(x - 0.06, high - 0.12, x + 0.06, high), rect(x - 0.1, high, x + 0.1, high + 0.05)],
      end: [rect(mid - 0.06, high - 0.12, mid + 0.06, high), rect(mid - 0.2, high, mid + 0.2, high + 0.05)], plan: [{ type: "circle", centre: [x, mid], radius: 0.1 }] } });
  }
}

/** Discs on a hollow header, with suction heads on one side and the drive at the closed end. */
function discs({ construction: c, components, ports, geometry: { widthM: W, wallTopRL: T } }, { box, line, add, drive }) {
  const { xs, z, radius, header } = c.discs, mid = W / 2, half = DISC.halfM, { x1 } = c.crossWall, motor = components.find(({ sourceSymbolId }) => sourceSymbolId === "operator-motor"), x = motor.mountM[0];
  const start = Math.max(0.12, x - 0.15), side = mid + radius + 0.1, ringOf = (r) => ({ type: "circle", centre: [mid, z], radius: r });
  drive(x, false);
  add({ id: "filtrate-header", type: "drum", axialAxis: 0, x: mid, z, y0: start, y1: x1 + 0.12, radius: header });
  add({ id: "drive-sprocket", type: "drum", axialAxis: 0, x: mid, z, y0: x - 0.03, y1: x + 0.03, radius: Math.min(header * 1.7, radius * 0.6) });
  const wheel = Math.min(header * 1.7, radius * 0.6);
  box("drive-chain", [x - 0.02, mid - wheel, z], [x + 0.02, mid + wheel, T], false, undefined, { outline: { elevation: [rect(x - 0.02, z, x + 0.02, T)],
    end: [open([mid - wheel, z], [mid - 0.12, T]), open([mid + wheel, z], [mid + 0.12, T])], plan: [] } });
  for (const u of xs) {
    const spokes = Array.from({ length: 6 }, (_, i) => (i * 60 + 30) * Math.PI / 180);
    // A disc is made of segments, so that a cloth can be changed without taking the others off.
    box("filter-disc", [u - half, mid - radius, z - radius], [u + half, mid + radius, z + radius], false, undefined, { outline: { elevation: [rect(u - half, z - radius, u + half, z + radius)],
      end: [ringOf(radius), ringOf(radius - 0.04), ...spokes.map((a) => open([mid + header * Math.cos(a), z + header * Math.sin(a)], [mid + (radius - 0.04) * Math.cos(a), z + (radius - 0.04) * Math.sin(a)]))], plan: [rect(u - half, mid - radius, u + half, mid + radius)] } });
    for (const k of [-1, 1]) {
      const a = u + k * (half + 0.01), b = a + k * 0.07;
      box("suction-head", [Math.min(a, b), mid + header + 0.03, z - 0.06], [Math.max(a, b), side, z + 0.06]);
    }
  }
  const end = xs.at(-1) + half + 0.1;
  add({ id: "backwash-manifold", type: "drum", axialAxis: 0, x: side + 0.06, z, y0: xs[0] - half - 0.12, y1: end, radius: 0.06 });
  const [px, , pz] = ports.find(({ id }) => id === "backwash-waste").anchorM;
  if (W > side + 0.13) box("backwash-manifold", [px - 0.06, side + 0.12, pz - 0.06], [px + 0.06, W, pz + 0.06]);
}
