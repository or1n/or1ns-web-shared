// Run several reads at once and report REAL progress: "Reading A, B (2 of 5)" with the fraction done/total, for loadInto / lazySection / a progress line.
// Reads that do not depend on each other run in parallel (never one after the other); an optional read that fails gives null instead of failing the whole load.
//   const [recipes, icons] = await readSteps([{ label: "recipes", run: () => get("/api/crafting") }, { label: "icons", run: () => get("/api/items?..."), optional: true }], progress);
// `progress(fraction, label)` is the callback of createLazy/loadInto; fractions stop at `cap` (default 0.9) so the draw step can finish the bar.

/** @template T @param {Array<{ label: string, run: () => Promise<T>, optional?: boolean }>} steps @param {(f: number, label?: string) => void} [progress] @param {{ cap?: number }} [o] @returns {Promise<T[]>} */
export async function readSteps(steps, progress = () => {}, { cap = 0.9 } = {}) {
  const n = steps.length, flying = new Set(steps.map((s) => s.label)); let done = 0;
  const say = () => progress(n ? (done / n) * cap : cap, flying.size ? `Reading ${[...flying].join(", ")} (${Math.min(done + 1, n)} of ${n})` : `Read ${n} of ${n}, drawing`);
  say();
  return Promise.all(steps.map(async (s) => {
    try { return await s.run(); }
    catch (e) { if (s.optional) return /** @type {any} */ (null); throw e; }
    finally { done++; flying.delete(s.label); say(); }
  }));
}
