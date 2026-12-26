import { floorProfile } from "./structure-geometry.mjs";
import { constructionCut, floorPipes, isBuilt, isCut, isInnerWall, partRole, soffitAt, wallPorts, wallsAt } from "./structure-construction.mjs";
import { seenBeyond, uncovered } from "./structure-beyond.mjs";
import { lipTop } from "./structure-clarifier.mjs";
import { solveStructureDecanter } from "./structure-decanters.mjs";

const eps = 1e-8;
const same = (a, b) => Math.abs(a - b) <= eps;
const inRange = (a, lo, hi) => a >= lo - eps && a <= hi + eps;
const ordered = (a, b) => a < b ? [a, b] : [b, a];
const crossPoint = (a, b, axis, at) => a.map((value, i) => value + (b[i] - value) * (at - a[axis]) / (b[axis] - a[axis]));
const path = (points, closed = false) => ({ type: "path", points, closed });
const rect = (x0, y0, x1, y1) => path([[x0,y0],[x1,y0],[x1,y1],[x0,y1]], true);
const circle = (x, y, radius) => ({ type: "circle", centre: [x,y], radius });
const line = (x0, y0, x1, y1) => path([[x0,y0],[x1,y1]]);
const tag = (entry, shapes) => shapes.map(shape => ({ ...shape, id: entry.id,
  ...(entry.secondary && { secondary: true }), ...(entry.dash && { dash: entry.dash }),
  ...(entry.partId && { partId: entry.partId }), ...(entry.role && { role: entry.role }) }));

function intersectEdges(points, closed, orth, at, axis) {
  const output = [];
  const edgeCount = closed ? points.length : points.length - 1;
  for (let i = 0; i < edgeCount; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const aIn = same(a[orth], at), bIn = same(b[orth], at);
    if (aIn && bIn) output.push(line(a[axis], a[2], b[axis], b[2]));
    else if (inRange(at, ...ordered(a[orth], b[orth]))) {
      const result = aIn ? a : bIn ? b : crossPoint(a, b, orth, at);
      if (!output.some((entry) => entry.type === "point" &&
          same(entry.at[0], result[axis]) && same(entry.at[1], result[2]))) {
        output.push({ type: "point", at: [result[axis], result[2]] });
      }
    }
  }
  if (closed && output.every(({ type }) => type === "point") && output.length === 2) {
    return [path(output.map(({ at: point }) => point))];
  }
  return output;
}

/** Where a part is along an axis. A stepped cut needs it to know which of its planes the part meets. */
function middle({ min, max, points, at, ...entry }, axis) {
  if (min) return (min[axis] + max[axis]) / 2;
  if (points) return (Math.min(...points.map((p) => p[axis])) + Math.max(...points.map((p) => p[axis]))) / 2;
  return at?.[axis] ?? (axis === 0 ? entry.x : entry.y ?? (entry.y0 + entry.y1) / 2);
}

