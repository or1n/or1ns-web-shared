// Let the user arrange separate blocks (tiles) without breaking them. Each block keeps its own content; only its place and width change.
//
//   import { makeBento } from "/shared/js/bento-layout.mjs";
//   makeBento(document.getElementById("overview"), { key: "compass.overview", barHost: toolbarElement });
//
// Every direct child of the container is a block. Give it data-bento-id (or it gets one from its position), optionally data-bento-min (the fewest
// columns it may take, e.g. 2 for a wide table) and data-bento-max. "Arrange" shows a handle on each block: drag it, or focus it and use the arrow keys
// to move, + and - to change the width (never under the block's minimum). The layout is saved per user in this browser (localStorage), with an
// optional second copy through `save`/`load` callbacks (for example the hub's /api/prefs or a server folder). "Reset" puts everything back.
// Styling: design/bento.css.
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Pure layout maths (tested): apply an order and spans to a list of block ids, respecting limits. */
export function arrange(ids, saved = {}, { cols = 3, limits = {} } = {}) {
  // a block new since the order was saved goes where the page puts it (after the block before it), not at the very end
  const known = new Set(ids), order = (saved.order || []).filter((i) => known.has(i));
  ids.forEach((id, k) => { if (order.includes(id)) return; const prev = ids.slice(0, k).reverse().find((p) => order.includes(p)); order.splice(prev ? order.indexOf(prev) + 1 : 0, 0, id); });
  const span = {};
  for (const id of ids) {
    const lim = limits[id] || {}, min = Math.max(1, Math.min(cols, lim.min || 1)), max = Math.max(min, Math.min(cols, lim.max || cols));
    const want = Number(saved.span?.[id]) || lim.def || min;
    span[id] = Math.max(min, Math.min(max, Math.round(want)));
  }
  return { order, span };
}
export const move = (order, id, delta) => { const i = order.indexOf(id), j = Math.max(0, Math.min(order.length - 1, i + delta)); if (i < 0 || i === j) return order; const o = [...order]; o.splice(i, 1); o.splice(j, 0, id); return o; };
export const resize = (span, id, delta, { cols = 3, limits = {} } = {}) => { const lim = limits[id] || {}, min = Math.max(1, lim.min || 1), max = Math.min(cols, lim.max || cols); return { ...span, [id]: Math.max(min, Math.min(max, (span[id] || min) + delta)) }; };

const slug = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);

/**
 * options: key (storage name), cols (default 3), barHost, save(state|null), load() -> state, blockSel (CSS selector of the blocks; default every child),
 * defSpan (starting width in columns; default each block's data-bento-def or its minimum), watch (re-read the blocks when the container's children change).
 */
