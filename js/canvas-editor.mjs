// A canvas editor on a locked-aspect frame: a picture layer (drawn by the caller, once a second at most), a paint layer (drawn by the caller, up to 30 a second
// while visible), and selectable items (boxes with 8 handles) driven by canvas-select. Select on press, drag after 3 px, release KEEPS the selection and the
// position, the click after a drag is swallowed (the owner's "click, drag, click deselects" bug). Boxes are in frame px (the frame's CSS size).
// The caller owns the data: it maps items to boxes (`items`) and writes boxes back (`apply`). lit-html through view.mjs; looks: components-canvas.css.
import { html, render, nothing, sty } from "./view.mjs";
import { mountAspectFrame } from "./aspect-frame.mjs";
import { bindCanvasSelect, itemHandles } from "./canvas-select-dom.mjs";
import { initialView, zoomAt, panBy, zoomLabel, createLoupe, backingDensity, handleSize } from "./zoom-loupe.mjs";

/** @param {HTMLElement} host
 * @param {{ aspect: () => number, refWidth?: () => number, picture?: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, paint?: (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => void,
 *   items: (w: number, h: number) => Record<string, { box: { x: number, y: number, w: number, h: number }, label?: string, tone?: string, locked?: boolean, inner?: { box: { x: number, y: number, w: number, h: number }, label: string } }>,
 *   anchor?: (id: string) => string, zoom?: boolean, loupe?: boolean, pictureMs?: () => number, menu?: (id: string) => { label: string, run: () => void }[], motion?: () => boolean, unit?: (id: string) => { w: number, h: number }, apply: (fx: any) => void, label?: string, snap?: number, animated?: () => boolean }} o
 * @returns {{ refresh: () => void, select: (ids: string[]) => void, selected: () => string[], size: () => { w: number, h: number }, destroy: () => void, frame: HTMLElement }} */
