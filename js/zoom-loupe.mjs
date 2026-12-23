// Zoom and pixel loupe for canvas editors. Pure maths first (tested), then a small DOM loupe.
//  zoomAt(view, factor, px, py, size)   new view { z, x, y } zooming around the pointer (px, py in frame px); z 1..16; the picture never leaves the frame
//  panBy(view, dx, dy, size)            drag the picture; stays inside the frame
//  loupeRect(cx, cy, n, w, h)           the n x n source square around a point, kept inside the picture (n px per side)
// The loupe shows that square magnified (nearest neighbour, never smoothed) with a crosshair, a pixel grid, and the edges of the box being placed.
export const ZMIN = 1, ZMAX = 16;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const initialView = () => ({ z: 1, x: 0, y: 0 });
/** The view keeps the frame covered: x, y are the (negative) offsets of the scaled picture. */
export function fitView(v, size) { const z = clamp(v.z, ZMIN, ZMAX); return { z, x: clamp(v.x, size.w - size.w * z, 0), y: clamp(v.y, size.h - size.h * z, 0) }; }
export function zoomAt(v, factor, px, py, size) {
  const z = clamp(v.z * factor, ZMIN, ZMAX), k = z / v.z; // the point under the pointer stays under the pointer
  return fitView({ z, x: px - (px - v.x) * k, y: py - (py - v.y) * k }, size);
}
export const panBy = (v, dx, dy, size) => fitView({ ...v, x: v.x + dx, y: v.y + dy }, size);
/** Frame px of the view to picture px (what is under the pointer). */
export const toPicture = (v, px, py) => ({ x: (px - v.x) / v.z, y: (py - v.y) / v.z });
export function loupeRect(cx, cy, n, w, h) { const s = Math.min(n, w, h), x = clamp(Math.round(cx - s / 2), 0, Math.max(0, w - s)), y = clamp(Math.round(cy - s / 2), 0, Math.max(0, h - s)); return { x, y, s }; }
/** Backing-store pixels per picture unit for a canvas w x h shown at zoom z: dpr x z, never a side over maxSide (memory and browser limits). */
export const backingDensity = (dpr, z, w, h, maxSide = 4096) => (w > 0 && h > 0 ? Math.max(1, Math.min(dpr * z, maxSide / Math.max(w, h))) : dpr);
/** A resize handle's size in canvas units so that on screen it is 30 % of the box's short side, never under 6 or over 11 px. */
export const handleSize = (box, z) => Math.min(11, Math.max(6, Math.min(box.w, box.h) * z * 0.3)) / (z || 1);
/** Zoom label: "1x", "2.5x". */
export const zoomLabel = (v) => `${Math.round(v.z * 10) / 10}x`;

/** A magnifier inset. `host` is any positioned element; the loupe is a small canvas in its corner. `scale` = magnification (6 to 8). */
export function createLoupe(host, { scale = 8, n = 24, label = "Pixel loupe" } = {}) {
  const cv = document.createElement("canvas"); cv.className = "ui-loupe"; cv.width = cv.height = n * scale; cv.hidden = true; cv.setAttribute("role", "img"); cv.setAttribute("aria-label", label); host.append(cv);
  const c = /** @type {CanvasRenderingContext2D} */ (cv.getContext("2d"));
  return {
    /** src: the picture canvas; (cx, cy) the point in src px; edges: [{ axis: "x"|"y", at }] in src px (the box edges to show) */
    show(src, cx, cy, edges = []) {
      const r = loupeRect(cx, cy, n, src.width, src.height); cv.hidden = false; c.imageSmoothingEnabled = false; c.clearRect(0, 0, cv.width, cv.height);
      c.drawImage(src, r.x, r.y, r.s, r.s, 0, 0, cv.width, cv.height);
      c.strokeStyle = "rgba(255,255,255,.18)"; c.lineWidth = 1; for (let i = 1; i < r.s; i++) { const p = i * (cv.width / r.s) + .5; c.beginPath(); c.moveTo(p, 0); c.lineTo(p, cv.height); c.moveTo(0, p); c.lineTo(cv.width, p); c.stroke(); }
      c.strokeStyle = "#ff2d55"; c.lineWidth = 2; for (const e of edges) { const p = ((e.at - (e.axis === "x" ? r.x : r.y)) * cv.width) / r.s; if (p >= 0 && p <= cv.width) { c.beginPath(); if (e.axis === "x") { c.moveTo(p, 0); c.lineTo(p, cv.height); } else { c.moveTo(0, p); c.lineTo(cv.width, p); } c.stroke(); } }
      const m = ((cx - r.x) * cv.width) / r.s, q = ((cy - r.y) * cv.height) / r.s; c.strokeStyle = "#ffd84a"; c.lineWidth = 1; c.beginPath(); c.moveTo(m, q - 10); c.lineTo(m, q + 10); c.moveTo(m - 10, q); c.lineTo(m + 10, q); c.stroke();
    },
    hide() { cv.hidden = true; },
    destroy() { cv.remove(); },
  };
}
