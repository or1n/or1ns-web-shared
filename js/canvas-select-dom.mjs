// Binds the canvas-select.mjs state machine to a host element: pointer capture, the swallowed click, keyboard, and drawing of selection handles.
// Items are elements inside `host` with data-item="<id>"; resize handles carry data-handle="nw|n|ne|e|se|s|sw|w" inside the item. Mark the host tabindex="0".
// The caller owns the boxes: `box(id)`, and `apply(effect)` for every effect of the machine (set, commit, cancel, select, undo, redo, delete).
import { html } from "./view.mjs";
import { initialState, step, HANDLES } from "./canvas-select.mjs";

/** Selection handles for one item (8 grips). Put inside the item element. */
export const itemHandles = (id) => html`${HANDLES.map((h) => html`<span class="ui-canvas-handle" data-item=${id} data-handle=${h} data-at=${h}></span>`)}`;

/** @param {HTMLElement} host
 * @param {{ box: (id: string) => any, bounds: () => {w:number,h:number}, toUnits: (e: PointerEvent) => {x:number,y:number}, apply: (fx: any) => void, anchor?: (id: string) => string, ids?: () => string[], snap?: () => number, min?: number, step?: number, threshold?: number }} o
 * @returns {{ state: () => any, select: (ids: string[]) => void, destroy: () => void }} */
export function bindCanvasSelect(host, o) {
  let s = initialState();
  const ctx = () => ({ box: o.box, bounds: o.bounds(), anchor: o.anchor, ids: o.ids?.(), snap: o.snap?.() ?? 0, min: o.min, step: o.step, threshold: o.threshold });
  const run = (ev) => { const r = step(s, ev, ctx()); s = r.state; r.effects.forEach(o.apply); return r; };
  const hitOf = (e) => { const t = /** @type {HTMLElement} */ (e.target).closest?.("[data-item]"); return t ? { id: t.getAttribute("data-item"), handle: /** @type {HTMLElement} */ (e.target).closest("[data-handle]")?.getAttribute("data-handle") || null } : null; };
  const down = (e) => { if (e.button !== 0) return; const p = o.toUnits(e); host.focus({ preventScroll: true }); try { host.setPointerCapture(e.pointerId); } catch { /* synthetic event */ } run({ type: "down", ...p, hit: hitOf(e), shift: e.shiftKey, alt: e.altKey }); e.preventDefault(); };
  const move = (e) => { if (s.drag) run({ type: "move", ...o.toUnits(e), alt: e.altKey, shift: e.shiftKey, ctrl: e.ctrlKey }); };
  const up = (e) => { if (!s.drag) return; try { host.releasePointerCapture(e.pointerId); } catch { /* not captured */ } run({ type: "up" }); };
  const click = (e) => { const r = run({ type: "click" }); if (r.swallow) { e.stopPropagation(); e.preventDefault(); } };
  const keydown = (e) => { const r = run({ type: "key", key: e.key, shift: e.shiftKey, alt: e.altKey, ctrl: e.ctrlKey || e.metaKey }); if (r.handled || (e.key === "Escape" && !e.defaultPrevented) || (e.ctrlKey && "zyZY".includes(e.key))) e.preventDefault(); };
  const blur = () => run({ type: "blur" });
  host.addEventListener("pointerdown", down); host.addEventListener("pointermove", move); host.addEventListener("pointerup", up); host.addEventListener("pointercancel", up);
  host.addEventListener("click", click, true); host.addEventListener("keydown", keydown); host.addEventListener("blur", blur);
  return {
    state: () => s,
    select(ids) { s = { ...s, selected: ids }; },
    destroy() { for (const [n, f, c] of /** @type {[string, any, boolean?][]} */ ([["pointerdown", down], ["pointermove", move], ["pointerup", up], ["pointercancel", up], ["click", click, true], ["keydown", keydown], ["blur", blur]])) host.removeEventListener(n, f, c); },
  };
}
