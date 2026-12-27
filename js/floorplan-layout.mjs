// Layout help for the floor plan: labels that do not lie on each other, and furniture that snaps to walls and to other pieces
// while it is dragged. Pure: no DOM. Millimetres or screen units, the caller's choice.

/**
 * Greedy label placement. Higher priority goes first; each label tries its own spot, then just below and above, and is left
 * out when all three are taken. `force` labels are always placed.
 * @param {{ id: string, x: number, y: number, w: number, h: number, priority?: number, force?: boolean }[]} labels centre and size
 * @returns {Map<string, [number, number]>} the centre of every label that is shown
 */
export function placeLabels(labels) {
  const taken = [], out = new Map();
  const free = (b) => !taken.some((t) => b[0] < t[2] && t[0] < b[2] && b[1] < t[3] && t[1] < b[3]);
  for (const l of [...labels].sort((a, b) => Number(!!b.force) - Number(!!a.force) || (b.priority ?? 0) - (a.priority ?? 0))) {
    const at = [0, 1.05, -1.05].map((shift) => l.y + shift * l.h)
      .map((y) => ({ y, box: [l.x - l.w / 2, y - l.h / 2, l.x + l.w / 2, y + l.h / 2] }));
    const spot = at.find((s) => free(s.box)) ?? (l.force ? at[0] : null);
    if (!spot) continue;
    taken.push(spot.box);
    out.set(l.id, [l.x, spot.y]);
  }
  return out;
}

/** The smallest upright rectangle [x0, y0, x1, y1] around points. */
export const boundsOf = (points) => [Math.min(...points.map((p) => p[0])), Math.min(...points.map((p) => p[1])), Math.max(...points.map((p) => p[0])), Math.max(...points.map((p) => p[1]))];

/**
 * Where a dragged piece lands: an edge within `reach` of the edge of an obstacle beside it (a wall, another piece) sticks to it,
 * flush against it or in line with it. Each axis on its own; the nearest edge wins.
 * @param {number[]} box the dragged piece [x0, y0, x1, y1] @param {number[][]} obstacles same shape @param {number} [reach]
 * @returns {[number, number]} how far to move the piece
 */
export function snapShift(box, obstacles, reach = 80) {
  return /** @type {[number, number]} */ ([0, 1].map((axis) => {
    const other = 1 - axis;
    let best = 0, gap = reach;
    for (const o of obstacles) {
      if (o[other] > box[other + 2] + reach || o[other + 2] < box[other] - reach) continue;
      for (const edge of [o[axis], o[axis + 2]]) for (const mine of [box[axis], box[axis + 2]]) {
        const d = edge - mine;
        if (Math.abs(d) < gap) { gap = Math.abs(d); best = d; }
      }
    }
    return best;
  }));
}

/**
 * One name per spot: of pieces lying on each other (a counter with its plinth and sink) only the largest keeps its name, and
 * `force` always does. @param {{ id: string, poly: number[][], area: number, force?: boolean }[]} pieces
 * @param {(a: number[][], b: number[][]) => boolean} overlap @returns {Set<string>}
 */
export function oneNamePerSpot(pieces, overlap) {
  const kept = [];
  for (const p of [...pieces].sort((a, b) => Number(!!b.force) - Number(!!a.force) || b.area - a.area)) if (p.force || !kept.some((k) => overlap(k.poly, p.poly))) kept.push(p);
  return new Set(kept.map((p) => p.id));
}