export function makeBento(container, { key, cols = 3, barHost = null, save = null, load = null, blockSel = null, defSpan = 0, watch = false, flatten = [] } = {}) {
  if (!container || container.dataset.bentoOn) return null;
  container.dataset.bentoOn = "1";
  const store = "bento." + key;
  const isBlock = (c) => !c.classList.contains("bento-bar") && (!blockSel || c.matches(blockSel));
  // flatten: wrappers inside the container whose own blocks take part as if they were direct children (display: contents). Blocks are never moved in the
  // DOM: their place is set with CSS order, so a view that redraws a wrapper's content (the Sin Builder planner) does not lose or duplicate anything.
  const wrappers = () => flatten.flatMap((sel) => [...container.querySelectorAll(":scope > " + sel)]);
  const blocks = () => { const w = wrappers(); w.forEach((x) => { x.style.display = "contents"; }); return [...container.children, ...w.flatMap((x) => [...x.children])].filter(isBlock); };
  const assign = () => { const used = new Set(); blocks().forEach((b, i) => { if (!b.dataset.bentoId) { let id = slug((b.querySelector(".tile__title, h2, h3") || b.querySelector("summary"))?.textContent) || "b" + i; while (used.has(id)) id += "-"; b.dataset.bentoId = id; } used.add(b.dataset.bentoId); }); };
  assign();
  const ids = () => blocks().map((b) => b.dataset.bentoId);
  const limits = () => Object.fromEntries(blocks().map((b) => [b.dataset.bentoId, { min: Number(b.dataset.bentoMin) || 1, max: Number(b.dataset.bentoMax) || cols, def: Number(b.dataset.bentoDef) || defSpan || 0 }]));
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(store) || "{}"); } catch { /* none */ }
  let state = arrange(ids(), saved, { cols, limits: limits() });
  container.classList.add("bento-grid"); container.style.setProperty("--bento-cols", cols);
  const persist = () => { try { localStorage.setItem(store, JSON.stringify(state)); } catch { /* private mode */ } save?.(state); };
  const paint = () => {
    const by = new Map(blocks().map((b) => [b.dataset.bentoId, b]));
    for (const id of state.order) { const el = by.get(id); if (!el) continue; el.style.order = String(state.order.indexOf(id)); el.style.gridColumn = `span ${state.span[id]}`; el.style.setProperty("--bento-span", state.span[id]); }
    if (blockSel) [...container.children].filter((c) => !isBlock(c) && !c.classList.contains("bento-bar")).forEach((c) => { c.style.gridColumn = "1 / -1"; });
  };
  const addHandles = () => blocks().forEach((b) => {
    if (b.querySelector(":scope > .bento-handle")) return;
    const h = document.createElement("div"); h.className = "bento-handle";
    h.innerHTML = `<button type="button" data-m="-1" aria-label="Move earlier" title="Move up / left">↑</button><button type="button" data-m="1" aria-label="Move later" title="Move down / right">↓</button><button type="button" class="bento-move" aria-label="Move this block: drag, or focus and use the arrow keys" title="Drag to move (arrow keys also work)">⠿</button><button type="button" data-w="-1" aria-label="Narrower" title="Narrower">−</button><button type="button" data-w="1" aria-label="Wider" title="Wider">+</button>`;
    b.prepend(h);
  });
  // packing: every item of the grid spans as many 1px rows as it is tall (plus the gap), so each column stacks tightly and a closed block leaves no hole
  const items = () => [...container.children, ...wrappers().flatMap((w) => [...w.children])].filter((x) => { const d = getComputedStyle(x).display; return d !== "none" && d !== "contents"; });
  const pack = () => { if (!container.isConnected) return; const g = parseFloat(getComputedStyle(container).columnGap), gap = Number.isFinite(g) ? g : 0;
    for (const x of items()) { const n = Math.max(1, Math.round(x.getBoundingClientRect().height + gap - 1));   /* -1: the shared border line overlaps */ const v = `span ${n}`; if (x.style.gridRowEnd !== v) x.style.gridRowEnd = v; } container.classList.add("bento-packed"); };   /* packed rows only once every item has its span: never overlapping */
  let packT = 0; const packSoon = () => { clearTimeout(packT); packT = setTimeout(pack, 0); };   /* a timer, not an animation frame: a background tab still packs */
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(packSoon) : null;
  // size events can stop (a background tab) and a block can change height without one (fonts, images): a light re-check keeps every span true
  const packTimer = setInterval(() => { if (!container.isConnected) { clearInterval(packTimer); ro?.disconnect(); return; } pack(); }, 700);
  addEventListener("toggle", packSoon, true); addEventListener("click", packSoon, true);   /* opening / closing a section or a panel */
  const watchSizes = () => { if (!ro) return; ro.disconnect(); ro.observe(container); items().forEach((x) => ro.observe(x)); pack(); };
  let applying = false;
  const refresh = () => { if (applying) return; applying = true; try { assign(); state = arrange(ids(), state, { cols, limits: limits() }); addHandles(); paint(); watchSizes(); } finally { setTimeout(() => { applying = false; }, 0); } };
  refresh();
  if (load) Promise.resolve(load()).then((remote) => { if (remote && (remote.order || remote.span)) { state = arrange(ids(), remote, { cols, limits: limits() }); paint(); } }).catch(() => {});
  // Redrawn blocks get their saved place and width in the same task, before the browser paints: a redraw never shows them narrow for a moment.
  /* a change during a refresh is not lost: it is read again just after */
  const kick = () => (applying ? setTimeout(kick, 60) : refresh());
  if (watch) new MutationObserver(kick).observe(container, { childList: true, subtree: flatten.length > 0 });

  // toolbar
  const bar = document.createElement("div"); bar.className = "bento-bar";
  bar.innerHTML = `<button type="button" class="btn btn--sm" data-act="edit" aria-pressed="false">Arrange blocks</button><button type="button" class="btn btn--ghost btn--sm" data-act="reset" hidden>Reset layout</button><span class="small muted" data-hint hidden>Drag the ⠿ handle, or focus it and press the arrow keys. + and − change the width.</span>`;
  const host = barHost || container.parentElement; host.insertBefore(bar, barHost ? null : container);
  const live = document.createElement("div"); live.setAttribute("role", "status"); live.style.cssText = "position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)"; bar.appendChild(live);
  bar.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-act]"); if (!b) return;
    if (b.dataset.act === "edit") { const on = !container.classList.contains("bento-edit"); container.classList.toggle("bento-edit", on); b.setAttribute("aria-pressed", String(on)); b.textContent = on ? "Done arranging" : "Arrange blocks"; bar.querySelector('[data-act="reset"]').hidden = !on; bar.querySelector("[data-hint]").hidden = !on; }
    else { state = arrange(ids(), {}, { cols, limits: limits() }); try { localStorage.removeItem(store); } catch { /* ignore */ } save?.(null); paint(); }
  });
  // the header's Layout menu arranges every grid of the page at once, and the state is remembered between visits
  const ARR_KEY = "bento.arrange";
  const setEdit = (on) => { container.classList.toggle("bento-edit", on); const eb = bar.querySelector('[data-act="edit"]'); eb?.setAttribute("aria-pressed", String(on)); if (eb) eb.textContent = on ? "Done arranging" : "Arrange blocks"; bar.querySelector('[data-act="reset"]').hidden = !on; bar.querySelector("[data-hint]").hidden = !on; bar.classList.toggle("is-on", on); drawMap(); };
  try { if (localStorage.getItem(ARR_KEY) === "1") setEdit(true); } catch { /* ignore */ }
  addEventListener("msc-arrange", (e) => { setEdit(!!e.detail?.on); try { localStorage.setItem(ARR_KEY, e.detail?.on ? "1" : "0"); } catch { /* ignore */ } });
  const idOf = (el) => el.closest("[data-bento-id]")?.dataset.bentoId;
  const apply = (next, say) => { state = next; paint(); persist(); if (say) live.textContent = say; };
  container.addEventListener("click", (e) => {
    const mv = e.target.closest("button[data-m]"); if (mv && container.contains(mv)) { const id = idOf(mv), before = rects(); const order = move(state.order, id, Number(mv.dataset.m)); state = { ...state, order }; paint(); persist(); flip(before); drawMap(); return; }
    const w = e.target.closest("button[data-w]"); if (!w || !container.contains(w)) return;
    const id = idOf(w); apply({ ...state, span: resize(state.span, id, Number(w.dataset.w), { cols, limits: limits() }) }, `Width ${state.span[id]} of ${cols}`);
  });
  container.addEventListener("keydown", (e) => {
    const m = e.target.closest(".bento-move"); if (!m) return;
    const id = idOf(m), d = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
    if (d) { e.preventDefault(); const order = move(state.order, id, d); apply({ ...state, order }, `Moved to place ${order.indexOf(id) + 1} of ${order.length}`); container.querySelector(`[data-bento-id="${CSS.escape(id)}"] .bento-move`)?.focus(); }
    else if (e.key === "+" || e.key === "=") { e.preventDefault(); apply({ ...state, span: resize(state.span, id, 1, { cols, limits: limits() }) }); }
    else if (e.key === "-") { e.preventDefault(); apply({ ...state, span: resize(state.span, id, -1, { cols, limits: limits() }) }); }
  });
  // ---- dragging: pointer based (mouse, touch, pen). The block follows the pointer, the others slide to make room (FLIP animation), the page scrolls
  // when you reach its top or bottom edge, and a small map in the corner shows the whole layout with every block's name. ----
  const rects = () => new Map(blocks().map((x) => [x.dataset.bentoId, x.getBoundingClientRect()]));
  const flip = (before) => { if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; for (const x of blocks()) { const o = before.get(x.dataset.bentoId), n = x.getBoundingClientRect(); if (!o || (o.left === n.left && o.top === n.top)) continue; x.animate([{ transform: `translate(${o.left - n.left}px, ${o.top - n.top}px)` }, { transform: "none" }], { duration: 200, easing: "cubic-bezier(.2,.8,.2,1)" }); } };
  const reorder = (id, toIndex) => { const order = state.order.filter((i) => i !== id); order.splice(Math.max(0, Math.min(order.length, toIndex)), 0, id); if (order.join() === state.order.join()) return; const before = rects(); state = { ...state, order }; paint(); persist(); flip(before); drawMap(); };
  const nameOf = (x) => ((x.querySelector(".tile__title, h2, h3") || x.querySelector("summary"))?.textContent || x.dataset.bentoId).trim().slice(0, 28);
  let map = null;
  function drawMap(activeId = null) {
    if (!container.classList.contains("bento-edit") && !activeId) { map?.remove(); map = null; return; }
    if (!map) { map = document.createElement("div"); map.className = "bento-map"; map.setAttribute("aria-hidden", "true"); document.body.appendChild(map); }
    const by = new Map(blocks().map((x) => [x.dataset.bentoId, x]));
    map.style.setProperty("--cols", cols);
    map.innerHTML = `<div class="bento-map__t">Layout</div><div class="bento-map__g">${state.order.map((id) => `<div class="bento-map__b${id === activeId ? " is-active" : ""}" data-map="${esc(id)}" style="grid-column:span ${state.span[id] || 1}">${esc(nameOf(by.get(id)))}</div>`).join("")}</div>`;
  }
  let drag = null, raf = 0;
  const hit = (x, y) => { let best = null, bd = Infinity; for (const el of blocks()) { if (el.dataset.bentoId === drag.id) continue; const r = el.getBoundingClientRect(); if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return el; const d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)); if (d < bd) { bd = d; best = el; } } return best; };
  const tick = () => { if (!drag) return; const edge = 90, y = drag.y; let v = 0; if (y < edge) v = -Math.ceil((edge - y) / 6); else if (y > innerHeight - edge) v = Math.ceil((y - (innerHeight - edge)) / 6); if (v) { scrollBy(0, v); moveDrag(); } raf = requestAnimationFrame(tick); };
  function moveDrag() {
    const el = container.querySelector(`[data-bento-id="${CSS.escape(drag.id)}"]`); if (!el) return;
    el.style.transform = `translate(${drag.x - drag.sx}px, ${drag.y - drag.sy + (scrollY - drag.sc)}px)`;
    const t = hit(drag.x, drag.y); container.querySelectorAll(".bento-over").forEach((n) => n.classList.remove("bento-over"));
    if (t) { t.classList.add("bento-over"); const r = t.getBoundingClientRect(), after = drag.y > r.top + r.height / 2 || (drag.x > r.left + r.width / 2 && drag.y > r.top); drag.target = { id: t.dataset.bentoId, after }; } else drag.target = null;
  }
  container.addEventListener("pointerdown", (e) => {
    const m = e.target.closest(".bento-move"); if (!m || e.button) return; e.preventDefault();
    const id = idOf(m), el = m.closest("[data-bento-id]"), r = el.getBoundingClientRect();
    drag = { id, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, sc: scrollY, target: null }; try { m.setPointerCapture(e.pointerId); } catch { /* synthetic or already released */ }
    el.classList.add("bento-dragging"); document.documentElement.classList.add("bento-grabbing"); drawMap(id); raf = requestAnimationFrame(tick);
  });
  container.addEventListener("pointermove", (e) => { if (!drag) return; drag.x = e.clientX; drag.y = e.clientY; moveDrag(); });
  const endDrag = (cancel) => {
    if (!drag) return; cancelAnimationFrame(raf);
    const el = container.querySelector(`[data-bento-id="${CSS.escape(drag.id)}"]`); if (el) { el.classList.remove("bento-dragging"); el.style.transform = ""; }
    container.querySelectorAll(".bento-over").forEach((n) => n.classList.remove("bento-over")); document.documentElement.classList.remove("bento-grabbing");
    if (!cancel && drag.target) { const ti = state.order.indexOf(drag.target.id), fi = state.order.indexOf(drag.id); reorder(drag.id, drag.target.after ? (fi < ti ? ti : ti + 1) : (fi < ti ? ti - 1 : ti)); }
    drag = null; drawMap();
  };
  container.addEventListener("pointerup", () => endDrag(false)); container.addEventListener("pointercancel", () => endDrag(true));
  addEventListener("keydown", (e) => { if (e.key === "Escape" && drag) endDrag(true); });
  // the map is also a quick way to rearrange: drag a name over another
  document.addEventListener("pointerdown", (e) => {
    const b = e.target.closest?.(".bento-map__b"); if (!b || !map) return; e.preventDefault(); const id = b.dataset.map;
    const mv = (ev) => { const t = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.(".bento-map__b"); if (t && t.dataset.map !== id) { reorder(id, state.order.indexOf(t.dataset.map)); drawMap(id); } };
    const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); drawMap(); };
    addEventListener("pointermove", mv); addEventListener("pointerup", up);
  });
  const editObs = new MutationObserver(() => drawMap()); editObs.observe(container, { attributes: true, attributeFilter: ["class"] });
  return { get state() { return state; }, refresh };
}