function projectPrimitive(entry, view, axis, at, parameters) {
  const { type, min, max, x, y, z, z0, z1, y0, y1, radius, points, hollow, id, axialAxis = 1 } = entry;
  const orth = 1 - axis;
  if (at !== null && entry.reach && inRange(at,...entry.reach)) at = points[0][orth];
  let result;
  if (type === "dot") result = [circle(entry.at[view === "plan" ? 0 : axis],entry.at[view === "plan" ? 1 : 2],radius)];
  else if (view === "plan") {
    if (type === "box") result = [rect(min[0], min[1], max[0], max[1])];
    else if (type === "cylinder") result = [circle(x, y, radius)];
    else if (type === "drum") result = [axialAxis === 1 ? rect(x-radius,y0,x+radius,y1) :
      rect(y0,x-radius,y1,x+radius)];
    else result = [path(points.map(([u,v]) => [u,v]), type === "panel")];
  } else if (type === "box") {
    // One that falls along the tank is cut at its own level there.
    const down = entry.fall && axis === 1 && at !== null ? [entry.fall * (at-min[0]),entry.fall * (max[0]-at)] : [0,0];
    result = at === null || inRange(at,min[orth],max[orth]) ? [rect(min[axis],min[2]+down[0],max[axis],max[2]-down[1])] : [];
  } else if (type === "cylinder") {
    const centre = [x,y];
    const offset = at === null ? 0 : at - centre[orth];
    const half = Math.sqrt(Math.max(0, radius**2 - offset**2));
    const [left,right] = [centre[axis]-half, centre[axis]+half];
    result = Math.abs(offset) > radius + eps ? [] : hollow
      ? [line(left,z0,left,z1), ...(half > eps ? [line(right,z0,right,z1)] : [])]
      : [half > eps ? rect(left,z0,right,z1) : line(left,z0,left,z1)];
  } else if (type === "drum") {
    if (axis !== axialAxis) result = at === null || inRange(at,y0,y1) ? [circle(x,z,radius)] : [];
    else {
      const half = at === null ? radius : Math.sqrt(Math.max(0, radius**2 - (at-x)**2));
      result = at !== null && Math.abs(at-x) > radius + eps ? [] :
        [half > eps ? rect(y0,z-half,y1,z+half) : line(y0,z,y1,z)];
    }
  } else {
    result = at === null ? [path(points.map((point) => [point[axis],point[2]]), type === "panel")]
      : intersectEdges(points, type === "panel", orth, at, axis);
  }
  // A part with outlines of its own is drawn with them wherever its envelope is met.
  if (entry.outline && result.length) {
    return tag(entry, entry.outline[view === "plan" ? "plan" : axis === 0 ? "elevation" : "end"].map((shape) => ({ ...shape })));
  }
  const outline = result[0];
  if (outline?.closed && id === "carrier-volume") {
    const [[a,b],[c],[,d]] = outline.points;
    const rows = parameters.carrierRows;
    const cols = parameters.carrierColumns;
    const r = Math.min((c-a)/cols, (d-b)/rows) * 0.14;
    // Carriers are a review texture in the model volume, not installed quantities.
    result = Array.from({ length: rows * cols }, (_, i) => ({
      ...circle(a + (0.5 + i % cols) * (c-a)/cols, b + (0.5 + Math.floor(i/cols)) * (d-b)/rows, r),
      secondary: i > 0,
    }));
  }
  if (outline?.closed && id === "carrier-retention-screen") {
    const [[a,b],[c],[,d]] = outline.points;
    const vertical = view !== "plan" && axis === 0 || view === "plan" && d-b > c-a;
    result.push(...Array.from({ length: 7 }, (_, i) => {
      const t = (i+1)/8;
      return { ...(vertical ? line(a,b+(d-b)*t,c,b+(d-b)*t) : line(a+(c-a)*t,b,a+(c-a)*t,d)), secondary: true };
    }));
  }
  if (view !== "plan" && outline?.closed && ["sand-bed", "carbon-bed"].includes(id)) {
    const [[a,b],[c],[,d]] = outline.points;
    for (let j = 1; j < 5; j++) {
      const y = b + (d-b)*j/5;
      if (id === "sand-bed") result.push({ ...line(a,y,c,y), secondary: j > 1 });
      else for (let i = 1; i < 10; i++) result.push({
        ...circle(a+(c-a)*i/10,y,Math.min((c-a)/45,(d-b)/25)), secondary: i + j > 3,
      });
    }
  }
  return tag(entry, result);
}

function portProjection(model, project, view, axis, planeAt, face, span) {
  const { geometry: { lengthM, widthM } } = model;
  const normal = { west: [-1,0,0], east: [1,0,0], south: [0,-1,0], north: [0,1,0], floor: [0,0,-1] };
  return model.ports.filter(({ surface, anchorM }) => {
    if (view === "plan" || view === "schematic") return true;
    if (view === "section") return same(anchorM[1-axis], planeAt(anchorM[axis])) &&
      (!span || inRange(anchorM[axis],...span));
    if (surface === face) return true;
    // At the exterior silhouette a side nozzle can be seen in profile.
    return surface !== "floor" && normal[surface][axis] !== 0 &&
      (anchorM[axis] === 0 || same(anchorM[axis], [lengthM,widthM][axis]));
  }).map(port => ({ ...port, point: project(port.anchorM), normal: view === "plan"
    ? normal[port.surface].slice(0,2) : [normal[port.surface][axis], normal[port.surface][2]] }));
}

