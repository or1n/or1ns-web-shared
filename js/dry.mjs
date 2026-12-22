// ?dry (browser checks: look and click, save nothing). Import it FIRST on a page: it turns storage writes and every non-GET fetch or beacon into no-ops.
export const isDry = (search) => new URLSearchParams(search).has("dry");
const READS = ["GET", "HEAD", "OPTIONS"];

/** Patches `env` (the window) so nothing is written. Returns false, and changes nothing, without ?dry. */
export function installDry(env) {
  if (!env?.location || !isDry(env.location.search)) return false;
  const proto = env.Storage?.prototype;
  if (proto) { proto.setItem = () => {}; proto.removeItem = () => {}; proto.clear = () => {}; }
  const real = env.fetch;
  if (real) env.fetch = (input, init) => (READS.includes(String(init?.method ?? input?.method ?? "GET").toUpperCase())
    ? real.call(env, input, init)
    : Promise.resolve(new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } })));
  if (env.navigator?.sendBeacon) env.navigator.sendBeacon = () => true;
  return true;
}
if (typeof window !== "undefined") installDry(window);
