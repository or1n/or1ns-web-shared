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
