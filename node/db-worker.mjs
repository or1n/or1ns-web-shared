// C8: heavy read-only database work off the main thread. A job is a function exported by a module: `fn(db, ...args)` runs in a worker thread
// with its own read-only connection to the same file, and its (structured-cloneable) result comes back as a promise.
// At most `max` workers run at once (the rest wait in line), and a worker that runs past `timeoutMs` is terminated.
import { Worker } from "node:worker_threads";
import { pathToFileURL } from "node:url";

const ENTRY = new URL("./db-worker-entry.mjs", import.meta.url);

/** @param {{ max?: number, timeoutMs?: number }} [o] */
export function createDbWorkerPool({ max = 2, timeoutMs = 120000 } = {}) {
  let active = 0, done = 0, failed = 0, slowest = 0;
  /** @type {{ file: string, module: string, fn: string, args: any[], resolve: (v: any) => void, reject: (e: Error) => void }[]} */
  const queue = [];

  /** @param {{ file: string, module: string, fn: string, args: any[] }} job */
  function run(job) {
    return new Promise((resolve, reject) => {
      const t0 = performance.now();
      const w = new Worker(ENTRY, { workerData: { file: job.file, module: job.module, fn: job.fn, args: job.args } });
      let over = false;
      /** @param {(v: any) => void} f @param {any} v */
      const end = (f, v) => { if (over) return; over = true; clearTimeout(timer); void w.terminate(); slowest = Math.max(slowest, performance.now() - t0); f(v); };
      const timer = setTimeout(() => end(reject, new Error(`db worker timed out after ${timeoutMs} ms`)), timeoutMs);
      timer.unref();
      w.once("message", (m) => (m.ok ? end(resolve, m.value) : end(reject, new Error(m.error))));
      w.once("error", (e) => end(reject, e));
      w.once("exit", (c) => end(reject, new Error(`db worker exited with code ${c}`)));
    });
  }
  function next() {
    while (active < max && queue.length) {
      const j = /** @type {NonNullable<typeof queue[number]>} */ (queue.shift());
      active++;
      run(j).then((v) => { done++; j.resolve(v); }, (e) => { failed++; j.reject(e); }).finally(() => { active--; next(); });
    }
  }
  return {
    /** @param {{ file: string, module: string | URL, fn: string, args?: any[] }} job */
    run: (job) => new Promise((resolve, reject) => {
      const module = job.module instanceof URL ? job.module.href : /^file:/.test(job.module) ? job.module : pathToFileURL(job.module).href;
      queue.push({ file: job.file, module, fn: job.fn, args: job.args || [], resolve, reject });
      next();
    }),
    stats: () => ({ active, queued: queue.length, done, failed, slowest_ms: +slowest.toFixed(1) }),
  };
}
