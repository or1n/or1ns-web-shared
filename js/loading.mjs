// Page-level front for the one shared loader (loader.mjs). shell.mjs starts it as the page opens; apps may call `loading.step(text, 0..1)`
// for stages without a count and `loading.done()` once the first draw is finished. Counted progress goes through `startLoad` in loader.mjs.
//   loading.start("Starting…"); loading.step("Reading items", 0.4); loading.done();
import { startLoad, activeLoad } from "./loader.mjs";

export const loading = {
  /** @param {string} [label] */
  start(label = "Loading…") { const t = (document.title || "Loading").split(/\s[·|–-]\s/)[0]; startLoad({ label: t }).step(label); },
  /** @param {string} [label] @param {number} [to] 0..1 */
  step(label, to) { (activeLoad() || startLoad({ label: (document.title || "Loading").split(/\s[·|–-]\s/)[0] })).fraction(label || "", to ?? 0); },
  /** Count a task: the bar moves as the tracked tasks finish. @template T @param {Promise<T>} promise @param {string} [label] @returns {Promise<T>} */
  track(promise, label) { return (activeLoad() || startLoad()).track(promise, label || "Loading"); },
  done() { activeLoad()?.done(); },
  get active() { return !!activeLoad(); },
};
