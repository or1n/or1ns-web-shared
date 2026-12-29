// A collapsible section whose data loads on first open, or earlier in idle time (`prefetch: "idle"`), with a progress line inside it
// (what is loading, percentage, time left, retry on error). Open/closed has ONE source of truth: collapse.mjs (class is-collapsed on the section).
// If the data is already there (prefetch or cache) the section draws at once on open, with no progress flash.
//   lazySection({ section: POOL_PANEL, status, host, load: async ({ progress }) => { progress(0.3, "Reading items"); return items; },
//                 render: (items, host) => mountPool(items, host), prefetch: "idle", queue: pagePrefetch(), id: "scan-pool" });
// Returns { open(), refresh(), state(), destroy() }. `progressModel` and `createLazy` are pure (no DOM) and tested in node.
import { html, draw, nothing, sty } from "./view.mjs";
import { percent, remainingFromFraction, formatRemaining } from "./load-math.mjs";

/** The numbers and words of one progress line. @param {{ fraction: number, label: string, startedAt: number }} s @param {number} now */
export function progressModel(s, now) {
  const f = Math.max(0, Math.min(1, s.fraction || 0)), left = remainingFromFraction(Math.max(0, now - s.startedAt), f);
  return { pct: percent(f, 1), label: s.label || "Loading", left: f >= 1 ? "done" : left === null ? "estimating time left" : formatRemaining(left).replace(/^about /, "about ") + " left" };
}

/**
 * The state of one lazy load, no DOM. status: idle | loading | ready | error. One load at a time; the result is kept.
 * @template T @param {{ load: (ctx: { progress: (f: number, label?: string) => void, signal: AbortSignal }) => Promise<T>, now?: () => number, onChange?: () => void }} o
 */
export function createLazy({ load, now = () => Date.now(), onChange = () => {} }) {
  const s = { status: /** @type {"idle" | "loading" | "ready" | "error"} */ ("idle"), fraction: 0, label: "", startedAt: 0, data: /** @type {T | undefined} */ (undefined), error: "" };
  /** @type {Promise<T | undefined> | null} */ let flight = null, ctl = null;
  const ensure = () => {
    if (s.status === "ready") return Promise.resolve(s.data);
    if (flight) return flight;
    Object.assign(s, { status: "loading", fraction: 0, label: "", startedAt: now(), error: "" }); onChange();
    const mine = (ctl = new AbortController());
    const progress = (f, label) => { if (mine.signal.aborted) return; s.fraction = Math.max(s.fraction, Math.min(1, f)); if (label) s.label = label; onChange(); };
    flight = Promise.resolve().then(() => load({ progress, signal: mine.signal })).then((d) => { if (mine.signal.aborted) return undefined; Object.assign(s, { status: "ready", data: d, fraction: 1 }); return d; },
      (e) => { if (mine.signal.aborted) return undefined; Object.assign(s, { status: "error", error: String(e?.message || e || "error") }); return undefined; })
      .finally(() => { flight = null; onChange(); });
    return flight;
  };
  return {
    state: s, ensure,
    /** Throw the result away (the data changed): the next ensure() loads again. */
    reset() { ctl?.abort(); flight = null; Object.assign(s, { status: "idle", data: undefined, error: "", fraction: 0 }); onChange(); },
    abort() { ctl?.abort(); },
  };
}

/** The progress line, drawn into `el` (ui-progress component, see components-web-apps-shared.md). @param {HTMLElement} el @param {{ status: "idle" | "loading" | "ready" | "error", fraction: number, label: string, startedAt: number, error?: string, data?: any }} s @param {number} now @param {() => void} retry */
export function drawProgress(el, s, now, retry) {
  if (s.status === "error") { draw(html`<div class="ui-progress" role="alert"><p class="ui-progress__label">Could not load: ${s.error}</p><button type="button" class="btn" @click=${retry}>Try again</button></div>`, el); return; }
  const m = progressModel(s, now); if (s.status === "idle") m.label = "Waiting to load";
  draw(html`<div class="ui-progress" role="status" aria-live="polite"><div class="ui-progress__row"><span class="ui-progress__label">${m.label}</span><span class="ui-progress__pct">${m.pct}%</span></div>
    <div class="ui-progress__bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow=${m.pct} aria-label=${m.label}><span ${sty(`inline-size:${m.pct}%`)}></span></div>
    <p class="ui-progress__left small muted">${m.left}</p></div>`, el);
}

/**
 * @template T
 * @param {{ section: HTMLElement, status?: HTMLElement, host: HTMLElement, load: Parameters<typeof createLazy<T>>[0]["load"], render: (data: T, host: HTMLElement) => void,
 *   prefetch?: "idle" | "open", queue?: ReturnType<typeof import("./prefetch-queue.mjs").prefetchQueue>, id?: string }} o
 * prefetch "open" (default): load when the section is first opened. "idle": also load in the background after first paint (needs `queue`).
 */
