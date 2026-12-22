// The 3x3 anchor model for boxes on a screen (Maple Watch overlay, watched area). Pure: no DOM.
// A box is { x, y, w, h } (same unit as the bounds, e.g. fractions 0..1 or pixels). An anchor is one of nine names; the anchor point is the
// corner, edge middle or centre of the box that stays fixed when the box is resized. Changing the anchor never moves or resizes the box.
export const ANCHORS = ["top-left", "top-center", "top-right", "middle-left", "center", "middle-right", "bottom-left", "bottom-center", "bottom-right"];
/** Anchor name to its fraction across and down the box: [0|.5|1, 0|.5|1]. Unknown names become top-left. */
export function anchorFraction(anchor) {
  const i = Math.max(0, ANCHORS.indexOf(anchor));
  return [(i % 3) / 2, Math.floor(i / 3) / 2];
}
/** Old short names (tl, tr, bl, br) and the new ones both work. */
export function anchorName(a) {
  return { tl: "top-left", tr: "top-right", bl: "bottom-left", br: "bottom-right" }[a] || (ANCHORS.includes(a) ? a : "top-left");
}
const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
/** Keep v between lo and hi (lo wins when hi < lo). */
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** The point of the box the anchor refers to. */
export function anchorPoint(box, anchor) {
  const [fx, fy] = anchorFraction(anchor);
  return { x: box.x + box.w * fx, y: box.y + box.h * fy };
}
/** Resize so the anchor point stays where it is: a top-right box that gets narrower keeps its right edge; a wider one grows to the left.
 * The result is clamped to the bounds ({ w, h }) and to a minimum size, still keeping the anchor point (as far as the bounds allow). */
export function resizeFromAnchor(box, anchor, newW, newH, bounds, min = 0) {
  const [fx, fy] = anchorFraction(anchor), p = anchorPoint(box, anchor);
  // the room on each side of the anchor point limits the size: fx of the width lies left of it, (1 - fx) right of it
  const maxW = fx === 0 ? bounds.w - p.x : fx === 1 ? p.x : 2 * Math.min(p.x, bounds.w - p.x);
  const maxH = fy === 0 ? bounds.h - p.y : fy === 1 ? p.y : 2 * Math.min(p.y, bounds.h - p.y);
  const w = clamp(num(newW, box.w), Math.min(min, maxW), Math.max(maxW, 0)), h = clamp(num(newH, box.h), Math.min(min, maxH), Math.max(maxH, 0));
  return { x: p.x - w * fx, y: p.y - h * fy, w, h };
}
/** Move the whole box so its anchor point lands on (px, py), clamped inside the bounds. */
export function moveToPoint(box, anchor, px, py, bounds) {
  const [fx, fy] = anchorFraction(anchor);
  return { ...box, x: clamp(px - box.w * fx, 0, Math.max(0, bounds.w - box.w)), y: clamp(py - box.h * fy, 0, Math.max(0, bounds.h - box.h)) };
}
/** Choose another anchor: the box stays exactly where it is on screen, only the reference point changes. Returns the same box and the new anchor. */
export function moveAnchor(box, anchor) {
  return { box: { ...box }, anchor: anchorName(anchor), point: anchorPoint(box, anchorName(anchor)) };
}
/** Box to percent of the bounds (and back). */
export function toPercent(box, bounds) {
  return { x: (box.x / bounds.w) * 100, y: (box.y / bounds.h) * 100, w: (box.w / bounds.w) * 100, h: (box.h / bounds.h) * 100 };
}
export function fromPercent(p, bounds) {
  return { x: (p.x * bounds.w) / 100, y: (p.y * bounds.h) / 100, w: (p.w * bounds.w) / 100, h: (p.h * bounds.h) / 100 };
}
/** Keep a box inside the bounds (size first, then position). */
export function clampBox(box, bounds, min = 0) {
  const w = clamp(box.w, Math.min(min, bounds.w), bounds.w), h = clamp(box.h, Math.min(min, bounds.h), bounds.h);
  return { x: clamp(box.x, 0, bounds.w - w), y: clamp(box.y, 0, bounds.h - h), w, h };
}
/** A box's offset of its anchor point from the same anchor point of the bounds, in percent of the bounds: the offset model (anchor + dx/dy) of the overlay spec. */
export function offsetFromAnchor(box, anchor, bounds) {
  const [fx, fy] = anchorFraction(anchor), p = anchorPoint(box, anchor);
  return { dx: ((p.x - bounds.w * fx) / bounds.w) * 100, dy: ((p.y - bounds.h * fy) / bounds.h) * 100 };
}
/** The inverse: the box of the given size whose anchor point sits at the bounds' anchor point plus the offset (percent of the bounds). */
export function boxFromOffset(anchor, dx, dy, w, h, bounds) {
  const [fx, fy] = anchorFraction(anchor);
  return { x: bounds.w * fx + (dx * bounds.w) / 100 - w * fx, y: bounds.h * fy + (dy * bounds.h) / 100 - h * fy, w, h };
}
