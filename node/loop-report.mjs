// B10: how long the event loop stalls. Every few minutes the p50, p99 and max delay go to the JSON log and to a small baseline file
// (`loop-baseline.json` in the log folder: the latest sample, the worst p99 seen and the last 24 samples), then the histogram resets.
import { writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** One sample in milliseconds from a perf_hooks histogram. The histogram measures the timer period too, so the sampling resolution is taken off: 0 means the loop was never late.
 * @param {{ percentile: (p: number) => number, max: number }} h @param {number} [resolutionMs] */
export const loopSample = (h, resolutionMs = 20) => { const late = (ns) => +Math.max(0, ns / 1e6 - resolutionMs).toFixed(2); return { p50_ms: late(h.percentile(50)), p99_ms: late(h.percentile(99)), max_ms: late(h.max) }; };

/** Add a sample to the baseline document (keeps the last 24, and the worst p99). @param {any} doc @param {ReturnType<typeof loopSample>} s @param {string} at */
export function addSample(doc, s, at) {
  const samples = [...(Array.isArray(doc?.samples) ? doc.samples : []), { at, ...s }].slice(-24);
  return { updated_at: at, worst_p99_ms: Math.max(Number(doc?.worst_p99_ms) || 0, s.p99_ms), latest: { at, ...s }, samples };
}

/** @param {{ histogram: any, log: { info: (m: string, d?: object) => void }, dir: string, name: string, everyMs?: number }} o */
export function startLoopReport({ histogram, log, dir, name, everyMs = 5 * 60 * 1000 }) {
  const file = join(dir, `loop-baseline-${name}.json`);
  const timer = setInterval(() => {
    const s = loopSample(histogram), at = new Date().toISOString();
    histogram.reset();
    log.info("event loop delay", { src: "loop", ...s });
    let doc = null; try { doc = JSON.parse(readFileSync(file, "utf8")); } catch { /* first sample */ }
    try { writeFileSync(file, JSON.stringify(addSample(doc, s, at), null, 1)); } catch { /* log folder not writable: the log line is enough */ }
  }, everyMs);
  timer.unref();
  return () => clearInterval(timer);
}