export function lazySection({ section, status, host, load, render, prefetch = "open", queue, id = section.id || "section" }) {
  const stat = /** @type {HTMLElement} */ (status || host.insertAdjacentElement("beforebegin", Object.assign(document.createElement("div"), { className: "ui-lazy-status" })) || host);
  let rendered = false, tick = 0, dead = false;
  const collapsible = () => section.classList.contains("tile-surface") && !section.classList.contains("no-collapse");
  /** Open or closed. Once collapse.mjs has set the section up it owns the answer (class is-collapsed); before that (it runs on the next frame, so a hidden tab can wait) a section marked data-closed counts as closed and any other as open. */
  const isOpen = () => (collapsible() && section.dataset.collapsible !== "1" ? !section.hasAttribute("data-closed") : !section.classList.contains("is-collapsed"));
  const lz = createLazy({ load, onChange: () => paint() });
  function paint() {
    if (dead) return;
    const open = isOpen() === true, s = lz.state;
    if (s.status === "ready") {
      draw(nothing, stat); stat.hidden = true; clearInterval(tick); tick = 0;
      if (open && !rendered) { rendered = true; render(/** @type {T} */ (s.data), host); }   // drawn on first open, never into a closed section
      return;
    }
    stat.hidden = !open;   // a closed section shows nothing; a background load is silent until the section opens; an open one that waits for idle time says so
    if (!stat.hidden) { drawProgress(stat, s, Date.now(), () => { lz.reset(); go(); }); if (s.status === "loading" && !tick) tick = /** @type {any} */ (setInterval(() => paint(), 250)); else if (s.status !== "loading") { clearInterval(tick); tick = 0; } }
  }
  function go() { lz.ensure(); paint(); }
  const mo = new MutationObserver(() => { if (isOpen() === true) go(); else paint(); });
  mo.observe(section, { attributes: true, attributeFilter: ["class", "data-collapsible"] });
  if (isOpen() === true && !(prefetch === "idle" && queue)) go(); else paint();   // open at the start with idle prefetch: the queue starts it right after the first paint
  if (prefetch === "idle" && queue) queue.add("lazy:" + id, (signal) => { signal.addEventListener("abort", () => lz.abort()); return lz.ensure(); }).catch(() => {});
  return {
    open() { go(); },
    /** The data changed (gender, level...): load again and draw again (when open). */
    refresh() { rendered = false; lz.reset(); if (isOpen() === true) go(); },
    state: () => lz.state,
    destroy() { dead = true; mo.disconnect(); clearInterval(tick); lz.abort(); queue?.abort("lazy:" + id); },
  };
}

/**
 * Load data into a box that is already on the page (no collapse): shows the progress line (what, %, time left) at once, draws the result, or the error with a retry.
 * Use it where a block fetches after the page is drawn (history, a detail panel) so nothing is blank or stuck.
 *   loadInto(box, { load: async ({ progress }) => { progress(0.2, "Reading history"); return await hub(...); }, render: (d, el) => draw(view(d), el), empty: (d) => !d?.rows?.length, emptyView: () => emptyState({ what: "sales" }) });
 * Returns { reload(), destroy() }. @template T @param {HTMLElement} host
 * @param {{ load: Parameters<typeof createLazy<T>>[0]["load"], render: (data: T, host: HTMLElement) => void, empty?: (d: T) => boolean, emptyView?: () => any, label?: string }} o
 */
export function loadInto(host, { load, render, empty, emptyView, label = "Loading" }) {
  let tick = 0, dead = false, lz = /** @type {ReturnType<typeof createLazy<T>>} */ (/** @type {any} */ (null));
  const stop = () => { clearInterval(tick); tick = 0; };
  const paint = () => {
    if (dead) return; const s = lz.state;
    if (s.status === "ready") { stop(); if (empty && emptyView && empty(/** @type {T} */ (s.data))) draw(emptyView(), host); else render(/** @type {T} */ (s.data), host); return; }
    if (!s.label) s.label = label;
    drawProgress(host, s, Date.now(), () => { lz.reset(); run(); });
    if (s.status === "loading" && !tick) tick = /** @type {any} */ (setInterval(paint, 250)); else if (s.status !== "loading") stop();
  };
  const run = () => { lz = createLazy({ load, onChange: paint }); lz.ensure(); paint(); };
  run();
  return { reload() { lz.abort(); stop(); run(); }, destroy() { dead = true; stop(); lz.abort(); } };
}
