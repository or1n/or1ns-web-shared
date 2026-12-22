// A small pool of Web Workers (static file /shared/js/frame-worker.js) for CPU work on frames, so the page's main thread stays free.
// Size = cores minus headroom. Images are transferred (ImageBitmap / ArrayBuffer), not copied. Tasks: "grey" (crop, downscale, grey).
//   poolSize(cores, headroom)  -> number of workers (1..8)
//   createPool(size)           -> { run(task, payload, transfer), close(), size }
import { workerUrl } from "./worker-url.mjs";

export const poolSize = (/** @type {number} */ cores, headroom = 2) => Math.max(1, Math.min(8, (Math.floor(cores) || 2) - headroom));

export function createPool(size = poolSize(globalThis.navigator?.hardwareConcurrency ?? 4), WorkerCtor = globalThis.Worker) {
  const ws = Array.from({ length: size }, () => ({ w: new WorkerCtor(workerUrl("/shared/js/frame-worker.js"), { type: "module" }), busy: 0 }));
  const waiting = /** @type {Map<number, { res: (v: any) => void, rej: (e: any) => void }>} */ (new Map());
  let id = 0, closed = false;
  for (const s of ws) {
    s.w.onmessage = (/** @type {any} */ e) => { const p = waiting.get(e.data.id); if (!p) return; waiting.delete(e.data.id); s.busy--; e.data.error ? p.rej(new Error(e.data.error)) : p.res(e.data.result); };
    s.w.onerror = () => { for (const [k, p] of waiting) { p.rej(new Error("worker failed")); waiting.delete(k); } };
  }
  return {
    size,
    run(/** @type {string} */ task, /** @type {any} */ payload, /** @type {any[]} */ transfer = []) {
      if (closed) return Promise.reject(new Error("pool closed"));
      const s = ws.reduce((a, b) => (b.busy < a.busy ? b : a)); s.busy++;
      return new Promise((res, rej) => { const i = ++id; waiting.set(i, { res, rej }); s.w.postMessage({ id: i, task, payload }, transfer); });
    },
    close() { closed = true; for (const s of ws) s.w.terminate(); },
  };
}
