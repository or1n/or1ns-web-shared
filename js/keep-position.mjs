// Keeps what the user is working on at the same place in the viewport while data is added, changed, removed or reloaded.
//   await keepPosition(root, () => { mutate(); render(); }, { key: id })
// Before fn: remember every scrollable ancestor's scroll position and the viewport top/left of an anchor
// (the focused element, else [data-key="key"], else the first visible row). After fn and the render has settled
// (a microtask and a frame) the anchor's offset is restored by adjusting scrollTop / scrollLeft, and focus and the caret
// come back. Nothing is scrolled when the anchor is already within 1 px. Never scrolls on its own: only compensates.
//
// Guidance for lists (no code needed here):
//   - repeat(rows, (r) => r.id, (r) => html`<tr data-key=${r.id}>…`) with stable ids, so a row keeps its DOM and focus.
//   - give rows a fixed height or `contain-intrinsic-size` + `content-visibility: auto`, so they do not reflow when they fill in.
//   - hold a block's height while it reloads with reserve(el); the skeleton keeps the old size.
//   - keep `overflow-anchor: auto` (the default) on scrolling boxes; do not set `scroll-behavior: smooth` on html or body,
//     it turns the restore into a visible slide. Smooth scrolling only for an explicit navigation click.

/** How far (px) the anchor moved: positive = it moved down/right and the scroller must scroll by this much to bring it back.
 * @param {{top:number,left:number}} before @param {{top:number,left:number}} after @param {number} [tolerance] */
export function offsetDelta(before, after, tolerance = 1) {
  const dy = after.top - before.top, dx = after.left - before.left;
  return { dy: Math.abs(dy) <= tolerance ? 0 : dy, dx: Math.abs(dx) <= tolerance ? 0 : dx };
}

/** Clamp a wanted scroll position to what the scroller can reach. */
export function clampScroll(want, max) { return Math.max(0, Math.min(max, want)); }

/** @param {any} el */
function scrollableAncestors(el) {
  const out = [];
  for (let n = el?.parentElement; n; n = n.parentElement) {
    const s = getComputedStyle(n);
    if (/(auto|scroll|overlay)/.test(s.overflowY + s.overflowX) && (n.scrollHeight > n.clientHeight || n.scrollWidth > n.clientWidth)) out.push(n);
  }
  out.push(document.scrollingElement || document.documentElement);
  return out;
}

/** @param {any} root @param {any} [key] */
function pickAnchor(root, key) {
  const a = document.activeElement;
  if (a && a !== document.body && root.contains(a)) return a;
  if (key != null) { const k = root.querySelector(`[data-key="${CSS.escape(String(key))}"]`); if (k) return k; }
  for (const r of root.querySelectorAll("[data-key]")) { const b = r.getBoundingClientRect(); if (b.bottom > 0 && b.top < innerHeight) return r; }
  return null;
}

/** Hold an element's height while its content is replaced; returns release(). @param {any} el */
export function reserve(el) {
  if (!el) return () => {};
  const h = el.offsetHeight, prev = el.style.minHeight;
  if (h) el.style.minHeight = h + "px";
  return () => { el.style.minHeight = prev; };
}

/** Run fn (sync or async) and keep the anchor where it was. Returns fn's result.
 * @template T @param {any} root @param {() => T | Promise<T>} fn @param {{key?: any}} [opts] @returns {Promise<T>} */
