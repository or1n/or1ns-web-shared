// The maths of the floor plan viewer: the solids of a plan (walls, lintels, sills, glass, doors, furniture), a small orthographic
// camera (yaw and pitch) and the painter's order of the solids. Pure: no DOM. Millimetres, z up.
// A solid is a vertical prism { poly: [[x, y], ...] (convex), z0, z1, kind, id, color? }. Furniture: floorplan-furniture.mjs.
import { solidsOfPiece } from "./floorplan-furniture.mjs";
export { boxCorners } from "./floorplan-furniture.mjs";

export const HEIGHTS = { wall: 2600, door: 2300, sill: 900, head: 2300 };
export const DOOR_STATES = ["open", "closed", "removed"];
const LEAF = 40;

const boxPoly = ([x0, y0, x1, y1]) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** A thin upright slab from a to b. */
function slab(a, b, thick) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
  const nx = (-dy / l) * (thick / 2), ny = (dx / l) * (thick / 2);
  return [[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]];
}
/** The line across the opening of a closed door, in the middle of the wall. */
export function closedLine(d) {
  if (!d.rect) return [d.hinge, d.closed];
  const [x0, y0, x1, y1] = d.rect;
  return Math.abs(d.closed[0] - d.hinge[0]) >= Math.abs(d.closed[1] - d.hinge[1]) ? [[x0, (y0 + y1) / 2], [x1, (y0 + y1) / 2]] : [[(x0 + x1) / 2, y0], [(x0 + x1) / 2, y1]];
}

/** @param {any} plan @param {Partial<typeof HEIGHTS>} [heights] @param {any[]} [furniture] */
export function solidsOf(plan, heights = {}, furniture = []) {
  const h = { ...HEIGHTS, ...heights };
  const top = h.wall, doorTop = Math.min(h.door, top), head = Math.min(h.head, top), sill = Math.min(h.sill, head);
  const out = [];
  const add = (poly, z0, z1, kind, id) => { if (z1 > z0) out.push({ poly, z0, z1, kind, id }); };
  plan.walls.forEach((w, i) => add(w, 0, top, "wall", `wall-${i}`));
  for (const d of plan.doors) {
    if (d.rect) add(boxPoly(d.rect), doorTop, top, "wall", `${d.id}-lintel`);
    if (d.state === "removed") continue;
    const [a, b] = d.state === "closed" ? closedLine(d) : [d.hinge, d.open];
    add(slab(a, b, LEAF), 0, doorTop, "door", d.id);
  }
  for (const w of plan.windows) {
    const low = w.kind === "door" ? 0 : sill;
    const [x0, y0, x1, y1] = w.rect;
    const flat = x1 - x0 >= y1 - y0;
    add(boxPoly(w.rect), 0, low, "wall", `${w.id}-sill`);
    add(boxPoly(w.rect), head, top, "wall", `${w.id}-head`);
    add(slab(flat ? [x0, (y0 + y1) / 2] : [(x0 + x1) / 2, y0], flat ? [x1, (y0 + y1) / 2] : [(x0 + x1) / 2, y1], LEAF), low, head, "glass", w.id);
  }
  for (const f of furniture) out.push(...solidsOfPiece(f).filter((s) => s.z1 > s.z0));
  return out;
}

/** (x, y, z) to [screenX, screenY (down), depth (larger is nearer)] for a camera; yaw turns the plan, pitch 0 looks straight down. */
export function projector({ yaw = 0, pitch = 0, centre = [0, 0] }) {
  const a = (yaw * Math.PI) / 180, b = (pitch * Math.PI) / 180;
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
  const project = (x, y, z = 0) => {
    const dx = x - centre[0], dy = y - centre[1];
    const X = dx * ca - dy * sa, Y = dx * sa + dy * ca;
    return [X, -(Y * cb + z * sb), -Y * sb + z * cb];
  };
  /** The direction on the floor that points to the viewer. */
  project.toViewer = [-sa * sb, -ca * sb];
  return project;
}