// Separate an authored shared anchor from distinct anchors that this orthogonal view collapses.
function viewPortOverlaps(ports) {
  return ports.flatMap((port, i) => ports.slice(0,i)
    .filter(({ point }) => point.every((v,k) => same(v,port.point[k])))
    .map((other) => ({
      code: other.anchorM.every((v,k) => same(v,port.anchorM[k]))
        ? "COINCIDENT_ILLUSTRATIVE_PORT_ANCHORS" : "PROJECTED_PORT_OVERLAP",
      ports: [other.id,port.id],
    })));
}

function pressureShell(model, civil, axis, at) {
  const { geometry: { floorRL: F, wallTopRL: T, lengthM: L } } = model;
  const r = L / 2;
  const { capM: cap, centre } = civil;
  const cross = at === null ? 0 : at - centre[1-axis];
  const ratio = Math.sqrt(Math.max(0, 1 - (cross/r)**2));
  const half = r * ratio;
  const cx = centre[axis];
  return { type: "capsule", x: cx, half, endRise: cap * ratio, bottomSeam: F + cap, topSeam: T - cap, id: "pressure-shell" };
}

function levelSegments(u0, u1, levelRL, profile, occupied, floorAtU) {
  const knots = [u0, u1, ...profile.map(([x]) => x), ...occupied.flat()];
  for (let i = 1; i < profile.length; i++) {
    let [a, za] = profile[i-1];
    let [b, zb] = profile[i];
    if ((za-levelRL)*(zb-levelRL) < 0) {
      // Bisection also works at offset cuts in the analytic conical floor.
      for (let iteration = 0; iteration < 45; iteration++) {
        const m = (a+b)/2, zm = floorAtU(m);
        if ((za-levelRL)*(zm-levelRL) > 0) [a, za] = [m, zm];
        else [b, zb] = [m, zm];
      }
      knots.push((a+b)/2);
    }
  }
  const sorted = [...new Set(knots.filter((u) => inRange(u,u0,u1)))].sort((a,b) => a-b);
  const wet = [];
  for (let i = 1; i < sorted.length; i++) {
    const a = sorted[i-1], b = sorted[i], mid = (a+b)/2;
    if (b-a <= eps || floorAtU(mid) > levelRL + eps || occupied.some(([l,r]) => inRange(mid,l,r))) continue;
    if (wet.length && same(wet.at(-1)[1],a)) wet.at(-1)[1] = b;
    else wet.push([a,b]);
  }
  return wet;
}

/**
 * What is past a cut, looking north from one along the tank and towards the outlet from one across it. Seen towards the
 * outlet, north is on the left, so such a section is drawn with its horizontal axis reversed.
 */
