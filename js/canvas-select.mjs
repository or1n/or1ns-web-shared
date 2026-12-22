// Pointer and keyboard state machine for items on a canvas (Maple Watch watch areas, overlay elements), pure: no DOM, no timers.
// Fixes "click, drag, click again deselects": a pointerdown on an item selects it at once; a drag (after `threshold` units) moves or resizes and never
// changes the selection; the click event after a drag is swallowed (`swallowClick`); the selection stays until Escape, a click on empty canvas, or another item.
// Feed events to `step(state, event, ctx)`; it returns { state, effects } and never mutates its input. Effects:
//   { type: "select", ids }                      the selection changed
//   { type: "set", boxes: {id: box}, guides }    live boxes during a drag or nudge (apply and redraw)
//   { type: "commit", label, before, after, merge? }  one undo step (drag released, nudge); boxes are { id: box }
//   { type: "cancel", boxes }                    Escape during a drag: restore these boxes
//   { type: "undo" } | { type: "redo" } | { type: "delete", ids }
// ctx: { box(id) -> box|null, bounds {w,h}, anchor?(id) -> anchor name, threshold?, snap?: number (units), min?: number, step?: number, ids?: string[] (for Tab) }
// Events: { type: "down", x, y, hit: {id, handle?}|null, shift?, alt? } { type: "move", x, y, alt? } { type: "up" } { type: "click" }
//         { type: "key", key, shift?, alt?, ctrl? } { type: "blur" }
import { clampBox, resizeFromAnchor } from "./anchor-box.mjs";
import { snapBox } from "./canvas-snap.mjs";

export const initialState = () => ({ selected: /** @type {string[]} */ ([]), drag: /** @type {any} */ (null), swallowClick: false });
const sameSel = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const select = (s, ids, fx) => { if (sameSel(s.selected, ids)) return s; fx.push({ type: "select", ids }); return { ...s, selected: ids }; };
const HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
export { HANDLES };

/**
 * Resize by dragging `handle` by (dx, dy): the dragged edge follows the pointer exactly and the opposite edge stays where it is
 * (`sym` = from the centre: the opposite edge mirrors). The box's anchor does not matter here: it is only a reference point for the stored offsets.
 */
export function resizeByHandle(box, handle, dx, dy, _anchor, bounds, min = 0, sym = false) {
  let l = box.x, r = box.x + box.w, t = box.y, b = box.y + box.h;
  if (handle.includes("e")) { r += dx; if (sym) l -= dx; }
  if (handle.includes("w")) { l += dx; if (sym) r -= dx; }
  if (handle.includes("s")) { b += dy; if (sym) t -= dy; }
  if (handle.includes("n")) { t += dy; if (sym) b -= dy; }
  const fit = (lo, hi, from, to, max, moveHi) => {
    lo = Math.max(0, lo); hi = Math.min(max, hi);
    if (hi - lo < min) { if (moveHi) hi = Math.min(max, lo + min); else lo = Math.max(0, hi - min); if (hi - lo < min) { lo = from; hi = to; } }
    return [lo, hi];
  };
  const horiz = handle.includes("e") || handle.includes("w"), vert = handle.includes("s") || handle.includes("n");
  if (horiz) [l, r] = fit(l, r, box.x, box.x + box.w, bounds.w, handle.includes("w"));
  if (vert) [t, b] = fit(t, b, box.y, box.y + box.h, bounds.h, handle.includes("n"));
  return { x: l, y: t, w: r - l, h: b - t };
}
/** Resize with the modifiers: Alt = from the centre, Shift on a corner = keep the shape (the opposite corner stays). */
export function resizeWithModifiers(box, handle, dx, dy, anchor, bounds, min, mod = {}) {
  let r = resizeByHandle(box, handle, dx, dy, anchor, bounds, min, !!mod.alt);
  if (mod.shift && handle.length === 2 && box.w > 0 && box.h > 0) {
    const k = Math.max(r.w / box.w, r.h / box.h), w = box.w * k, h = box.h * k;
    const cx = mod.alt ? box.x + box.w / 2 : handle.includes("e") ? box.x : box.x + box.w, cy = mod.alt ? box.y + box.h / 2 : handle.includes("s") ? box.y : box.y + box.h;
    const fxr = mod.alt ? 0.5 : handle.includes("e") ? 0 : 1, fyr = mod.alt ? 0.5 : handle.includes("s") ? 0 : 1;
    const x = Math.min(Math.max(0, cx - w * fxr), Math.max(0, bounds.w - w)), y = Math.min(Math.max(0, cy - h * fyr), Math.max(0, bounds.h - h));
    r = { x, y, w: Math.max(min || 0, w), h: Math.max(min || 0, h) };
  }
  return r;
}
const boxesOf = (ids, ctx) => Object.fromEntries(ids.map((id) => [id, ctx.box(id)]).filter(([, b]) => b));

