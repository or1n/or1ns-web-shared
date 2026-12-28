// The one backup rule for every store: before the first change of a day, a dated copy of what was there goes to backups/ next
// to the file (<name>-YYYY-MM-DD.<ext>); the newest `keep` days stay. Call it before the write, on every write: later calls the
// same day do nothing, and a missing file is nothing to keep. A failed copy throws, so the change is not made without it.
//   backupDaily(join(dir, "tasks.json"));                  // files (JSON and the like)
//   backupDatabaseDaily(db, join(dir, "health.db"));       // SQLite: a consistent copy, also with a write-ahead log
import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import { basename, dirname, extname, join } from "node:path";

export const KEEP_DAYS = 30;

/** Where today's copy of `file` goes. The day is UTC, as in the file's own time stamps. */
function target(file, now) {
  const ext = extname(file), name = basename(file, ext), dir = join(dirname(file), "backups");
  return { dir, name, ext, copy: join(dir, `${name}-${now.toISOString().slice(0, 10)}${ext}`) };
}

/** Deletes the oldest dated copies of one file, keeping the newest `keep` days. Other files are never touched. */
export function pruneDaily(dir, name, ext = ".json", keep = KEEP_DAYS) {
  if (!existsSync(dir)) return;
  const dated = (f) => f.startsWith(`${name}-`) && f.endsWith(ext) && /^\d{4}-\d{2}-\d{2}$/.test(f.slice(name.length + 1, f.length - ext.length));
  const days = readdirSync(dir).filter(dated).sort();
  for (const old of days.slice(0, Math.max(0, days.length - keep))) rmSync(join(dir, old), { force: true });
}

function once(file, make, { keep = KEEP_DAYS, now = new Date() } = {}) {
  if (!existsSync(file)) return null;
  const { dir, name, ext, copy } = target(file, now);
  if (existsSync(copy)) return null;
  mkdirSync(dir, { recursive: true });
  const tmp = `${copy}.${process.pid}.tmp`;   // never half a copy under the dated name
  rmSync(tmp, { force: true });
  try { make(tmp); renameSync(tmp, copy); } finally { rmSync(tmp, { force: true }); }
  pruneDaily(dir, name, ext, keep);
  return copy;
}

/** Keeps today's copy of a file before it changes. Returns the copy made, or null when there was nothing to do.
 * @param {string} file @param {{ keep?: number, now?: Date }} [o] */
export const backupDaily = (file, o) => once(file, (tmp) => copyFileSync(file, tmp), o);

/** The same for an open node:sqlite database stored in `file`. Call it outside a transaction.
 * @param {import("node:sqlite").DatabaseSync} db @param {string} file @param {{ keep?: number, now?: Date }} [o] */
export const backupDatabaseDaily = (db, file, o) => once(file, (tmp) => db.prepare("VACUUM INTO ?").run(tmp), o);