export async function keepPosition(root, fn, opts = {}) {
  root = root || document.body;
  const anchor = pickAnchor(root, opts.key);
  const sel = anchor && "selectionStart" in anchor ? { s: anchor.selectionStart, e: anchor.selectionEnd } : null;
  const focusSel = anchor && anchor === document.activeElement ? selectorFor(anchor) : null;
  const dataKey = anchor?.getAttribute?.("data-key") ?? (opts.key != null ? String(opts.key) : null);
  const scrollers = anchor ? scrollableAncestors(anchor) : [];
  const saved = scrollers.map((s) => [s, s.scrollTop, s.scrollLeft]);
  const rect = anchor ? anchor.getBoundingClientRect() : null;
  const before = rect ? { top: rect.top, left: rect.left } : null;
  const release = reserve(root === document.body ? null : root);
  let result;
  try { result = await fn(); }
  finally {
    await Promise.resolve();
    // a hidden tab never fires requestAnimationFrame: race it with a timer so the restore still runs
    await new Promise((r) => {
      let done = false; const go = () => { if (!done) { done = true; r(undefined); } };
      if (typeof requestAnimationFrame === "function") requestAnimationFrame(go);
      setTimeout(go, 120);
    });
    release();
  }
  if (!before) return result;
  const find = () => (anchor.isConnected ? anchor : (focusSel && document.querySelector(focusSel)) || (dataKey != null && root.querySelector(`[data-key="${CSS.escape(dataKey)}"]`)) || null);
  let node = find();
  if (!node) { for (const [s, t, l] of saved) { s.scrollTop = t; s.scrollLeft = l; } return result; }
  restore(node, scrollers, before);
  if (focusSel && node !== document.activeElement) {
    try { node.focus({ preventScroll: true }); if (sel && "setSelectionRange" in node && sel.s != null) node.setSelectionRange(sel.s, sel.e); } catch { /* not focusable */ }
  }
  follow(find, scrollers, before);
  return result;
}

/** Late layout (images, fonts, lazy parts) can still move things after the first restore: keep correcting for about a second,
 * and stop at once when the user scrolls, types or clicks. */
function follow(find, scrollers, before) {
  if (typeof setTimeout !== "function" || typeof addEventListener !== "function") return;
  let stop = false;
  const off = () => { stop = true; };
  const evs = ["wheel", "touchstart", "keydown", "pointerdown"];
  for (const e of evs) addEventListener(e, off, { once: true, passive: true, capture: true });
  const step = (i) => {
    const wait = [60, 120, 200, 300, 400][i];
    if (wait == null || stop) { for (const e of evs) removeEventListener(e, off, true); return; }
    setTimeout(() => {
      if (stop) { for (const e of evs) removeEventListener(e, off, true); return; }
      const node = find();
      if (node) restore(node, scrollers, before);
      step(i + 1);
    }, wait);
  };
  step(0);
}

/** Bring node back to its old viewport offset by scrolling its scrollers. */
function restore(node, scrollers, before) {
  const now = node.getBoundingClientRect();
  const { dy, dx } = offsetDelta(before, { top: now.top, left: now.left });
  if (dy || dx) {
    // innermost scroller first; the page last
    for (const s of scrollers) {
      if (!s.contains(node) && s !== document.scrollingElement) continue;
      if (dy) s.scrollTop = clampScroll(s.scrollTop + dy, s.scrollHeight - s.clientHeight);
      if (dx) s.scrollLeft = clampScroll(s.scrollLeft + dx, s.scrollWidth - s.clientWidth);
      const again = node.getBoundingClientRect();
      if (Math.abs(again.top - before.top) <= 1 && Math.abs(again.left - before.left) <= 1) break;
      const d2 = offsetDelta(before, { top: again.top, left: again.left });
      if (!d2.dy && !d2.dx) break;
    }
  }
}

/** A selector that finds the same control after a redraw: id, name, or data-key + tag. @param {any} el */
function selectorFor(el) {
  if (el.id) return "#" + CSS.escape(el.id);
  if (el.name) return `${el.tagName.toLowerCase()}[name="${CSS.escape(el.name)}"]`;
  const row = el.closest?.("[data-key]");
  if (row) return `[data-key="${CSS.escape(row.getAttribute("data-key"))}"] ${el.tagName.toLowerCase()}${el.type ? `[type="${el.type}"]` : ""}`;
  return null;
}