/**
 * Arrangeable blocks for the places an app names (initShell({ arrange: ["#view-build"] })): each named element becomes a bento grid when it holds two or
 * more `.tile-surface` blocks. Opt-in on purpose: a row of small stat cards or a framed window must not be turned into columns by a guess.
 * Blocks start full width, so nothing moves until the user arranges. Views drawn later are picked up.
 */
export function autoBento(appId, selectors = [], root = document.body) {
  if (!selectors.length) return;
  const specs = selectors.map((x) => (typeof x === "string" ? { at: x } : x));
  const scan = () => {
    for (const sp of specs) for (const c of root.querySelectorAll(sp.at)) {
      if (c.dataset.bentoOn) continue;
      const block = sp.block || ".tile-surface", count = [...c.children, ...(sp.flatten || []).flatMap((w) => [...c.querySelectorAll(":scope > " + w)].flatMap((x) => [...x.children]))].filter((x) => x.matches?.(block)).length;
      if (count < 2) continue;
      makeBento(c, { key: appId + "." + (c.id || sp.at.replace(/[^a-z0-9]+/gi, "-")), cols: 2, defSpan: 2, blockSel: block, watch: true, flatten: sp.flatten || [] });
    }
  };
  // the shared "Math and logic" panel may be added before the app's grid exists: it joins the grid, so it moves like every other section
  let mp = null;   /* kept: an app that redraws its grid wipes the panel, and it comes back */
  const adopt = () => { mp = document.getElementById("math-panel") || mp; if (!mp) return; const gs = document.querySelectorAll("main .bento-grid"), main = document.querySelector("main");
    if (gs.length === 1) { if (!gs[0].contains(mp)) gs[0].appendChild(mp); }
    else if (gs.length > 1 && (mp.closest(".bento-grid") || !mp.isConnected) && main) main.appendChild(mp); };   /* one grid per tab: it stays below them, seen on every tab */
  let t = 0; const later = () => { clearTimeout(t); t = setTimeout(() => { scan(); adopt(); }, 250); };
  scan(); adopt(); new MutationObserver(later).observe(root, { childList: true, subtree: true });
}
