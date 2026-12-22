// THE loader for every MSClassic page and app (and Personal / Monoframe where they load from the hub): one ring, the percentage,
// the time left, what is loading right now and what the back end is doing. Driven by real counts and steps, never by a timer.
// Styles: design/shell.css (.page-loader). The older `loading` object (loading.mjs) is a thin front for the same single loader.
//
//   import { startLoad } from "/shared/js/loader.mjs";
//   const load = startLoad({ label: "Loading catalog" });
//   load.step("Reading items and prices", 1, 7, "Hub: /api/items");   // what, steps done, steps total, back-end line
//   load.done();                                                        // or load.fail(err)
//
// There is only ever one loader on a page: asking for a second one reuses it with the new title. While it shows, the page is
// inert (frozen) and dimmed. Safety: removed by itself after `maxMs` (default 30 s) so a bug never traps the page.
import { html, render } from "./view.mjs";
import { createProgress, formatRemaining } from "./load-math.mjs";
import { adoptCss } from "./css-sheet.mjs";
import { LOADER_CSS } from "./loader-css.mjs";

const R = 34, C = 2 * Math.PI * R;
/** @type {ReturnType<typeof make> | null} */ let current = null;

/** @param {string} label @param {number} maxMs */
function make(label, maxMs) {
  adoptCss(LOADER_CSS, document, window, "page-loader");
  const root = document.documentElement;
  const host = document.createElement("div");
  host.className = "page-loader";
  host.setAttribute("role", "progressbar");
  host.setAttribute("aria-valuemin", "0");
  host.setAttribute("aria-valuemax", "100");
  const frozen = /** @type {HTMLElement[]} */ ([...document.body.children].filter((n) => n instanceof HTMLElement && !n.inert && !n.classList.contains("sprite-cursor")));
  for (const n of frozen) n.inert = true;
  root.setAttribute("data-page-loading", "");
  root.setAttribute("data-loading", "");
  document.body.append(host);
  const prog = createProgress();
  let title = label, closed = false, guardMs = maxMs;
  /** @type {ReturnType<typeof setTimeout>} */ let guard;

  const draw = () => {
    if (closed) return;
    const s = prog.snapshot();
    host.setAttribute("aria-label", title);
    host.setAttribute("aria-valuenow", String(s.pct));
    host.setAttribute("aria-valuetext", s.failed ? s.text : `${s.pct} percent, ${formatRemaining(s.leftMs)}. ${s.text}`);
    render(html`<div class="page-loader__box ${s.failed ? "is-failed" : ""}">
      <b class="page-loader__title">${title}</b>
      <div class="page-loader__ring" aria-hidden="true">
        <svg viewBox="0 0 80 80" width="132" height="132"><circle class="loading-track" cx="40" cy="40" r=${R}/><circle class="loading-fill" cx="40" cy="40" r=${R} stroke-dasharray=${C.toFixed(1)} stroke-dashoffset=${(C * (1 - s.pct / 100)).toFixed(1)} transform="rotate(-90 40 40)"/></svg>
        <span class="page-loader__pct">${s.pct}%</span>
      </div>
      <div class="page-loader__meta" aria-hidden="true"><span>${s.failed ? "failed" : formatRemaining(s.leftMs)}</span></div>
      <p class="page-loader__now" aria-live="polite">${s.text}</p>
      ${s.backend ? html`<p class="page-loader__backend">${s.backend}</p>` : ""}
    </div>`, host);
  };
  const close = () => {
    if (closed) return;
    closed = true; clearTimeout(guard);
    host.remove();
    try { performance.mark("app-ready"); } catch { /* old browser */ }   // startup time of every page: performance.getEntriesByName("app-ready")
    for (const n of frozen) n.inert = false;
    root.removeAttribute("data-page-loading");
    root.removeAttribute("data-loading");
    if (current === api) current = null;
  };
  const arm = () => { clearTimeout(guard); guard = setTimeout(close, guardMs); };
  const api = {
    /** What is loading, steps done of total, and what the back end is doing. @param {string} [msg] @param {number} [d] @param {number} [t] @param {string} [backend] */
    step(msg, d, t, backend) { if (closed) return; prog.step(msg, d, t, backend); draw(); },
    /** A stage with no count (0..1); ignored for the percentage once counts are in use. @param {string} msg @param {number} f */
    fraction(msg, f) { if (closed) return; prog.fraction(msg, f); draw(); },
    /** Count one promise as a step: the percentage moves when it settles. @template T @param {Promise<T>} p @param {string} what @param {string} [backend] @returns {Promise<T>} */
    track(p, what, backend) {
      const s0 = prog.snapshot();
      prog.step(what, s0.counted ? s0.done : 0, (s0.counted ? s0.total : 0) + 1, backend); draw();
      const fin = () => { const s = prog.snapshot(); prog.step(undefined, s.done + 1, s.total); draw(); };
      return Promise.resolve(p).then((v) => { fin(); return v; }, (e) => { fin(); throw e; });
    },
    /** Same loader, new title and fresh counts (the next stage of the page). @param {string} [newLabel] @param {number} [ms] */
    reuse(newLabel, ms) { if (closed) return; if (newLabel) title = newLabel; if (ms) guardMs = ms; prog.restart(newLabel || title); arm(); draw(); },
    done() { if (closed) return; prog.finish(); draw(); close(); },
    /** @param {unknown} err */
    fail(err) {
      if (closed) return;
      prog.fail(String(/** @type {{ message?: string }} */ (err)?.message || err || "error"));
      draw(); guardMs = 2500; arm();
      for (const n of frozen) n.inert = false;   // let the user act again at once
      root.removeAttribute("data-page-loading");
    },
    get active() { return !closed; },
  };
  arm(); draw();
  return api;
}

/** Start the page's loader, or reuse the one that is already showing. @param {{ label?: string, maxMs?: number }} [o] */
export function startLoad({ label = "Loading", maxMs = 30000 } = {}) {
  if (current?.active) { current.reuse(label, maxMs); return current; }
  current = make(label, maxMs);
  return current;
}

/** The loader that is showing now, if any. */
export function activeLoad() { return current?.active ? current : null; }
