// Background saving of a page's data: debounced, one save in flight, no edit lost, optional retry. No DOM.
//
//   import { createSaver, bindLeave, fitsKeepalive } from "/shared/js/saver.mjs";
//   const saver = createSaver({ send: ({ keepalive }) => post(data, keepalive), delay: 400, retry: { first: 1000, max: 30000 } });
//   saver.touch();                              // the data changed: save after `delay`
//   await saver.save();                         // save now; resolves 'ok' | 'conflict' | 'error' | 'big'
//   await saver.flush({ keepalive: true });     // send what is waiting; true when nothing is left unsaved
//
// `send(opts)` reads the newest data itself. It returns 'conflict', 'error' or 'big' (anything else is 'ok'), or throws
// (`classify` turns the error into one of those; by default status 409 is a conflict and 413 is too large).
//   error     stays unsaved; tried again when `retry` is set (ms, or { first, max } doubling)
//   big       stays unsaved; not tried again until the next edit or an explicit flush
//   conflict  waiting edits are dropped (the newer data wins) after `onConflict`; if that throws, it counts as an error.
//             With `stopOnConflict` nothing is ever sent again (the page is expected to reload).

export const KEEPALIVE_MAX = 60_000;   // the browser refuses keepalive bodies over 64 KiB
export const fitsKeepalive = (/** @type {string} */ body) => new TextEncoder().encode(body).length <= KEEPALIVE_MAX;

/** @typedef {'ok'|'conflict'|'error'|'big'} SaveResult */
/** @returns {SaveResult} */
const byStatus = (/** @type {any} */ e) => (e?.status === 409 ? "conflict" : e?.status === 413 ? "big" : "error");

/**
 * `eager`: edits made during a save are sent right after it instead of after another `delay`.
 * `onChange` runs at each edit; `onResult` after each send, with `fails` (errors in a row) and `pending` (still unsaved).
 * @param {{ send: (opts: any) => any, delay?: number, retry?: number | { first: number, max: number } | null, eager?: boolean,
 *   stopOnConflict?: boolean, onConflict?: (e: any) => any, onChange?: () => void,
 *   onResult?: (result: SaveResult, info: { error: any, fails: number, pending: boolean }) => void,
 *   classify?: (e: any) => SaveResult, setT?: (fn: () => void, ms: number) => any, clearT?: (id: any) => void }} o
 */
export function createSaver({ send, delay = 500, retry = null, eager = false, stopOnConflict = false, onConflict, onChange, onResult,
  classify = byStatus, setT = (fn, ms) => setTimeout(fn, ms), clearT = (id) => clearTimeout(id) }) {
  // edit numbers: the newest, the newest handed to send, the newest the server has
  let version = 0, sent = 0, saved = 0;
  let timer = null, fails = 0, inAir = false, asked = false, stopped = false, failed = false, opts = {};
  /** @type {Promise<void> | null} */
  let running = null;
  /** @type {{ version: number, done: (r: SaveResult) => void }[]} */
  let waiters = [];

  const waiting = () => !stopped && version > sent;
  const clean = () => !stopped && version === saved;
  const cancel = () => { if (timer !== null) clearT(timer); timer = null; };
  const later = (/** @type {number} */ ms) => { cancel(); timer = setT(() => { timer = null; flush(); }, ms); };
  const backoff = () => (typeof retry === "number" ? retry : Math.min(retry.max, retry.first * 2 ** (fails - 1)));

  async function drain() {
    let again = false;
    do {
      const v = version, o = opts;
      opts = {}; asked = false; sent = v; inAir = true;
      /** @type {SaveResult} */
      let result = "ok";
      let error = null;
      try {
        const r = await send(o);
        if (r === "conflict" || r === "error" || r === "big") result = r;
      } catch (e) { error = e; result = classify(e); }
      if (result === "conflict" && !stopOnConflict && onConflict) {
        try { await onConflict(error); } catch (e) { error = e; result = "error"; }
      }
      inAir = false;
      failed = result !== "ok";
      if (result === "ok") { saved = Math.max(saved, v); fails = 0; }
      else if (result === "conflict") { cancel(); saved = sent = version; fails = 0; stopped = stopOnConflict; }
      else { sent = saved; if (result === "error") fails++; }
      const answered = waiters.filter((w) => result === "conflict" || w.version <= v);
      waiters = waiters.filter((w) => !answered.includes(w));
      answered.forEach((w) => w.done(result));
      onResult?.(result, { error, fails, pending: !stopped && version > saved });
      again = waiting() && (asked || (eager && result === "ok")) && (result !== "big" || version > v);
      if (again) cancel();
      else if (result === "ok" && waiting()) later(delay);
      else if (result === "error" && retry !== null && waiting()) later(backoff());
    } while (again);
  }

  /** Sends what is waiting now (after the save that is running). Resolves true when nothing is left unsaved. */
  function flush(/** @type {any} */ o = undefined) {
    cancel();
    if (stopped) return Promise.resolve(false);
    if (o) opts = o;
    if (running) asked = true;
    else if (waiting()) running = drain().finally(() => { running = null; inAir = false; });
    return running ? running.then(clean) : Promise.resolve(clean());
  }
  const edit = () => { version++; onChange?.(); };

  return {
    /** The data changed. */
    touch() { if (stopped) return; edit(); later(delay); },
    /** The data changed and is sent now; resolves with the result of the send that carried it. */
    save(/** @type {any} */ o = undefined) {
      if (stopped) return Promise.resolve(/** @type {SaveResult} */ ("conflict"));
      edit();
      const result = new Promise((/** @type {(r: SaveResult) => void} */ done) => { waiters.push({ version, done }); });
      flush(o);
      return result;
    },
    flush,
    /** Edits that have not been handed to send. */
    get waiting() { return waiting(); },
    /** Edits the server does not have yet, the ones on their way included. */
    get unsaved() { return !stopped && (inAir || version !== saved); },
    get busy() { return inAir; },
    /** The last send did not work. */
    get failed() { return failed; },
    get stopped() { return stopped; },
  };
}

/**
 * Leaving the page: `leave` runs on pagehide; while `risk()` is true the browser asks first
 * (with `leaveWhenAsking`, `leave` also runs then).
 * @param {{ leave: () => void, risk: () => boolean, leaveWhenAsking?: boolean, target?: any }} o
 */
export function bindLeave({ leave, risk, leaveWhenAsking = false, target = globalThis }) {
  target.addEventListener("pagehide", () => { leave(); });
  target.addEventListener("beforeunload", (/** @type {any} */ e) => {
    if (!risk()) return;
    if (leaveWhenAsking) leave();
    e.preventDefault();
  });
}
