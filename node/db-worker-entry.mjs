// C8: runs inside a worker thread. Opens its own read-only connection to the same SQLite file (WAL lets it read while the main thread writes),
// imports the job module, calls `fn(db, ...args)` and posts the result back. See db-worker.mjs.
import { parentPort, workerData } from "node:worker_threads";
import { DatabaseSync } from "node:sqlite";

const { file, module, fn, args } = workerData;
let db = null;
try {
  db = new DatabaseSync(file, { readOnly: true });
  db.exec("PRAGMA busy_timeout = 5000");
  db.exec("PRAGMA query_only = ON");
  const mod = await import(module);
  const value = await mod[fn](db, ...(args || []));
  parentPort?.postMessage({ ok: true, value });
} catch (e) {
  parentPort?.postMessage({ ok: false, error: String(/** @type {any} */ (e)?.message || e) });
} finally {
  try { db?.close(); } catch { /* already closed */ }
}
