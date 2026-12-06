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
  const known = new Set(ids), order = [...(saved.order || []).filter((i) => known.has(i)), ...ids.filter((i) => !(saved.order || []).includes(i))];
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

export function makeBento(container, { key, cols = 3, barHost = null, save = null, load = null } = {}) {
  if (!container) return null;
  const store = "bento." + key;
  const blocks = () => [...container.children].filter((c) => !c.classList.contains("bento-bar"));
  blocks().forEach((b, i) => { if (!b.dataset.bentoId) b.dataset.bentoId = "b" + i; });
  const ids = () => blocks().map((b) => b.dataset.bentoId);
  const limits = () => Object.fromEntries(blocks().map((b) => [b.dataset.bentoId, { min: Number(b.dataset.bentoMin) || 1, max: Number(b.dataset.bentoMax) || cols, def: Number(b.dataset.bentoDef) || 0 }]));
  const home = ids();
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(store) || "{}"); } catch { /* none */ }
  let state = arrange(home, saved, { cols, limits: limits() });
  container.classList.add("bento-grid"); container.style.setProperty("--bento-cols", cols);
  const persist = () => { try { localStorage.setItem(store, JSON.stringify(state)); } catch { /* private mode */ } save?.(state); };
  const paint = () => {
    const by = new Map(blocks().map((b) => [b.dataset.bentoId, b]));
    for (const id of state.order) { const el = by.get(id); if (!el) continue; container.appendChild(el); el.style.gridColumn = `span ${state.span[id]}`; el.style.setProperty("--bento-span", state.span[id]); }
  };
  const addHandles = () => blocks().forEach((b) => {
    if (b.querySelector(":scope > .bento-handle")) return;
    const h = document.createElement("div"); h.className = "bento-handle";
    h.innerHTML = `<button type="button" class="bento-move" draggable="true" aria-label="Move this block: drag, or use the arrow keys" title="Drag to move (arrow keys also work)">⠿</button><button type="button" data-w="-1" aria-label="Narrower" title="Narrower">−</button><button type="button" data-w="1" aria-label="Wider" title="Wider">+</button>`;
    b.prepend(h);
  });
  paint(); addHandles();
  if (load) Promise.resolve(load()).then((remote) => { if (remote && (remote.order || remote.span)) { state = arrange(home, remote, { cols, limits: limits() }); paint(); } }).catch(() => {});

  // toolbar
  const bar = document.createElement("div"); bar.className = "bento-bar";
  bar.innerHTML = `<button type="button" class="btn btn--sm" data-act="edit" aria-pressed="false">Arrange blocks</button><button type="button" class="btn btn--ghost btn--sm" data-act="reset" hidden>Reset layout</button><span class="small muted" data-hint hidden>Drag the ⠿ handle, or focus it and press the arrow keys. + and − change the width.</span>`;
  (barHost || container.parentElement).insertBefore(bar, barHost ? null : container);
  const live = document.createElement("div"); live.setAttribute("role", "status"); live.className = "sr-only"; live.style.cssText = "position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)"; bar.appendChild(live);
  bar.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-act]"); if (!b) return;
    if (b.dataset.act === "edit") { const on = !container.classList.contains("bento-edit"); container.classList.toggle("bento-edit", on); b.setAttribute("aria-pressed", String(on)); b.textContent = on ? "Done arranging" : "Arrange blocks"; bar.querySelector('[data-act="reset"]').hidden = !on; bar.querySelector("[data-hint]").hidden = !on; }
    else { state = arrange(home, {}, { cols, limits: limits() }); try { localStorage.removeItem(store); } catch { /* ignore */ } save?.(null); paint(); }
  });

  const idOf = (el) => el.closest("[data-bento-id]")?.dataset.bentoId;
  const apply = (next, say) => { state = next; paint(); persist(); if (say) live.textContent = say; };
  container.addEventListener("click", (e) => {
    const w = e.target.closest("button[data-w]"); if (!w) return;
    const id = idOf(w); apply({ ...state, span: resize(state.span, id, Number(w.dataset.w), { cols, limits: limits() }) }, `Width ${state.span[id]} of ${cols}`);
  });
  container.addEventListener("keydown", (e) => {
    const m = e.target.closest(".bento-move"); if (!m) return;
    const id = idOf(m), d = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
    if (d) { e.preventDefault(); const order = move(state.order, id, d); apply({ ...state, order }, `Moved to place ${order.indexOf(id) + 1} of ${order.length}`); container.querySelector(`[data-bento-id="${CSS.escape(id)}"] .bento-move`)?.focus(); }
    else if (e.key === "+" || e.key === "=") { e.preventDefault(); apply({ ...state, span: resize(state.span, id, 1, { cols, limits: limits() }) }); }
    else if (e.key === "-") { e.preventDefault(); apply({ ...state, span: resize(state.span, id, -1, { cols, limits: limits() }) }); }
  });
  // mouse drag from the handle
  let dragging = null;
  container.addEventListener("dragstart", (e) => { const m = e.target.closest(".bento-move"); if (!m) return; dragging = idOf(m); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", dragging); container.querySelector(`[data-bento-id="${CSS.escape(dragging)}"]`)?.classList.add("bento-dragging"); });
  container.addEventListener("dragover", (e) => { if (!dragging) return; e.preventDefault(); const t = e.target.closest("[data-bento-id]"); container.querySelectorAll(".bento-over").forEach((x) => x.classList.remove("bento-over")); if (t && t.dataset.bentoId !== dragging) t.classList.add("bento-over"); });
  container.addEventListener("drop", (e) => {
    if (!dragging) return; e.preventDefault();
    const t = e.target.closest("[data-bento-id]"); if (t && t.dataset.bentoId !== dragging) { const order = state.order.filter((i) => i !== dragging), at = order.indexOf(t.dataset.bentoId); order.splice(at + (state.order.indexOf(dragging) < state.order.indexOf(t.dataset.bentoId) ? 1 : 0), 0, dragging); apply({ ...state, order }); }
  });
  container.addEventListener("dragend", () => { dragging = null; container.querySelectorAll(".bento-dragging,.bento-over").forEach((x) => x.classList.remove("bento-dragging", "bento-over")); });
  return { get state() { return state; }, repaint: () => { addHandles(); paint(); } };
}
