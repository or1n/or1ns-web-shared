// DOM-free maths for the page loader (loader.mjs): percentage and estimated time left from the steps done so far.

/** Percent 0..100 (whole number) for done of total steps. Unknown total gives 0. */
export function percent(done, total) {
  if (!(total > 0)) return 0;
  return Math.max(0, Math.min(100, Math.round((done / total) * 100)));
}

/**
 * Milliseconds left, from the running average of completed step durations.
 * Returns null while nothing has finished (no basis for a guess) and 0 when all is done.
 * @param {{ durations: number[], done: number, total: number }} s
 */
export function estimateRemainingMs({ durations, done, total }) {
  if (!(total > 0)) return null;
  const left = Math.max(0, total - done);
  if (left === 0) return 0;
  const list = (durations || []).filter((d) => Number.isFinite(d) && d >= 0);
  if (!list.length) return null;
  const avg = list.reduce((a, b) => a + b, 0) / list.length;
  if (!(avg > 0)) return null;   // steps that finished instantly say nothing about the rest
  return Math.round(avg * left);
}

/** Short text for a time left: "about 3 s", "under 1 s", "about 1 min 5 s". Null gives "estimating". */
export function formatRemaining(ms) {
  if (ms === null || ms === undefined) return "estimating";
  if (ms <= 0) return "done";
  if (ms < 1000) return "under 1 s";
  const s = Math.round(ms / 1000);
  if (s < 60) return `about ${s} s`;
  const m = Math.floor(s / 60);
  return `about ${m} min ${s % 60} s`;
}

/**
 * The state behind the page loader, without any DOM: what is loading, steps done of total, the back-end line, time left.
 * Counts (`step(text, done, total)`) are real request/step counts; `fraction(text, 0..1)` is for stages that have no count.
 * Once a count is given, fractions only change the text, so the two never fight.
 * @param {() => number} [now]
 */
export function createProgress(now = () => performance.now()) {
  let text = "Loading", backend = "", done = 0, total = 0, counted = false, failed = "", last = now();
  /** @type {number[]} */ const durations = [];
  /** Move on: text, steps done, steps total, optional back-end line. @param {string} [msg] @param {number} [d] @param {number} [t] @param {string} [be] */
  function step(msg, d, t, be) {
    if (msg) text = msg;
    if (typeof be === "string") backend = be;
    if (typeof t === "number") { if (!counted && t > 0) { done = 0; durations.length = 0; last = now(); } counted = counted || t > 0; total = t; }
    if (typeof d === "number") {
      const gained = Math.max(0, d - done), at = now();
      for (let i = 0; i < gained; i++) durations.push((at - last) / gained);
      if (gained > 0) last = at;
      done = Math.min(d, total || d);
    }
  }
  return {
    step,
    /** @param {string} msg @param {number} f 0..1 */
    fraction(msg, f) { if (msg) text = msg; if (counted || typeof f !== "number") return; const d = Math.max(done, Math.round(Math.min(1, Math.max(0, f)) * 100)); const was = total; total = 100; if (!was) last = now(); step(undefined, d); },
    /** @param {string} be */ setBackend(be) { backend = be; },
    /** Reuse for the next stage of the same page: new text, counts start again. @param {string} msg */
    restart(msg) { text = msg; backend = ""; done = 0; total = 0; counted = false; failed = ""; durations.length = 0; last = now(); },
    /** @param {string} msg */ fail(msg) { failed = msg; },
    finish() { done = total || done; },
    snapshot() {
      const pct = failed ? 100 : percent(done, total);
      return { counted, text: failed ? `Failed: ${failed}` : text, backend, pct, done, total, failed, leftMs: failed ? null : estimateRemainingMs({ durations, done, total }) };
    },
  };
}

/**
 * Time left for work that reports a fraction 0..1 (no step durations): elapsed * (1 - f) / f. Null until there is a basis (under 3 % or no time passed).
 * @param {number} elapsedMs @param {number} fraction
 */
export function remainingFromFraction(elapsedMs, fraction) {
  if (!(fraction >= 0.03) || !(elapsedMs > 0)) return null;
  if (fraction >= 1) return 0;
  return Math.round((elapsedMs * (1 - fraction)) / fraction);
}
