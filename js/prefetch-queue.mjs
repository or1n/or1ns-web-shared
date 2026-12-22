// Background prefetch: work for collapsed sections runs after first paint, one task at a time, in browser idle time, low priority.
// It pauses while the user is busy (pointer or key within `quietMs`), a task can be cancelled (it gets an AbortSignal), and `clear()` stops everything.
//   const q = prefetchQueue(); q.add("maps", (signal) => hub("/api/game/maps", { signal }));
// Pure scheduling: the idle scheduler and the clock are injected, so the tests run in node.

/** @param {{ idle?: (f: () => void) => any, cancelIdle?: (h: any) => void, now?: () => number, quietMs?: number }} [o] */
export function prefetchQueue({ idle, cancelIdle, now = () => Date.now(), quietMs = 1200 } = {}) {
  const hasRic = typeof requestIdleCallback === "function";
  const schedule = idle || (hasRic ? (f) => requestIdleCallback(f, { timeout: 4000 }) : (f) => setTimeout(f, 50));
  const unschedule = cancelIdle || (idle ? () => {} : hasRic ? (h) => cancelIdleCallback(h) : (h) => clearTimeout(h));
  /** @type {Array<{ id: string, run: (s: AbortSignal) => Promise<any>, ctl: AbortController, res: (v: any) => void, rej: (e: any) => void, promise: Promise<any> }>} */
  let jobs = [], running = null, handle = null, paused = false, lastTouch = -Infinity;
  const pump = () => {
    if (running || handle !== null || paused || !jobs.length) return;
    handle = schedule(() => {
      handle = null;
      if (paused || running || !jobs.length) return;
      if (now() - lastTouch < quietMs) { pump(); return; }   // the user is busy: try again at the next idle time
      const job = /** @type {NonNullable<typeof jobs[number]>} */ (jobs.shift()); running = job;
      Promise.resolve().then(() => job.run(job.ctl.signal)).then(job.res, job.rej).finally(() => { running = null; pump(); });
    });
  };
  return {
    /** Queue a task. The same id twice returns the first one's promise. Returns a promise of the result (rejects when cancelled). @template T @param {string} id @param {(signal: AbortSignal) => Promise<T>} run @returns {Promise<T>} */
    add(id, run) {
      const have = jobs.find((j) => j.id === id) || (running?.id === id ? running : null); if (have) return have.promise;
      /** @type {any} */ let res, rej; const promise = new Promise((a, b) => { res = a; rej = b; });
      promise.catch(() => {});   // a cancelled prefetch is not an error to report
      jobs.push({ id, run, ctl: new AbortController(), res, rej, promise }); pump(); return promise;
    },
    /** Cancel one task (queued or running). @param {string} id */
    abort(id) { const j = jobs.find((x) => x.id === id); if (j) { jobs = jobs.filter((x) => x !== j); j.ctl.abort(); j.rej(new DOMException("cancelled", "AbortError")); } else if (running?.id === id) running.ctl.abort(); },
    /** Cancel everything. */
    clear() { for (const j of jobs) { j.ctl.abort(); j.rej(new DOMException("cancelled", "AbortError")); } jobs = []; running?.ctl.abort(); if (handle !== null) { unschedule(handle); handle = null; } },
    pause() { paused = true; if (handle !== null) { unschedule(handle); handle = null; } },
    resume() { paused = false; pump(); },
    /** The user just did something: wait for quiet before the next task. */
    touch() { lastTouch = now(); },
    /** Pause-on-interaction for a page: any pointer or key counts as busy. @param {EventTarget} [target] @returns {() => void} stop */
    watchInput(target = typeof document !== "undefined" ? document : undefined) {
      if (!target) return () => {}; const on = () => { lastTouch = now(); };
      const ev = ["pointerdown", "keydown", "wheel", "touchstart"]; for (const e of ev) target.addEventListener(e, on, { passive: true });
      return () => { for (const e of ev) target.removeEventListener(e, on); };
    },
    get size() { return jobs.length + (running ? 1 : 0); },
  };
}

let page = null;
/** The page's one queue (starts watching input). */
export function pagePrefetch() { if (!page) { page = prefetchQueue(); page.watchInput(); } return page; }