function partsBeyond(model, { axis, planeAt, equipment, built, met, floor }) {
  const { civil, construction: { launder, launders, levels, bores, wallM, slabM, pipe, benched }, water, geometry: { lengthM: L, widthM: W, wallTopRL: T, floorRL: F, shape } } = model;
  const orth = 1 - axis, far = [L, W][orth], extent = [L, W][axis], WL = launder?.lipRL ?? water.wlRL ?? water.currentRL, parts = [], ports = wallPorts(model);
  const round = shape === "circular", R = L / 2, off = planeAt(0) - R, walls = wallsAt(model, axis, planeAt(0)), { lo, hi, outLo, outHi } = walls;
  const start = ({ min, reach, points, y0, radius, type, axialAxis = 1, ...entry }) => min ? min[orth] : reach ? reach[0] : points ? Math.min(...points.map((p) => p[orth]))
    : type === "drum" ? (orth === axialAxis ? y0 : entry.x - radius) : [entry.x, entry.y][orth] - radius;
  const put = (id, depth, shapes, hides) => parts.push({ depth, hides, shapes: shapes.map((shape) => ({ ...shape, id })) });
  // Flights on a floor that falls stand one above the other from the end. Only the first of each run is drawn, or they read as a ladder.
  const hidden = ({ run, min }) => run && axis === 1 && civil.primitives.some((other) => other.run === run && other.min[0] < min[0] && other.min[0] > planeAt(0) + eps);
  for (const entry of civil.primitives) {
    if (hidden(entry) || entry.planOnly || entry.type === "dot" || entry.only !== undefined && entry.only !== axis || !equipment && !isInnerWall(entry) && entry.id !== "outlet-launder") continue;
    const depth = start(entry) - planeAt(middle(entry, axis));
    if (entry.hollow) {
      // The far half of a feed well that is cut, or all of one that stands past the cut.
      if (off >= entry.radius) continue;
      const half = off < 0 ? entry.radius : Math.sqrt(entry.radius ** 2 - off ** 2), whole = rect(R - half, entry.z0, R + half, entry.z1);
      if (off < 0) put(entry.id, depth > eps ? depth : entry.radius - off, [whole]);
      else put(entry.id, entry.radius - off, [entry.z0, entry.z1].map((z) => line(R - half, z, R + half, z)), [whole.points]);
    } else if (depth > eps) parts.push({ depth, shapes: projectPrimitive(entry, "section", axis, null, model.parameters) });
  }
  if (launder && !round && axis === 1 && planeAt(0) < L - launder.widthM) put("launder", L - launder.widthM - planeAt(0), [launders ? path([[0, WL - launder.depthM], [W, WL - launder.depthM], ...lipTop(model.construction, WL, [0, W]).reverse()], true) : rect(0, WL - launder.depthM, W, WL)]);
  if (launders && axis === 0) for (const { id: partId, min, max } of launders.parts) {
    // Inside a launder that is cut, its far wall shows.
    const face = max[1] - launders.thicknessM - planeAt(0);
    if (planeAt(0) > min[1] + launders.thicknessM && face > eps) parts.push({ depth: face, shapes: [{ ...rect(launders.upstreamX + launders.thicknessM, launders.invertRL, L - launder.widthM + launder.thicknessM, WL), id: "outlet-launder", partId }] });
  }
  if (launder && round) {
    const lip = R - launder.widthM, back = lip + launder.thicknessM, inside = (r) => Math.min(hi - R, off > 0 ? Math.sqrt(Math.max(0, r * r - off * off)) : r);
    const band = (half) => [rect(R - half, WL - launder.depthM, R + half, WL)];
    if (off < lip) put("launder", lip - off, band(inside(lip)));
    // From in the channel, the near side of the lip stands in front of everything else.
    if (off < -back) put("launder", 2 * eps, band(hi - R));
  }
  for (const { id, surface, anchorM } of ports) if (surface === ["east", "north"][orth]) put("wall-opening", far, [circle(anchorM[axis], anchorM[2], bores[id])]);
  // The floor past the cut shows where it stands higher than at the cut, as the far side of a hopper does.
  const at = (u, v) => axis === 0 ? civil.floorAt(u, v) : civil.floorAt(v, u);
  const highest = (u) => Math.max(...Array.from({ length: 41 }, (_, i) => at(u, planeAt(u) + (far - planeAt(u)) * i / 40)));
  const us = [...new Set([lo, ...floor.map(([u]) => u), hi])].sort((a, b) => a - b), ridge = us.map((u) => [u, shape === "circular" ? Math.max(...floor.map(([, z]) => z)) : highest(u)]);
  if (ridge.some(([u, z]) => z > at(u, planeAt(u)) + 1e-6)) put("floor-beyond", far - 1e-3, [path(ridge)], [[...ridge, [hi, F], [lo, F]]]);
  // A floor that falls to a hopper goes on rising past its lip, which then shows as an edge of its own.
  if (levels?.floorSlope && axis === 1 && planeAt(0) < civil.pit.rim[2]) put("floor-beyond", civil.pit.rim[2] - planeAt(0), [line(civil.pit.rim[1], levels.hopperLipRL, civil.pit.rim[3], levels.hopperLipRL)]);
  // Outside, a deeper hopper or the wider middle of a round tank shows past the cut, and so do the pipes there.
  const beside = Array.from({ length: 41 }, (_, i) => planeAt(0) + (far - planeAt(0)) * i / 40).concat(civil.pit ? (civil.pit.bounds[orth] + civil.pit.bounds[orth + 2]) / 2 : []).filter((v) => v >= planeAt(0) && v < far);
  const places = Array.from({ length: 81 }, (_, i) => extent * i / 80), depthOf = (v) => places.reduce((sum, u) => sum + at(u, v), 0), deepest = round ? R : beside.reduce((best, v) => depthOf(v) < depthOf(best) - 1e-6 ? v : best, planeAt(0));
  if (round ? off < -eps : !benched && deepest > planeAt(0) + eps) {
    const wide = wallsAt(model, axis, deepest), profile = floorProfile(civil, { axis, perpendicular: deepest }, [wide.lo, wide.hi]);
    const under = soffitAt(model, { axis, at: deepest, floor: profile, walls: wide }), cut = built.soffit;
    // The concrete there hides what is inside it.
    const side = (a, b) => [[a, F - 2 * slabM], [b, F - 2 * slabM], [b, T], [a, T]];
    put("outside", 2 * eps, [], [[...cut, ...under.toReversed()], ...round ? [side(wide.outLo, lo), side(hi, wide.outHi)] : []]);
    put("outside", eps, [path(round ? [[outLo, T], [wide.outLo, T], ...under, [wide.outHi, T], [outHi, T]] : [cut[0], ...under, cut.at(-1)])]);
  }
  for (const { id, surface, anchorM } of ports) {
    const side = [["west", "east"], ["south", "north"]][axis].indexOf(surface), b = bores[id], depth = anchorM[orth] - b - planeAt(anchorM[axis]);
    if (side < 0 || depth < -1e-6) continue;
    const [u0, u1] = side ? [extent + wallM, extent + wallM + pipe.projectionM] : [-wallM - pipe.projectionM, -wallM];
    put("wall-pipe", depth, [rect(u0, anchorM[2] - b, u1, anchorM[2] + b)]);
  }
  for (const { at: spot, b } of floorPipes(model)) {
    const depth = spot[orth] - b - planeAt(spot[axis]);
    if (depth > -1e-6) put("wall-pipe", depth, [rect(spot[axis] - b, F - slabM - pipe.belowM, spot[axis] + b, F - slabM)]);
  }
  // Only closed outlines hide what is behind them. The cut concrete does too.
  const front = [...met, ...built.primitives].filter((part) => part.type === "circle" || part.closed);
  return seenBeyond([...front, ...built.materials.flatMap(({ rings }) => rings).map((ring) => path(ring, true))], parts);
}

