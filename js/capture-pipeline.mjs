// Capture pipeline helpers for the shared game window: the capture constraints, the delivered-rate meter, the frame-source choice,
// and the monitor that feeds shared/js/perf-governor.mjs. Chrome sends a window frame only when the window changes (see docs/capture-pipeline-msclassic.md),
// so a still game gives few frames: the meter reports that instead of a fake rate.
//   captureConstraints()      -> getDisplayMedia video constraints (ideal 30, max 60, window's own size)
//   createRateMeter(span)     -> { mark(t), fps(t), count() } the delivered frame rate over the last span ms
//   chooseFrameSource(env)    -> "processor" | "rvfc" | "timer"
//   createLagProbe(...)       -> { sample(), take() } worst event-loop delay since the last take
//   observePressure(cb)       -> stop function (PressureObserver where it exists)
import { workerUrl } from "./worker-url.mjs";
export { workerUrl };

export const captureConstraints = () => ({ frameRate: { ideal: 30, max: 60 }, cursor: "never", displaySurface: "window" });

/** @param {number} [span] */
export function createRateMeter(span = 2000) {
  /** @type {number[]} */ let t = [];
  const trim = (/** @type {number} */ now) => { while (t.length && now - t[0] > span) t.shift(); };
  return {
    mark(/** @type {number} */ now) { t.push(now); trim(now); },
    fps(/** @type {number} */ now) { trim(now); return t.length ? (t.length * 1000) / span : 0; },
    count: () => t.length,
    sinceLast: (/** @type {number} */ now) => (t.length ? now - t[t.length - 1] : Infinity),
  };
}

/** @param {{ processor?: boolean, rvfc?: boolean }} env */
export const chooseFrameSource = (env) => (env.processor ? "processor" : env.rvfc ? "rvfc" : "timer");
export const detectEnv = (g = globalThis) => ({ processor: typeof (/** @type {any} */ (g)).MediaStreamTrackProcessor === "function", rvfc: typeof (/** @type {any} */ (g)).HTMLVideoElement?.prototype?.requestVideoFrameCallback === "function" });

/** Event-loop lag: a timer of `every` ms; the lateness is the lag. */
export function createLagProbe(every = 100, now = () => performance.now(), set = setInterval) {
  let last = now(), worst = 0;
  const id = set(() => { const n = now(); worst = Math.max(worst, n - last - every); last = n; }, every);
  return { take() { const w = Math.max(0, worst); worst = 0; return w; }, stop: () => clearInterval(/** @type {any} */ (id)) };
}

/** @param {(state: string) => void} cb @returns {() => void} */
export function observePressure(cb) {
  const PO = /** @type {any} */ (globalThis).PressureObserver;
  if (typeof PO !== "function") return () => {};
  let o = null;
  try { o = new PO((/** @type {any[]} */ r) => { const last = r[r.length - 1]; if (last) cb(last.state); }); Promise.resolve(o.observe("cpu", { sampleInterval: 1000 })).catch(() => {}); } catch { return () => {}; }
  return () => { try { o.disconnect(); } catch { /* ignore */ } };
}

/** Battery saver: low (< 20 %) and not charging. Null when the browser has no Battery API. */
export async function batterySaver() {
  try { const b = await (/** @type {any} */ (navigator)).getBattery?.(); return b ? !b.charging && b.level < 0.2 : false; } catch { return false; }
}
