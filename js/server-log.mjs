// Sends this page's errors to the suite log (/api/log on the same server), so they can be read in one place:
//   data/logs/<suite>-YYYY-MM-DD.jsonl   (GET /api/log?level=warn reads them back)
// Catches uncaught errors, rejected promises and console.error. Same message repeated is sent once a minute at most,
// and at most 30 lines per minute leave the page, so a loop that throws cannot flood the server.
// The shell imports this; a page without the shell can import it on its own:  import "/shared/js/server-log.mjs";
//   import { logToServer } from "/shared/js/server-log.mjs";  logToServer("warn", "price feed was empty", { kind: "data" });

/** The batching rules on their own (no browser needed), so they can be tested. */
export function createQueue({ now = () => Date.now(), perMinute = 30, repeatMs = 60_000 } = {}) {
  const seen = new Map();
  let list = [], windowStart = 0, sentInWindow = 0;
  return {
    /** @param {{level: string, msg: string, [k: string]: unknown}} e @returns {boolean} whether it was kept */
    add(e) {
      const t = now();
      if (t - windowStart > 60_000) { windowStart = t; sentInWindow = 0; }
      const key = `${e.level}|${e.msg}`;
      if (t - (seen.get(key) ?? -Infinity) < repeatMs || sentInWindow >= perMinute) return false;
      seen.set(key, t); sentInWindow++; list.push(e);
      if (seen.size > 500) seen.clear();
      return true;
    },
    take() { const out = list; list = []; return out; },
    get size() { return list.length; },
  };
}

const queue = createQueue();
// browser messages that are harmless and say nothing about our code
const NOISE = /ResizeObserver loop|Script error\.?$/;
/** @type {ReturnType<typeof setTimeout> | 0} */
let timer = 0;
const appId = () => document.documentElement.dataset.app || location.pathname.split("/")[1] || "";

function flush() {
  timer = 0;
  const entries = queue.take();
  if (!entries.length) return;
  fetch("/api/log", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ entries }), keepalive: true, credentials: "same-origin" }).catch(() => { /* server away: nothing more to do */ });
}

/** @param {"debug"|"info"|"warn"|"error"} level @param {unknown} msg @param {{stack?: string, kind?: string}} [extra] */
export function logToServer(level, msg, extra = {}) {
  const text = msg instanceof Error ? msg.message : String(msg ?? "");
  if (!text || NOISE.test(text)) return;
  const kept = queue.add({ level, msg: text.slice(0, 2000), app: appId(), page: location.pathname + location.search, stack: extra.stack || (msg instanceof Error ? msg.stack : undefined), kind: extra.kind });
  if (kept && !timer) timer = setTimeout(flush, level === "error" ? 500 : 3000);
}

const W = /** @type {any} */ (typeof window !== "undefined" ? window : null);
if (W && !W.__serverLog) {
  W.__serverLog = true;
  window.addEventListener("error", (ev) => logToServer("error", ev.message || "script error", { stack: ev.error?.stack || `${ev.filename}:${ev.lineno}:${ev.colno}`, kind: "uncaught" }));
  window.addEventListener("unhandledrejection", (ev) => logToServer("error", ev.reason instanceof Error ? ev.reason : `rejected: ${String(ev.reason)}`, { kind: "promise" }));
  // CSP refusals are worth knowing: they mean a page tried something the policy blocks
  document.addEventListener("securitypolicyviolation", (ev) => logToServer("warn", `CSP blocked ${ev.effectiveDirective}: ${ev.blockedURI || "inline"}`, { kind: "csp" }));
  const original = console.error.bind(console);
  console.error = (...a) => { original(...a); logToServer("error", a.map((x) => (x instanceof Error ? x.message : typeof x === "string" ? x : JSON.stringify(x))).join(" "), { stack: a.find((x) => x instanceof Error)?.stack, kind: "console" }); };
  addEventListener("pagehide", flush);
}