export function mountCanvasEditor(host, o) {
  let size = { w: 0, h: 0 }, ready = false;
  const af = mountAspectFrame(host, { aspect: o.aspect, refWidth: o.refWidth, label: o.label, onFrame: ({ ctx }) => { if (ctx.w !== size.w || ctx.h !== size.h) { size = { w: ctx.w, h: ctx.h }; if (ready) { resizeCanvases(); refresh(); } } } });
  const frame = af.frame, pic = document.createElement("canvas"), ink = document.createElement("canvas"), layer = document.createElement("div");
  pic.className = ink.className = "ui-canvas__layer"; layer.className = "ui-canvas__items"; for (const c of [pic, ink]) c.setAttribute("aria-hidden", "true");
  layer.setAttribute("tabindex", "0"); layer.setAttribute("role", "application"); layer.setAttribute("aria-label", (o.label || "Canvas") + ". Arrow keys move the selected item, Tab cycles, Delete removes, Escape clears.");
  layer.classList.add("ui-canvas"); const stage = document.createElement("div"); stage.className = "ui-canvas__stage"; stage.append(pic, ink, layer); frame.append(stage);
  let view0 = initialView(), spaceDown = false, panning = /** @type {any} */ (null);
  const loupe = o.loupe ? createLoupe(frame) : null;
  const readout = document.createElement("div"); readout.className = "ui-canvas__readout"; readout.hidden = true; frame.append(readout);
  const live = document.createElement("div"); live.className = "ui-visually-hidden"; live.setAttribute("aria-live", "polite"); frame.append(live);
  const help = document.createElement("div"); help.className = "ui-canvas__help"; help.hidden = true; frame.append(help);
  const KEYS = [["Drag", "move (Shift: lock axis, Alt: no snapping)"], ["Handles", "resize (Shift: keep shape, Alt: from the centre)"], ["Arrows", "nudge 1 px (Shift 10 px)"], ["Ctrl+Alt+arrows", "resize"], ["Tab / Shift+Tab", "next / previous item"], ["Esc", "cancel the drag, then deselect"], ["Delete", "remove (Undo brings it back)"], ["Ctrl+Z / Ctrl+Y", "undo / redo"], ["Ctrl+D", "duplicate"], ["Ctrl+A", "select all"], ["Wheel", "zoom around the pointer"], ["Space+drag, middle drag", "pan"], ["+ / - / 0, double click", "zoom in / out / reset"], ["?", "this list"]];
  const toggleHelp = () => { help.hidden = !help.hidden; if (!help.hidden) render(html`<h4>Shortcuts</h4><dl>${KEYS.map(([k, d]) => html`<dt>${k}</dt><dd>${d}</dd>`)}</dl>`, help); };
  const gaps = (b) => ` · to the edges: left ${Math.round(b.x)}, right ${Math.round(size.w - b.x - b.w)}, top ${Math.round(b.y)}, bottom ${Math.round(size.h - b.y - b.h)} px`;
  const pct = (b) => `x ${Math.round(b.x)} px (${(b.x / size.w * 100).toFixed(1)} %), y ${Math.round(b.y)} px (${(b.y / size.h * 100).toFixed(1)} %), ${Math.round(b.w)} x ${Math.round(b.h)} px (${(b.w / size.w * 100).toFixed(1)} x ${(b.h / size.h * 100).toFixed(1)} %)`;
  const tools = o.zoom ? document.createElement("div") : null; if (tools) { tools.className = "ui-canvas__zoom"; frame.append(tools); }
  let drawn = 1, sharpen = 0;
  /** After the zoom changes, draw once more at the new density (next frame, so a wheel burst costs one redraw). */
  const resharpen = () => { if (sharpen) return; sharpen = requestAnimationFrame(() => { sharpen = 0; if (!size.w || density() === drawn) return; resizeCanvases(); drawPic(true); drawInk(last / 1000); }); };
  const applyView = () => { resharpen(); stage.style.transform = `translate(${view0.x}px, ${view0.y}px) scale(${view0.z})`; if (tools) render(html`<span role="status">Zoom ${zoomLabel(view0)}</span><button type="button" class="btn btn--sm" ?disabled=${view0.z === 1} @click=${() => { view0 = initialView(); applyView(); }}>Reset zoom</button>`, tools); };
  let items = /** @type {ReturnType<typeof o.items>} */ ({}), sel = /** @type {string[]} */ ([]), visible = true, picAt = 0, last = 0, raf = 0, q = 0, guides = /** @type {any[]} */ ([]), marq = /** @type {any} */ (null);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches, still = () => reduce && !o.motion?.(), dpr = () => Math.min(2, devicePixelRatio || 1);
  // backing pixels per picture unit: follows the zoom, so zoomed pictures are drawn again in real detail instead of being stretched
  const density = () => backingDensity(dpr(), view0.z, size.w, size.h);
  function resizeCanvases() { const d = density(); drawn = d; for (const c of [pic, ink]) { c.width = Math.max(2, Math.round(size.w * d)); c.height = Math.max(2, Math.round(size.h * d)); } picAt = 0; }
  const ctxOf = (c) => { const x = /** @type {CanvasRenderingContext2D} */ (c.getContext("2d")); x.setTransform(drawn, 0, 0, drawn, 0, 0); return x; };
  function drawPic(force) { const n = performance.now(); if (!size.w || (!force && (!visible || document.hidden || n - picAt < (o.pictureMs?.() ?? 950)))) return; picAt = n; const c = ctxOf(pic); c.clearRect(0, 0, size.w, size.h); o.picture?.(c, size.w, size.h); }
  function drawInk(t) { if (!size.w) return; const c = ctxOf(ink); c.clearRect(0, 0, size.w, size.h); o.paint?.(c, size.w, size.h, t); }
  const sx = (b) => sty(`left:${b.x}px;top:${b.y}px;width:${Math.max(1, b.w)}px;height:${Math.max(1, b.h)}px;--hs:${handleSize(b, view0.z)}px`);
  function view() {
    q = 0; items = o.items(size.w, size.h);
    render(html`${Object.entries(items).map(([id, it]) => html`<div class=${"ui-canvas-item" + (sel.includes(id) ? " is-selected" : "")} data-item=${id} data-tone=${it.tone || nothing} title=${it.label || id} ${sx(it.box)}>${sel.includes(id) ? html`<span class="ui-canvas-item__label">${it.label || id}</span>${it.locked ? nothing : itemHandles(id)}` : nothing}${it.inner ? html`<div class="ui-canvas-inner" ${sty(`left:${it.inner.box.x - it.box.x}px;top:${it.inner.box.y - it.box.y}px;width:${it.inner.box.w}px;height:${it.inner.box.h}px`)}><span>${it.inner.label}</span></div>` : nothing}</div>`)}
      ${marq ? html`<div class="ui-canvas-marquee" ${sty(`left:${marq.x}px;top:${marq.y}px;width:${marq.w}px;height:${marq.h}px`)}></div>` : nothing}
      ${guides.map((g) => html`<div class=${"ui-canvas-guide ui-canvas-guide--" + g.axis} ${sty(g.axis === "x" ? `left:${g.at}px` : `top:${g.at}px`)}></div>`)}`, layer);
    drawPic(false); if (!o.animated?.() || still()) drawInk(0);
  }
  const refresh = () => { const a = String(o.aspect() || 16 / 9); if (host.style.aspectRatio !== a) host.style.aspectRatio = a; if (!q) q = requestAnimationFrame(view); };
  const loop = (now) => { raf = requestAnimationFrame(loop); if (visible && !document.hidden && (o.pictureMs?.() ?? 950) < 900) drawPic(false); if (!visible || document.hidden || !o.animated?.() || still()) return; if (now - last < 33) return; last = now; drawInk(now / 1000); drawPic(false); };
  raf = requestAnimationFrame(loop); ready = true; resizeCanvases(); refresh();
  const io = new IntersectionObserver((e) => { visible = e[e.length - 1]?.isIntersecting ?? true; if (visible) refresh(); }); io.observe(frame);
  const toUnits = (e) => { const r = layer.getBoundingClientRect(); return { x: ((e.clientX - r.left) / (r.width || 1)) * size.w, y: ((e.clientY - r.top) / (r.height || 1)) * size.h }; };
  if (o.zoom) {
    const loc = (e) => { const r = frame.getBoundingClientRect(); return { x: ((e.clientX - r.left) / (r.width || 1)) * size.w, y: ((e.clientY - r.top) / (r.height || 1)) * size.h }; };
    frame.addEventListener("wheel", (e) => { e.preventDefault(); const p = loc(e); view0 = zoomAt(view0, e.ctrlKey ? (e.deltaY < 0 ? 1.05 : 0.95) : e.deltaY < 0 ? 1.25 : 0.8, p.x, p.y, size); applyView(); refresh(); }, { passive: false });
    layer.addEventListener("pointerdown", (e) => { if (e.button === 1 || (spaceDown && e.button === 0)) { e.stopImmediatePropagation(); e.preventDefault(); panning = { x: e.clientX, y: e.clientY }; layer.setPointerCapture(e.pointerId); } }, true);
    layer.addEventListener("pointermove", (e) => { if (!panning) return; const r = frame.getBoundingClientRect(), k = size.w / (r.width || 1); view0 = panBy(view0, (e.clientX - panning.x) * k, (e.clientY - panning.y) * k, size); panning = { x: e.clientX, y: e.clientY }; applyView(); }, true);
    layer.addEventListener("pointerup", () => { panning = null; }, true);
    layer.addEventListener("keydown", (e) => { if (e.key === " ") { spaceDown = true; e.preventDefault(); } }); layer.addEventListener("keyup", (e) => { if (e.key === " ") spaceDown = false; });
    applyView();
  }
  const showLoupe = (e) => {
    if (!loupe) return; const st = binder.state(); if (!st.drag?.active || st.drag.mode === "empty" || !pic.width) { loupe.hide(); return; }
    const r = layer.getBoundingClientRect(), x = ((e.clientX - r.left) / (r.width || 1)) * size.w, y = ((e.clientY - r.top) / (r.height || 1)) * size.h, d = pic.width / (size.w || 1), b = items[st.drag.id]?.box;
    loupe.show(pic, x * d, y * d, b ? [{ axis: "x", at: b.x * d }, { axis: "x", at: (b.x + b.w) * d }, { axis: "y", at: b.y * d }, { axis: "y", at: (b.y + b.h) * d }] : []);
  };
  layer.addEventListener("keydown", (e) => {
    const k = e.key, mod = e.ctrlKey || e.metaKey;
    if (o.zoom && !mod && (k === "+" || k === "=" || k === "-" || k === "_" || k === "0")) { e.preventDefault(); const c = { x: size.w / 2, y: size.h / 2 }; view0 = k === "0" ? initialView() : zoomAt(view0, k === "-" || k === "_" ? 0.8 : 1.25, c.x, c.y, size); applyView(); refresh(); }
    else if (k === "?") { e.preventDefault(); toggleHelp(); } else if (k === "Escape" && !help.hidden) help.hidden = true;
    else if (mod && (k === "d" || k === "D")) { e.preventDefault(); o.apply({ type: "duplicate", ids: sel }); }
    else if (mod && (k === "a" || k === "A")) { e.preventDefault(); const ids = Object.keys(items).filter((i) => !items[i].locked); binder.select(ids); sel = ids; o.apply({ type: "select", ids }); refresh(); }
    else if (k === "Enter" && sel.length) { e.preventDefault(); o.apply({ type: "edit", ids: sel }); }
  });
  layer.addEventListener("dblclick", (e) => { if (o.zoom && !/** @type {HTMLElement} */ (e.target).closest("[data-item]")) { view0 = initialView(); applyView(); refresh(); } });
  const menu = document.createElement("div"); menu.className = "ui-canvas__menu"; menu.hidden = true; menu.setAttribute("role", "menu"); frame.append(menu);
  const closeMenu = () => { menu.hidden = true; };
  layer.addEventListener("contextmenu", (e) => {
    const t = /** @type {HTMLElement} */ (e.target).closest("[data-item]"); if (!t || !o.menu) return; e.preventDefault();
    const id = t.getAttribute("data-item") || ""; if (!sel.includes(id)) { binder.select([id]); sel = [id]; o.apply({ type: "select", ids: [id] }); refresh(); }
    const r = frame.getBoundingClientRect(); menu.hidden = false; menu.style.left = e.clientX - r.left + "px"; menu.style.top = e.clientY - r.top + "px";
    render(html`${o.menu(id).map((m) => html`<button type="button" role="menuitem" class="btn btn--sm" @click=${() => { closeMenu(); m.run(); }}>${m.label}</button>`)}`, menu); /** @type {HTMLElement} */ (menu.querySelector("button"))?.focus();
  });
  menu.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeMenu(); layer.focus(); } }); document.addEventListener("pointerdown", (e) => { if (!menu.contains(/** @type {Node} */ (e.target))) closeMenu(); });
  layer.addEventListener("pointermove", showLoupe); layer.addEventListener("pointerup", () => loupe?.hide()); layer.addEventListener("pointercancel", () => loupe?.hide());
  const binder = bindCanvasSelect(layer, {
    box: (id) => items[id]?.box ?? null, bounds: () => size, toUnits, ids: () => Object.keys(items).filter((i) => !items[i].locked), anchor: o.anchor, snap: () => o.snap ?? 6, min: 8,
    apply: (fx) => { if (fx.type === "select") { sel = fx.ids; refresh(); } if (fx.type === "marquee") marq = fx.rect;
      if (fx.type === "set") { guides = fx.guides || []; const b = Object.values(fx.boxes)[0]; if (b) { readout.hidden = false; readout.textContent = pct(b) + gaps(b); } } if (fx.type === "commit" || fx.type === "cancel") { guides = []; readout.hidden = true; const b = Object.values(fx.after || fx.boxes || {})[0]; if (b) live.textContent = (fx.type === "cancel" ? "Cancelled. " : "") + pct(b); } o.apply(fx); refresh(); },
  });
  return {
    frame, refresh, size: () => size, selected: () => sel,
    select(ids) { sel = ids; binder.select(ids); refresh(); },
    destroy() { cancelAnimationFrame(raf); cancelAnimationFrame(q); io.disconnect(); binder.destroy(); af.destroy(); },
  };
}