const signedArea = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
/** Outward normals of the edges of a convex polygon. */
function normals(poly) {
  const turn = signedArea(poly) >= 0 ? 1 : -1;
  return poly.map((a, i) => { const b = poly[(i + 1) % poly.length], x = (b[1] - a[1]) * turn, y = (a[0] - b[0]) * turn, l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
}
const span = (poly, n) => { let lo = Infinity, hi = -Infinity; for (const p of poly) { const d = p[0] * n[0] + p[1] * n[1]; if (d < lo) lo = d; if (d > hi) hi = d; } return [lo, hi]; };

/**
 * -1: a is drawn before b, 1: after, 0: their footprints overlap or the view does not tell, null: two sides disagree, so
 * neither can hide the other and no order is needed. Furniture may sit a few mm into a wall, hence the looser fit there.
 */
function separated(a, b, v) {
  const slack = a.s.kind === "wall" && b.s.kind === "wall" ? 1 : 25;
  let order = 0;
  for (const n of [...a.normals, ...b.normals]) {
    const facing = n[0] * v[0] + n[1] * v[1];
    if (Math.abs(facing) < 1e-6) continue;
    const [a0, a1] = span(a.poly, n), [b0, b1] = span(b.poly, n);
    const o = a1 <= b0 + slack ? (facing > 0 ? -1 : 1) : b1 <= a0 + slack ? (facing > 0 ? 1 : -1) : 0;
    if (o && order && o !== order) return null;
    order ||= o;
  }
  return order;
}

/** Back to front: a topological order over the pairs whose pictures overlap; a cycle is broken at the farthest solid. */
export function paintOrder(solids, project) {
  const items = solids.map((s) => {
    const pts = s.poly.flatMap((p) => [project(p[0], p[1], s.z0), project(p[0], p[1], s.z1)]);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    return { s, poly: s.poly, normals: normals(s.poly), depth: pts.reduce((t, p) => t + p[2], 0) / pts.length, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], after: [], waits: 0, done: false };
  });
  const v = project.toViewer;
  // Only pictures that overlap matter, so the solids are swept from left to right on the screen.
  const across = [...items].sort((a, b) => a.box[0] - b.box[0]);
  for (let i = 0; i < across.length; i++) {
    for (let j = i + 1; j < across.length && across[j].box[0] <= across[i].box[2]; j++) {
      const a = across[i], b = across[j];
      if (a.box[3] < b.box[1] || b.box[3] < a.box[1]) continue;
      let o = separated(a, b, v);
      if (o === null) continue;
      if (!o) o = a.s.z1 <= b.s.z0 + 1 ? -1 : b.s.z1 <= a.s.z0 + 1 ? 1 : a.depth <= b.depth ? -1 : 1;
      const [first, second] = o < 0 ? [a, b] : [b, a];
      first.after.push(second); second.waits++;
    }
  }
  const far = [...items].sort((a, b) => a.depth - b.depth), out = [], ready = [];
  far.forEach((x, i) => { x.rank = i; });
  // A min-heap on rank: the farthest solid that waits for nothing is drawn next.
  const push = (x) => { let i = ready.push(x) - 1; while (i > 0) { const p = (i - 1) >> 1; if (ready[p].rank <= x.rank) break; ready[i] = ready[p]; i = p; } ready[i] = x; };
  const pop = () => {
    const top = ready[0], last = ready.pop();
    if (ready.length) {
      let i = 0;
      for (let c = 1; c < ready.length; c = i * 2 + 1) { if (c + 1 < ready.length && ready[c + 1].rank < ready[c].rank) c++; if (ready[c].rank >= last.rank) break; ready[i] = ready[c]; i = c; }
      ready[i] = last;
    }
    return top;
  };
  for (const x of far) if (!x.waits) push(x);
  let stuck = 0;
  while (out.length < items.length) {
    let next = ready.length ? pop() : null;
    if (!next) { while (far[stuck].done) stuck++; next = far[stuck]; }
    if (next.done) continue;
    next.done = true; out.push(next.s);
    for (const n of next.after) if (!--n.waits && !n.done) push(n);
  }
  return out;
}

/**
 * The faces of a solid that the camera sees, sides first and the top last: { points: [[sx, sy]], tone: "top" | "light" | "dark" }.
 * A welded wall (floorplan-walls.mjs) has only its open side parts, and each face brings its outline as `edges` [[from, to]].
 */
export function facesOf(solid, project) {
  const v = project.toViewer, ns = normals(solid.poly), out = [];
  solid.poly.forEach((a, i) => {
    const n = ns[i], facing = n[0] * v[0] + n[1] * v[1];
    if (facing <= 1e-6) return;
    const b = solid.poly[(i + 1) % solid.poly.length];
    const at = (p, z) => project(p[0], p[1], z).slice(0, 2);
    // How square the face looks at the viewer picks its shade.
    const tone = facing / (Math.hypot(v[0], v[1]) || 1) > 0.7 ? "light" : "dark";
    for (const part of solid.sides ? solid.sides[i] : [{ z0: solid.z0, z1: solid.z1 }]) {
      const face = { points: [at(a, part.z0), at(b, part.z0), at(b, part.z1), at(a, part.z1)], tone };
      if (part.ends) face.edges = [[at(a, part.z0), at(b, part.z0)], [at(a, part.z1), at(b, part.z1)], ...part.ends.flatMap((ranges, k) => ranges.map(([z0, z1]) => [at(k ? b : a, z0), at(k ? b : a, z1)]))];
      out.push(face);
    }
  });
  const top = { points: solid.poly.map((p) => project(p[0], p[1], solid.z1).slice(0, 2)), tone: "top" };
  if (solid.sides) top.edges = solid.sides.flatMap((parts, i) => (parts.some((p) => p.z1 === solid.z1) ? [[top.points[i], top.points[(i + 1) % top.points.length]]] : []));
  out.push(top);
  return out;
}
