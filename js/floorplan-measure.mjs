// Distances on a floor plan: the clear space around a piece to walls and neighbours, and a tape measure that snaps to
// corners and edges. Pure: no DOM. Millimetres.

/** "124 cm" */
export const cm = (mm) => `${Math.round(mm / 10)} cm`;

/**
 * The nearest thing straight out from each side of a box. Obstacles beside the side (their span overlaps it) count; ones that
 * already overlap the box do not.
 * @param {number[]} box [x0, y0, x1, y1] @param {number[][]} obstacles same shape @param {number} [max] longest line kept
 * @returns {{ side: "left" | "right" | "bottom" | "top", from: number[], to: number[], mm: number }[]}
 */
export function clearances(box, obstacles, max = 20000) {
  const sides = /** @type {const} */ ([["left", 0, -1], ["right", 0, 1], ["bottom", 1, -1], ["top", 1, 1]]);
  const out = [];
  for (const [side, axis, way] of sides) {
    const other = 1 - axis, edge = box[way < 0 ? axis : axis + 2];
    let best = null;
    for (const o of obstacles) {
      const lo = Math.max(o[other], box[other]), hi = Math.min(o[other + 2], box[other + 2]);
      if (hi - lo < 1) continue;
      const near = o[way < 0 ? axis + 2 : axis], mm = (near - edge) * way;
      if (mm < -1 || mm > max || (best && mm >= best.mm)) continue;
      best = { mm: Math.max(0, mm), near, at: (lo + hi) / 2 };
    }
    if (!best) continue;
    const point = (v) => (axis === 0 ? [v, best.at] : [best.at, v]);
    out.push({ side, from: point(edge), to: point(best.near), mm: best.mm });
  }
  return out;
}

/** The sides of closed polygons as segments. */
export const edgesOf = (polys) => polys.flatMap((poly) => poly.map((a, i) => [a, poly[(i + 1) % poly.length]]));

/**
 * Where a click lands: on a corner within `reach`, else on the nearest edge within `reach`, else where it was.
 * @param {number[]} p @param {number[][][]} segments @param {number} [reach]
 * @returns {{ point: number[], snapped: "corner" | "edge" | null }}
 */
export function snapPoint(p, segments, reach = 150) {
  const dist = (q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
  let corner = null, edge = null, c = reach, e = reach;
  for (const [a, b] of segments) {
    for (const q of [a, b]) if (dist(q) <= c) { c = dist(q); corner = q; }
    const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
    if (!l) continue;
    const k = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)), q = [a[0] + k * dx, a[1] + k * dy];
    if (dist(q) <= e) { e = dist(q); edge = q; }
  }
  const hit = corner ?? edge;
  return { point: (hit ?? p).map(Math.round), snapped: corner ? "corner" : edge ? "edge" : null };
}

/** The parts of a chain of points, each with its length, and the total. */
export function chain(points) {
  const parts = points.slice(1).map((to, i) => ({ from: points[i], to, mm: Math.hypot(to[0] - points[i][0], to[1] - points[i][1]) }));
  return { parts, total: parts.reduce((s, p) => s + p.mm, 0) };
}

