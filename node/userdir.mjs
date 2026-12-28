// Where each user's own data lives, and the optional copy to a server folder.
//
//   local first:  %LOCALAPPDATA%\<Suite>\<app>\      (MSClassicSuite, PersonalSuite). Nothing needs a server to keep your resume, plans, invoices,
//                 splits, character profile or portfolio. Override the root with the env var MSC_DATA_ROOT.
//   server copy:  shared/storage.json  { "mirror": { "enabled": false, "root": "C:\\Users\\you\\work-files\\userdata" } }
//                 When enabled, every app copies its folder to <root>\<Suite>\<app>\ about once a minute (only files that changed) and on request.
//                 Point root at a NAS share later (\\nas\share\userdata): nothing else changes.
// First start: files from the app's old folder (legacy) are COPIED in, never moved or deleted. Only the real default location is filled this
// way: a root set by MSC_DATA_ROOT or storage.json "local.root" (a test, a demo, a moved folder) starts empty, so it never receives real data.
import { existsSync, mkdirSync, cpSync, readFileSync, writeFileSync, statSync, readdirSync } from "node:fs";
import { join, dirname, basename, resolve, isAbsolute } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const CONF = join(HERE, "..", "storage.json");
const DEFAULT_MIRROR = join(HERE, "..", "..", "..", "userdata");   // work-files\userdata, next to the web-apps folder

// Where your data lives. For now this PC is also the server, so local and server are ONE folder: work-files/userdata (next to web-apps).
// Both functions still exist: change "local.root" in shared/storage.json to put local data elsewhere (for example %LOCALAPPDATA%), and turn the
// server copy on to mirror it to "mirror.root" (a NAS share later). MSC_DATA_ROOT overrides the local root.
const OLD_LOCAL = () => process.env.LOCALAPPDATA || join(homedir(), ".local", "share");
/** The root somebody chose (a test, a demo, a moved folder), or "" for the default one. */
function chosenRoot() {
  if (process.env.MSC_DATA_ROOT) return process.env.MSC_DATA_ROOT;
  try { const j = JSON.parse(readFileSync(CONF, "utf8")); if (j.local?.root) return j.local.root; } catch { /* default */ }
  return "";
}
export const readLocalRoot = () => chosenRoot() || DEFAULT_MIRROR;
export const suiteRoot = (suite) => join(readLocalRoot(), suite);

export function readStorageConfig() {
  let c = { mirror: { enabled: false, root: DEFAULT_MIRROR } };
  try { const j = JSON.parse(readFileSync(CONF, "utf8")); c = { ...c, ...j, mirror: { ...c.mirror, ...(j.mirror || {}) } }; } catch { /* defaults */ }
  return c;
}
export function writeStorageConfig(patch) {
  const c = readStorageConfig();
  const next = { ...c, mirror: { ...c.mirror, ...(patch.mirror || {}) } };
  if (typeof next.mirror.root !== "string" || !next.mirror.root.trim()) next.mirror.root = DEFAULT_MIRROR;
  writeFileSync(CONF, JSON.stringify(next, null, 2) + "\n");
  return next;
}

/** The folder for one app's user data (created). legacy: path(s) of the old location whose content is copied in once.
 * @param {{ suite: string, app: string, legacy?: string | string[] }} o */
export function userDataDir({ suite, app, legacy = [] }) {
  const dir = join(suiteRoot(suite), app);
  const fresh = !existsSync(dir);
  mkdirSync(dir, { recursive: true });
  if (!fresh || chosenRoot()) return dir;   // old data is only ever copied into the real default location
  // data kept in the earlier location (AppData) is copied into the new folder once
  const oldAppData = join(OLD_LOCAL(), suite, app);
  if (oldAppData !== dir && existsSync(oldAppData)) { try { cpSync(oldAppData, dir, { recursive: true, force: false, errorOnExist: false }); } catch { /* start empty */ } }
  for (const from of [].concat(legacy)) {
    try { if (existsSync(from)) { const dest = statSync(from).isDirectory() && basename(from) === "data" ? dir : join(dir, basename(from)); cpSync(from, dest, { recursive: true, force: false, errorOnExist: false }); } } catch { /* the app then starts empty */ }
  }
  return dir;
}

const newer = (a, b) => { try { return !existsSync(b) || statSync(a).mtimeMs > statSync(b).mtimeMs + 1; } catch { return false; } };
function copyChanged(from, to, counter) {
  mkdirSync(to, { recursive: true });
  for (const e of readdirSync(from, { withFileTypes: true })) {
    const a = join(from, e.name), b = join(to, e.name);
    if (e.isDirectory()) copyChanged(a, b, counter);
    else if (newer(a, b)) { cpSync(a, b, { force: true }); counter.n++; }
  }
}
/** Copy this app's folder to the server folder (changed files only). Returns { ok, copied, to } or { ok:false, error }. */
export function mirrorNow({ suite, app, dir }) {
  const c = readStorageConfig();
  if (!c.mirror.enabled) return { ok: false, error: "The server copy is off." };
  const to = join(c.mirror.root, suite, app), counter = { n: 0 };
  if (resolve(to) === resolve(dir)) return { ok: true, copied: 0, to, note: "local and server folder are the same: nothing to copy" };
  try { copyChanged(dir, to, counter); return { ok: true, copied: counter.n, to }; } catch (e) { return { ok: false, error: e.message }; }
}
/** Copy back from the server folder (files that are newer there), for a second PC or after a reinstall. */
export function pullNow({ suite, app, dir }) {
  const c = readStorageConfig(), from = join(c.mirror.root, suite, app), counter = { n: 0 };
  if (!existsSync(from)) return { ok: false, error: "Nothing saved on the server for this app yet." };
  try { copyChanged(from, dir, counter); return { ok: true, copied: counter.n, from }; } catch (e) { return { ok: false, error: e.message }; }
}
export function startMirror(opts, everyMs = 60000) {
  const t = setInterval(() => { if (readStorageConfig().mirror.enabled) mirrorNow(opts); }, everyMs); t.unref(); return t;
}

/** Routes every app gets: GET /api/storage (status), POST /api/storage { mirror: { enabled, root } }, POST /api/storage/sync, POST /api/storage/pull. Returns true when handled. */
export async function storageRoutes(req, res, path, opts, { send, readJson }) {
  if (!path.startsWith("/api/storage")) return false;
  const c = readStorageConfig();
  if (req.method === "GET" && path === "/api/storage") { send(res, 200, { suite: opts.suite, app: opts.app, local: opts.dir, mirror: c.mirror, serverFolder: join(c.mirror.root, opts.suite, opts.app) }); return true; }
  if (req.method === "POST" && path === "/api/storage") { const b = await readJson(req); if (b?.mirror?.root && !isAbsolute(String(b.mirror.root))) { send(res, 400, { error: "The server folder must be a full path." }); return true; } const n = writeStorageConfig({ mirror: { enabled: !!b?.mirror?.enabled, ...(b?.mirror?.root ? { root: String(b.mirror.root) } : {}) } }); if (n.mirror.enabled) mirrorNow(opts); send(res, 200, { mirror: n.mirror }); return true; }
  if (req.method === "POST" && path === "/api/storage/sync") { send(res, 200, mirrorNow(opts)); return true; }
  if (req.method === "POST" && path === "/api/storage/pull") { send(res, 200, pullNow(opts)); return true; }
  return false;
}
