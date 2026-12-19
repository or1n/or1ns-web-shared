// The page loading screen, the same in every app: a 50% grey blurred veil over the page (so it looks inactive), a ring with the
// percentage in the middle, the step it is on, and the busy (coin) cursor. Started by shell.mjs as the page opens.
//   import { loading } from "/shared/js/loading.mjs";
//   loading.step("Reading items", 0.4);    // 0..1, the label shows under the ring
//   loading.done();                         // removes the veil (also removed by itself after 15 s, so a bug never traps the page)
// loading.track(promise, "Label") counts a task: the bar moves as the tracked tasks finish.
/** @type {ReturnType<typeof setTimeout> | 0} */ let timer = 0;
let gauge = null;
let started = 0, leftEl = null;
let el = null, ring = null, pctEl = null, labelEl = null, value = 0, shown = 0, raf = 0, tasks = 0, doneTasks = 0;
const C = 2 * Math.PI * 34;
import { html, render } from "./view.mjs";
import { formatRemaining } from "./load-math.mjs";
function ensure() {
  if (el) return;
  el = document.createElement("div"); el.className = "loading-veil"; el.setAttribute("role", "progressbar"); el.setAttribute("aria-label", "Loading"); el.setAttribute("aria-valuemin", "0"); el.setAttribute("aria-valuemax", "100");
  render(html`<div class="loading-box"><b class="loading-title">${(document.title || "Loading").split(/\s[·|–-]\s/)[0]}</b><div class="loading-ring"><svg viewBox="0 0 80 80" width="96" height="96" aria-hidden="true"><circle class="loading-track" cx="40" cy="40" r="34"/><circle class="loading-fill" cx="40" cy="40" r="34" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${C.toFixed(1)}" transform="rotate(-90 40 40)"/></svg><b class="loading-pct">0%</b></div><div class="ms-gauge loading-gauge" aria-hidden="true"><i></i></div><span class="loading-left">…</span><span class="loading-label">Loading…</span></div>`, el);
  started = performance.now();
  (document.body || document.documentElement).append(el);
  gauge = el.querySelector(".loading-gauge > i");
  ring = el.querySelector(".loading-fill"); pctEl = el.querySelector(".loading-pct"); labelEl = el.querySelector(".loading-label"); leftEl = el.querySelector(".loading-left");
  document.documentElement.setAttribute("data-loading", "");
  clearTimeout(timer); timer = setTimeout(() => loading.done(), 15000);
}
function paint() {
  if (!el || !ring) { raf = 0; return; }   // the veil was removed while a frame was still queued
  shown += (value - shown) * 0.25; if (Math.abs(value - shown) < 0.003) shown = value;
  ring.style.strokeDashoffset = String(C * (1 - shown)); const p = Math.round(shown * 100); pctEl.textContent = p + "%"; gauge?.style.setProperty("--p", String(p)); el.setAttribute("aria-valuenow", String(p));
  if (leftEl) { const el0 = performance.now() - started; leftEl.textContent = shown > 0.05 ? formatRemaining(el0 * (1 - shown) / shown) : "…"; }
  raf = shown === value ? 0 : (document.hidden ? (shown = value, 0) : requestAnimationFrame(paint));
}
export const loading = {
  start(label = "Loading…") { ensure(); value = shown = 0; labelEl.textContent = label; if (!raf) raf = requestAnimationFrame(paint); },
  step(label, to) { ensure(); if (label) labelEl.textContent = label; if (typeof to === "number") value = Math.max(value, Math.min(1, to)); if (!raf) raf = requestAnimationFrame(paint); },
  track(promise, label) { ensure(); tasks++; if (label) labelEl.textContent = label; const fin = () => { doneTasks++; loading.step(null, 0.1 + 0.85 * (doneTasks / tasks)); }; return Promise.resolve(promise).then((v) => { fin(); return v; }, (e) => { fin(); throw e; }); },
  done() {
    if (!el) return; clearTimeout(timer); value = 1; if (!raf) raf = requestAnimationFrame(paint);
    const gone = el; el = null; gone.classList.add("is-done");
    setTimeout(() => { gone.remove(); document.documentElement.removeAttribute("data-loading"); }, 260);
  },
  get active() { return !!el; },
};
