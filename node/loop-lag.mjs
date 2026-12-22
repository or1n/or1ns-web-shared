// Event-loop lag: how long the Node loop was blocked (sync DB call, big JSON.stringify). Shown on /ready for this PC.
import { monitorEventLoopDelay } from "node:perf_hooks";
/** @returns {{ summary: () => { p50_ms: number, p99_ms: number, max_ms: number }, reset: () => void, stop: () => void }} */
export function createLoopLag(resolution = 20) {
  const h = monitorEventLoopDelay({ resolution });
  h.enable();
  const ms = (ns) => Math.round((Number.isFinite(ns) ? ns : 0) / 1e4) / 100;
  return { summary: () => ({ p50_ms: ms(h.percentile(50)), p99_ms: ms(h.percentile(99)), max_ms: ms(h.max) }), reset: () => h.reset(), stop: () => h.disable() };
}
export const loopLag = createLoopLag();
