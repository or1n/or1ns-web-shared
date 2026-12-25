// The static import graph of an ES module entry, so a page can say <link rel="modulepreload"> for every module it will need and the
// browser fetches them in parallel instead of one import level at a time (the "module waterfall"). Computed at serve time from the
// files themselves (cached by their change stamp in asset-links.mjs), so the list can never go stale. Dynamic import() is not followed.
import { dirname, join, normalize } from "node:path";

const SPEC = /(?:^|[\n;}])\s*(?:import|export)\s*(?:[^'"();]*?(?<![\w$])from\s*)?(["'])([^"'\n]+)\1/g;
/** Module specifiers a source imports statically (import ... from "x", import "x", export ... from "x"). Pure. */
export function importSpecs(source) {
  const out = [];
  for (const m of String(source).matchAll(SPEC)) out.push(m[2]);
  return out;
}

/**
 * All modules reachable from the entries by static imports, in discovery (breadth-first) order, with the longest chain length.
 * @param {string[]} entries absolute file paths
 * @param {{ read: (file: string) => Promise<string|null>, resolve: (spec: string, fromFile: string) => string|null, limit?: number }} io
 * @returns {Promise<{ files: string[], depth: number }>} files excludes the entries themselves
 */
export async function moduleGraph(entries, { read, resolve, limit = 150 }) {
  const level = new Map(entries.map((e) => [e, 0]));
  const order = [];
  let queue = [...entries], depth = 0;
  while (queue.length && order.length < limit) {
    const next = [];
    for (const f of queue) {
      const src = await read(f);
      if (src == null) continue;
      for (const s of importSpecs(src)) {
        const t = resolve(s, f);
        if (!t || level.has(t)) continue;
        level.set(t, level.get(f) + 1); depth = Math.max(depth, level.get(t));
        order.push(t); next.push(t);
        if (order.length >= limit) break;
      }
    }
    queue = next;
  }
  return { files: order, depth };
}

/** Default resolver: "/shared/..." under sharedRoot, "./x" and "../x" next to the importing file; bare names and URLs are ignored. */
export function makeResolver(sharedRoot) {
  return (spec, from) => {
    if (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(spec)) return null;
    if (spec.startsWith("/shared/")) return normalize(join(sharedRoot, spec.slice(8).split("?")[0]));
    if (spec.startsWith(".")) return normalize(join(dirname(from), spec.split("?")[0]));
    return null;
  };
}
