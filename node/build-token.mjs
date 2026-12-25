// A "build token" tells a page that the code it was loaded from has changed (a file was edited or the server
// restarted), so the page can refresh itself (shared/js/live-reload.mjs). No watchers: the newest modified time
// of the code files is read at most once per second.
import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";

const SKIP = new Set(["node_modules", "data", "assets", "logs", ".git", "tests", "cursors", "icons", "fonts", "raw"]);
const EXT = new Set([".html", ".css", ".js", ".mjs", ".json", ".svg"]);

async function newest(dir, depth = 0) {
  let max = 0;
  let entries = [];
  try { entries = await readdir(dir, { withFileTypes: true }); } catch { return 0; }
  for (const e of entries) {
    if (e.isDirectory()) {
      if (SKIP.has(e.name) || depth > 6) continue;
      max = Math.max(max, await newest(join(dir, e.name), depth + 1));
    } else if (EXT.has(e.name.slice(e.name.lastIndexOf(".")))) {
      try { max = Math.max(max, (await stat(join(dir, e.name))).mtimeMs); } catch { /* removed meanwhile */ }
    }
  }
  return max;
}

/** createBuildToken([dirs]) -> async () => "<server start>-<newest file time>" (cached for one second). */
export function createBuildToken(dirs) {
  const started = Date.now();
  let cached = null, at = 0, keep = 1000;
  return async function token() {
    if (cached && Date.now() - at < keep) return cached;
    const from = Date.now();
    const times = await Promise.all(dirs.map((d) => newest(d)));
    cached = `${started}-${Math.round(Math.max(...times))}`;
    at = Date.now();
    keep = Math.max(1000, Math.min(10_000, (at - from) * 20));   // a big tree is read less often, so watching it stays under 5 % of the time
    return cached;
  };
}