export function projectStructure(model, { view = model.viewPolicy.preferred, cut = "A-A", face = model.elevationFace, equipment = true, beyond = false } = {}) {
  if (!model.viewPolicy.available.includes(view)) throw new RangeError(`Unknown structure view ${view}`);
  if (!["south","north","east","west"].includes(face)) throw new RangeError(`Unknown exterior face ${face}`);
  const selected = model.cuts.find(({ id }) => id === cut);
  if (!selected) throw new RangeError(`Unknown structure cut ${cut}`);
  if (!equipment && (!model.construction || !["plan","section"].includes(view))) {
    throw new RangeError("A structure is drawn without its equipment in plan or section, with a construction");
  }
  if (beyond && (!model.construction || view !== "section")) throw new RangeError("What is beyond a cut is drawn for a section with a construction");
  const { geometry: { shape, lengthM: L, widthM: W, floorRL: F, wallTopRL: T }, water } = model;
  const { civil } = model;
  const plan = view === "plan", section = view === "section", exterior = view === "elevation";
  const axis = section ? selected.axis : exterior && ["west","east"].includes(face) ? 1 : 0;
  const at = section ? selected.perpendicular : null;
  const { step } = section ? selected : {};
  const planeAt = (u) => step && u > step.at ? step.perpendicular : at;
  const reverse = exterior && ["north","west"].includes(face);
  const project = (point) => plan ? point.slice(0,2) : [point[axis],point[2]];
  const extent = [L,W][axis];
  const circularSpan = (centre, r, cross) => {
    const half = Math.sqrt(Math.max(0,r**2-cross**2));
    return [centre-half,centre+half];
  };
  const span = section && civil.round ? circularSpan(civil.centre[axis], L/2, at-civil.centre[1-axis]) : [0,extent];
  const [left,right] = span;
  const floor = floorProfile(civil,section ? selected : { axis, perpendicular: civil.centre[1-axis] },span);
  const primitives = [];
  const emit = (id, drawing) => primitives.push({ ...drawing,id });
  if (plan) {
    if (civil.round) emit("footprint",circle(...civil.centre,L/2));
    else if (shape !== "machine" && shape !== "skid") emit("footprint",rect(0,0,L,W));
    if (civil.coneRise) emit("hopper-bottom",circle(...civil.centre,civil.coneFlatR));
    if (civil.pit) for (const key of ["rim","bounds"]) emit(key === "rim" ? "sump-rim" : "hopper-bottom",rect(...civil.pit[key]));
  } else if (shape === "pressure") primitives.push(pressureShell(model,civil,axis,at));
  else if (shape !== "skid" && shape !== "machine") {
    if (exterior) {
      const wallToe = F + (civil.coneRise || (civil.pit?.rise ?? 0));
      emit("exterior-wall",rect(left,wallToe,right,T));
    } else emit("section-shell",path([[left,T],...floor,[right,T]]));
  }
  for (const entry of civil.primitives) {
    if (exterior && !entry.exterior || !plan && entry.planOnly || plan && entry.sectionOnly || exterior && face !== "south" &&
        entry.id === "belt-run" || section && (entry.only !== undefined && entry.only !== axis || at >= entry.until)) continue;
    primitives.push(...projectPrimitive(entry,view,axis,planeAt(middle(entry,axis)),model.parameters));
  }
  // A construction draws its own cut faces, and says in which Plotter role each edge is.
  const built = model.construction && (plan || section) ? constructionCut(model,{ plan,axis,at,planeAt,floor }) : null;
  const levels = [];
  if (!plan && !exterior && water.mode !== "none") {
    const levelTable = water.mode === "variable"
      ? [["TWL",water.twlRL],["CURRENT",water.currentRL],["BWL",water.bwlRL]] : [["WL",water.wlRL]];
    const floorAt = (u) => axis === 0 ? civil.floorAt(u,at ?? W/2) : civil.floorAt(at ?? L/2,u);
    for (const [name, rl] of levelTable) {
      const occupied = (equipment ? civil.primitives : civil.primitives.filter(isInnerWall)).filter(({ id,type,min,max }) => type === "box" &&
        ["contact-baffle","inlet-baffle"].includes(id) && inRange(rl,min[2],max[2]) &&
        (at === null || inRange(at,min[1-axis],max[1-axis]))).map(({ min,max }) => [min[axis],max[axis]]).concat(built?.dry ?? [])
        .concat(equipment ? civil.primitives.filter(({ id,x,radius }) => id === "scum-pipe" && (axis === 0 || inRange(at,x-radius,x+radius))).map(({ x,y0,y1,radius }) => axis === 0 ? [x-radius,x+radius] : [y0,y1]) : []);
      const segments = levelSegments(left,right,rl,floor,occupied,floorAt);
      if (built?.levelFrom !== undefined && segments.length) segments[0][0] = built.levelFrom;
      levels.push({ name, rl, segments });
    }
    levels.push(...built?.levels ?? []);
  }
  let decanter = null;
  if (model.decanter && !exterior && equipment) {
    decanter = solveStructureDecanter(model);
    // A construction has the floating one among its parts.
    if (decanter.valid && !(model.construction && !decanter.pivotM)) {
      const { intakeM, pivotM, levelRL } = decanter;
      const [x,y,rl] = intakeM;
      // Open review envelope centred on the float or intake, bounded by the shell.
      const fixed = model.construction;
      const dx = Math.min(fixed ? 0.6 : L * 0.045, x, L-x);
      const dy = fixed ? Math.min(1.5,W/2-0.3) : Math.min(W * 0.1, y, W-y);
      const top = Math.min(T,(pivotM ? rl : levelRL) + (fixed ? 0.12 : model.geometry.depthM * 0.035));
      const lower = Math.max(F,rl-(fixed ? 0.1 : model.geometry.depthM * 0.02));
      const float = { id: pivotM ? "swing-intake" : "float", type: "box", partId: "decanter",
        min: [x-dx,y-dy,lower], max: [x+dx,y+dy,top] };
      if (dx > 0 && dy > 0 && top > lower) primitives.push(...projectPrimitive(float,view,axis,at,model.parameters));
      const linePart = { id: pivotM ? "fixed-length-arm" : "float-intake-offset", type: "line", partId: "decanter",
        points: [pivotM ?? [x,y,levelRL],intakeM] };
      primitives.push(...projectPrimitive(linePart,view,axis,at,model.parameters));
      for (const [name, anchor] of [["decanter-intake",intakeM],["decanter-pivot",pivotM]]) {
        if (anchor && (!section || same(at,anchor[1-axis]))) emit(name,{ type: "point", at: project(anchor) });
      }
    }
  }
  let met = built && primitives.filter((part) => part.type !== "point" && !isCut(part) && (equipment || isBuilt(part)));
  // From above, launders cover the scraper under them.
  const covers = plan && model.construction?.launders?.parts.map(({ min,max }) => rect(min[0],min[1],max[0],max[1]).points);
  if (covers) met = met.flatMap((part) => /^(scraper|chain|sprocket)/.test(part.id) ? uncovered(part,covers).map((piece) => ({ ...part,...piece })) : [part]);
  const past = beyond ? partsBeyond(model,{ axis,planeAt,equipment,built,met,floor }) : [];
  const parts = built ? [...built.primitives,...[...met,...past].map((part) => ({ ...part,role:partRole(part) }))].map((part) => ({ ...part,secondary:part.role !== "section" && part.role !== "primary" })) : primitives;
  const ports = portProjection(model,project,view,axis,planeAt,face,span);
  // Pumps by number, from the south. A section names the ones it goes through, so a reader knows how many it does not show.
  // What stands past the cut is named too where it is drawn, unless a nearer pump hides it.
  const away = ({ mountM }) => mountM[1-axis] - planeAt(mountM[axis]), touched = (pump) => Math.abs(away(pump)) <= model.construction.pump.radiusM;
  const pumps = built && equipment && model.construction.pumps ? model.components.filter(({ sourceSymbolId }) => sourceSymbolId === "pump-submersible")
    .map(({ mountM },i,all) => ({ number: i+1, count: all.length, mountM }))
    .filter((pump,i,all) => plan || touched(pump) || beyond && away(pump) > 0 &&
      !all.some((other) => other !== pump && same(other.mountM[axis],pump.mountM[axis]) && (touched(other) || away(other) > 0) && away(other) < away(pump)))
    .map((pump) => ({ ...pump, ...(!plan && !touched(pump) && { beyond: true }) }))
    .map(({ mountM,...pump }) => ({ ...pump, at: project(mountM) })) : null;
  return { assetId: model.assetId, kind: model.kind, view, axis, reverse: reverse || beyond && axis === 1, span,
    extent, verticalExtent: plan ? [0,W] : [F,T], primitives: parts, ...(built && { materials: built.materials, wet: built.wet, ...(built.wetPast && { wetPast: built.wetPast }) }), ...(pumps && { pumps }), levels, ports, decanter,
    portDiagnostics: model.portDiagnostics, viewPortDiagnostics: viewPortOverlaps(ports), cuts: plan ? model.cuts : [], cut: section ? selected : null, face: exterior ? face : null,
    floor: section ? floor : null };
}