/** @param {ReturnType<typeof initialState>} s @param {any} ev @param {any} ctx */
export function step(s, ev, ctx) {
  const fx = [], thr = ctx.threshold ?? 3;
  if (ev.type === "down") {
    let sel = s.selected;
    if (ev.hit) {
      const id = ev.hit.id, has = sel.includes(id);
      if (ev.shift && !ev.hit.handle) sel = has ? sel.filter((x) => x !== id) : [...sel, id]; else if (!has || ev.hit.handle) sel = [id];
    }
    let st = { ...s, swallowClick: false };
    if (ev.hit && !sel.length) return { state: select(st, sel, fx), effects: fx };
    st = select(st, sel, fx);
    const ids = ev.hit && st.selected.includes(ev.hit.id) ? st.selected : [];
    st.drag = { mode: ev.hit ? (ev.hit.handle ? "resize" : "move") : "empty", handle: ev.hit?.handle || null, id: ev.hit?.id || null, x0: ev.x, y0: ev.y, active: false, origin: boxesOf(ids, ctx) };
    return { state: st, effects: fx };
  }
  if (ev.type === "move" && s.drag) {
    const d = s.drag; let dx = ev.x - d.x0, dy = ev.y - d.y0;
    if (ev.shift && d.mode === "move") { if (Math.abs(dx) >= Math.abs(dy)) dy = 0; else dx = 0; }   // Shift: lock to one axis
    if (!d.active && Math.hypot(dx, dy) < thr) return { state: s, effects: fx };
    if (d.mode === "empty") { const rect = { x: Math.min(d.x0, ev.x), y: Math.min(d.y0, ev.y), w: Math.abs(ev.x - d.x0), h: Math.abs(ev.y - d.y0) }; fx.push({ type: "marquee", rect }); return { state: { ...s, drag: { ...d, active: true, rect, add: !!ev.shift } }, effects: fx }; }
    const boxes = {}; let guides = [];
    if (d.mode === "move") {
      const ids = Object.keys(d.origin), moving = ids.map((i) => ({ ...d.origin[i], x: d.origin[i].x + dx, y: d.origin[i].y + dy }));
      const union = moving.reduce((u, b) => ({ x0: Math.min(u.x0, b.x), y0: Math.min(u.y0, b.y), x1: Math.max(u.x1, b.x + b.w), y1: Math.max(u.y1, b.y + b.h) }), { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
      const ub = { x: union.x0, y: union.y0, w: union.x1 - union.x0, h: union.y1 - union.y0 };
      const others = (ctx.ids || []).filter((i) => !ids.includes(i)).map((i) => ctx.box(i)).filter(Boolean);
      const sn = ev.alt ? { box: ub, guides: [] } : snapBox(ub, others, ctx.bounds, ctx.snap || 0);
      const c = clampBox(sn.box, ctx.bounds), sx = c.x - ub.x, sy = c.y - ub.y; guides = sn.guides;
      ids.forEach((i, k) => { boxes[i] = { ...moving[k], x: moving[k].x + sx, y: moving[k].y + sy }; });
    } else {
      const o = d.origin[d.id]; if (!o) return { state: s, effects: fx };
      boxes[d.id] = resizeWithModifiers(o, d.handle, dx, dy, ctx.anchor?.(d.id) || "top-left", ctx.bounds, ctx.min || 0, ev);
    }
    fx.push({ type: "set", boxes, guides });
    return { state: { ...s, drag: { ...d, active: true, last: boxes } }, effects: fx };
  }
  if (ev.type === "up" && s.drag) {
    const d = s.drag; let st = { ...s, drag: null };
    if (d.active && d.mode === "empty") {
      st.swallowClick = true; fx.push({ type: "marquee", rect: null });
      const r = d.rect, hit = (ctx.ids || []).filter((id) => { const b = ctx.box(id); return b && b.x < r.x + r.w && b.x + b.w > r.x && b.y < r.y + r.h && b.y + b.h > r.y; });
      if (hit.length || d.add) st = select(st, d.add ? [...new Set([...s.selected, ...hit])] : hit, fx); return { state: st, effects: fx };
    }
    if (d.active) {
      st.swallowClick = true;
      if (d.last) fx.push({ type: "commit", label: d.mode === "resize" ? "Resize" : "Move", before: d.origin, after: d.last });
    } else if (d.mode === "empty") { st = select(st, [], fx); st.swallowClick = true; }
    else st.swallowClick = true; // a plain click on an item: the selection was made on pointerdown; the click must not reach the canvas background
    return { state: st, effects: fx };
  }
  if (ev.type === "click") return { state: { ...s, swallowClick: false }, effects: fx, swallow: s.swallowClick };
  if (ev.type === "blur" && s.drag?.active) return step(s, { type: "key", key: "Escape" }, ctx);
  if (ev.type === "key") return key(s, ev, ctx, fx);
  return { state: s, effects: fx };
}

function key(s, ev, ctx, fx) {
  const k = ev.key;
  if (k === "Escape") {
    if (s.drag) { const o = s.drag.origin; if (s.drag.active && Object.keys(o).length) fx.push({ type: "cancel", boxes: o }); return { state: { ...s, drag: null, swallowClick: s.drag.active }, effects: fx }; }
    return { state: select(s, [], fx), effects: fx };
  }
  if (ev.ctrl && (k === "z" || k === "Z")) { fx.push({ type: ev.shift ? "redo" : "undo" }); return { state: s, effects: fx }; }
  if (ev.ctrl && (k === "y" || k === "Y")) { fx.push({ type: "redo" }); return { state: s, effects: fx }; }
  if ((k === "Delete" || k === "Backspace") && s.selected.length) { fx.push({ type: "delete", ids: s.selected }); return { state: s, effects: fx }; }
  if (k === "Tab" && ctx.ids?.length) {
    const i = ctx.ids.indexOf(s.selected[0]), n = ctx.ids.length, next = ctx.ids[(i + (ev.shift ? -1 : 1) + n) % n];
    return { state: select(s, [next], fx), effects: fx, handled: true };
  }
  const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
  if (dir && s.selected.length && ev.ctrl && ev.alt) {
    const before = boxesOf(s.selected, ctx), after = {}, u = (ctx.step ?? 1) * (ev.shift ? 10 : 1);
    for (const id of s.selected) if (before[id]) after[id] = resizeFromAnchor(before[id], ctx.anchor?.(id) || "top-left", before[id].w + dir[0] * u, before[id].h + dir[1] * u, ctx.bounds, ctx.min || 0);
    fx.push({ type: "set", boxes: after, guides: [] }, { type: "commit", label: "Resize", before, after, merge: "resize:" + s.selected.join(",") });
    return { state: s, effects: fx, handled: true };
  }
  if (dir && s.selected.length) {
    const unit = (ctx.step ?? 1) * (ev.shift ? 10 : ev.alt ? 0.1 : 1), before = boxesOf(s.selected, ctx), after = {};
    for (const id of s.selected) if (before[id]) after[id] = clampBox({ ...before[id], x: before[id].x + dir[0] * unit, y: before[id].y + dir[1] * unit }, ctx.bounds);
    fx.push({ type: "set", boxes: after, guides: [] }, { type: "commit", label: "Nudge", before, after, merge: "nudge:" + s.selected.join(",") });
    return { state: s, effects: fx, handled: true };
  }
  return { state: s, effects: fx };
}
