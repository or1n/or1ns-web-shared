// Snapping for boxes dragged on a canvas, pure: a box edge or centre snaps to the bounds' edges and centre and to the edges and centres of other boxes.
// Boxes are { x, y, w, h } in one unit. Returns the moved box and the guide lines to draw ({ axis: "x" | "y", pos }). Hold Alt in the binder to disable.
const lines = (b, axis) => (axis === "x" ? [b.x, b.x + b.w / 2, b.x + b.w] : [b.y, b.y + b.h / 2, b.y + b.h]);
/** Best shift (smallest distance within `threshold`) that puts one of the box lines on one of the target lines; null when nothing is near. */
function best(boxLines, targets, threshold) {
  let pick = null;
  for (const b of boxLines) for (const t of targets) { const d = t - b; if (Math.abs(d) <= threshold && (!pick || Math.abs(d) < Math.abs(pick.d))) pick = { d, pos: t }; }
  return pick;
}
/** @param {{x:number,y:number,w:number,h:number}} box @param {{x:number,y:number,w:number,h:number}[]} others @param {{w:number,h:number}} bounds @param {number} threshold same unit as the boxes */
export function snapBox(box, others, bounds, threshold = 0) {
  if (!(threshold > 0)) return { box: { ...box }, guides: [] };
  const out = { ...box }, guides = [];
  for (const axis of /** @type {const} */ (["x", "y"])) {
    const size = axis === "x" ? bounds.w : bounds.h, targets = [0, size / 2, size];
    for (const o of others) targets.push(...lines(o, axis));
    const hit = best(lines(box, axis), targets, threshold);
    if (hit) { out[axis] += hit.d; guides.push({ axis, pos: hit.pos }); }
  }
  return { box: out, guides };
}
