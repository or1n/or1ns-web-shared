// Used by the Start *.cmd files: wait until the suite answers /__health, then open the page (no "connection refused" on a cold start).
//   node open-when-up.mjs http://127.0.0.1:8780/planner/
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { defaultPort, suitePort } from "./suites.mjs";

/** True once the server behind `url` answers /__health; false after `timeoutMs`.
 * @param {string} url @param {{ timeoutMs?: number, everyMs?: number }} [o] */
export async function waitForUp(url, { timeoutMs = 120000, everyMs = 300 } = {}) {
  const health = new URL("/__health", url), end = Date.now() + timeoutMs;
  for (;;) {
    try { if ((await fetch(health, { signal: AbortSignal.timeout(2000) })).ok) return true; } catch { /* not listening yet */ }
    if (Date.now() >= end) return false;
    await new Promise((done) => setTimeout(done, everyMs));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const url = new URL(process.argv[2]);
  if (url.protocol !== "http:") throw new Error("only http addresses are opened");
  for (const n of ["msclassic", "personal", "monoframe"]) if (url.port === String(defaultPort(n))) { url.port = String(suitePort(n)); break; }   // the *.cmd files name the default
  if (await waitForUp(url.href)) spawn("explorer.exe", [url.href], { detached: true, stdio: "ignore" }).unref();
  else console.error(`The server did not answer; open ${url.href} yourself once it runs.`);
}
