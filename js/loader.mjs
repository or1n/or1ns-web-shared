// Page / panel loading overlay with a MapleStory-style pixel bar, percentage, time left and a live line of what the back end is doing.
// Pages that never call it are unaffected. Styles: design/shell.css (.page-loader).
//
//   import { startLoad } from "/shared/js/loader.mjs";
//   const load = startLoad({ label: "Loading catalog" });
//   load.step("Reading items", 1, 7);   // text, steps done, steps total
//   load.done();                        // or load.fail(err)
//
// While it shows, the rest of the page is inert (frozen) and dimmed/blurred. Safety: removed by itself after `maxMs` (default 30 s).
import { html, render } from "./view.mjs";
import { loading as veil } from "./loading.mjs";
import { percent, estimateRemainingMs, formatRemaining } from "./load-math.mjs";

/** @param {{ label?: string, maxMs?: number }} [o] */
export function startLoad({ label = "Loading", maxMs = 30000 } = {}) {
  const root = document.documentElement;
  try { veil.done(); } catch { /* the older grey veil is replaced by this one: never two at once */ }
  const host = document.createElement("div");
  host.className = "page-loader";
  host.setAttribute("role", "progressbar");
  host.setAttribute("aria-label", label);
  host.setAttribute("aria-valuemin", "0");
  host.setAttribute("aria-valuemax", "100");
  const frozen = /** @type {HTMLElement[]} */ ([...document.body.children].filter((n) => n instanceof HTMLElement && !n.inert && !n.classList.contains("sprite-cursor") && !n.classList.contains("loading-veil")));
  for (const n of frozen) n.inert = true;
  root.setAttribute("data-page-loading", "");
  document.body.append(host);

  let text = label, done = 0, total = 0, last = performance.now(), closed = false, failed = "";
  /** @type {number[]} */ const durations = [];
  /** @type {ReturnType<typeof setTimeout>} */ let guard;

  const draw = () => {
    const pct = failed ? 100 : percent(done, total);
    const left = failed ? null : estimateRemainingMs({ durations, done, total });
    host.setAttribute("aria-valuenow", String(pct));
    host.setAttribute("aria-valuetext", failed ? `Failed: ${failed}` : `${pct} percent, ${formatRemaining(left)}`);
    render(html`<div class="page-loader__box ${failed ? "is-failed" : ""}">
      <b class="page-loader__title">${label}</b>
      <div class="page-loader__bar" aria-hidden="true"><i class="page-loader__fill" style="transform: scaleX(${pct / 100})"></i></div>
      <div class="page-loader__meta" aria-hidden="true"><span>${pct}%</span><span>${failed ? "failed" : formatRemaining(left)}</span></div>
      <p class="page-loader__now" aria-live="polite">${failed ? `Failed: ${failed}` : text}</p>
    </div>`, host);
  };
  const close = () => {
    if (closed) return;
    closed = true; clearTimeout(guard);
    host.remove();
    for (const n of frozen) n.inert = false;
    root.removeAttribute("data-page-loading");
  };
  guard = setTimeout(close, maxMs);
  draw();

  return {
    /** @param {string} [msg] @param {number} [doneCount] @param {number} [totalCount] */
    step(msg, doneCount, totalCount) {
      if (closed) return;
      if (msg) text = msg;
      if (typeof totalCount === "number") total = totalCount;
      if (typeof doneCount === "number") {
        const now = performance.now();
        const gained = Math.max(0, doneCount - done);
        if (gained > 0) for (let i = 0; i < gained; i++) durations.push((now - last) / gained);
        if (gained > 0) last = now;
        done = doneCount;
      }
      draw();
    },
    done() { if (closed) return; done = total || done; draw(); close(); },
    /** @param {unknown} err */
    fail(err) {
      if (closed) return;
      failed = String(/** @type {{ message?: string }} */ (err)?.message || err || "error");
      draw();
      clearTimeout(guard);
      guard = setTimeout(close, 2500);
      for (const n of frozen) n.inert = false;   // let the user act again at once
      root.removeAttribute("data-page-loading");
    },
    get active() { return !closed; },
  };
}
