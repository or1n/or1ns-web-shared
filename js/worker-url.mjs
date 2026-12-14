// Trusted Types: the page's CSP only lets named policies turn strings into script URLs. This is the one policy for
// Web Workers ("app-worker", listed in the CSP in shared/node/guard.mjs). It accepts only a same-origin .js file,
// so a worker can never be started from another site or from data the page was given.
//
//   import { workerUrl } from "/shared/js/worker-url.mjs";
//   const w = new Worker(workerUrl("/hub/tick-worker.js"));

/** @type {any} */
let policy = null;

/**
 * @param {string} path same-origin path to a .js file, for example "/hub/tick-worker.js"
 * @param {string} [origin] the page's origin; only for tests
 * @returns {string | any} a TrustedScriptURL in a browser that enforces Trusted Types, otherwise the checked URL string
 */
export function workerUrl(path, origin = globalThis.location?.origin ?? "https://app.invalid") {
  const check = (/** @type {string} */ p) => {
    const u = new URL(p, origin);
    if (u.origin !== origin || !u.pathname.endsWith(".js")) throw new TypeError(`Worker URL not allowed: ${p}`);
    return u.href;
  };
  const tt = /** @type {any} */ (globalThis).trustedTypes;
  if (!tt?.createPolicy) return check(path);
  policy ??= tt.createPolicy("app-worker", { createScriptURL: check });
  return policy.createScriptURL(path);
}
