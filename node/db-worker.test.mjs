import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createDbWorkerPool } from "./db-worker.mjs";

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), "dbw-"));
  const file = join(dir, "t.db");
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL; CREATE TABLE t (id INTEGER PRIMARY KEY, v INTEGER); BEGIN;");
  for (let i = 1; i <= 500; i++) db.exec(`INSERT INTO t (v) VALUES (${i * 3})`);
  db.exec("COMMIT");
  const jobs = join(dir, "jobs.mjs");
  writeFileSync(jobs, [
    "export const total = (db, k) => ({ sum: db.prepare('SELECT SUM(v) s FROM t').get().s * k });",
    "export const boom = () => { throw new Error('nope'); };",
    "export const spin = () => { const t = Date.now(); while (Date.now() - t < 5000); return 1; };",
    "export const write = (db) => db.exec('DELETE FROM t');",
  ].join("\n"));
  return { dir, file, db, jobs };
}

test("worker result equals the same function run inline (golden)", async () => {
  const f = fixture();
  try {
    const inline = { sum: f.db.prepare("SELECT SUM(v) s FROM t").get().s * 2 };
    const pool = createDbWorkerPool({ max: 2 });
    const viaWorker = await pool.run({ file: f.file, module: f.jobs, fn: "total", args: [2] });
    assert.deepEqual(viaWorker, inline);
    assert.equal(pool.stats().done, 1);
  } finally { f.db.close(); rmSync(f.dir, { recursive: true, force: true }); }
});

test("errors reject, the connection is read-only, a timeout terminates, concurrency is bounded", async () => {
  const f = fixture();
  try {
    const pool = createDbWorkerPool({ max: 1, timeoutMs: 800 });
    await assert.rejects(pool.run({ file: f.file, module: f.jobs, fn: "boom" }), /nope/);
    await assert.rejects(pool.run({ file: f.file, module: f.jobs, fn: "write" }));
    assert.equal(f.db.prepare("SELECT COUNT(*) n FROM t").get().n, 500);
    await assert.rejects(pool.run({ file: f.file, module: f.jobs, fn: "spin" }), /timed out/);
    const a = pool.run({ file: f.file, module: f.jobs, fn: "total", args: [1] }), b = pool.run({ file: f.file, module: f.jobs, fn: "total", args: [1] });
    assert.ok(pool.stats().active <= 1);
    await Promise.all([a, b]);
  } finally { f.db.close(); rmSync(f.dir, { recursive: true, force: true }); }
});
