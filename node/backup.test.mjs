import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { backupDaily, backupDatabaseDaily } from "./backup.mjs";

const day = (n) => new Date(Date.UTC(2020, 0, n, 12));
const temp = () => mkdtempSync(join(tmpdir(), "backup-"));

test("the first change of a day keeps what was there, later ones do not", () => {
  const dir = temp(), file = join(dir, "tasks.json");
  assert.equal(backupDaily(file, { now: day(1) }), null, "no file yet, nothing to keep");
  writeFileSync(file, "one");
  assert.ok(backupDaily(file, { now: day(1) }));
  writeFileSync(file, "two");
  assert.equal(backupDaily(file, { now: day(1) }), null);
  assert.equal(readFileSync(join(dir, "backups", "tasks-2020-01-01.json"), "utf8"), "one");
  rmSync(dir, { recursive: true, force: true });
});

test("only the newest days of that file are kept", () => {
  const dir = temp(), file = join(dir, "a.json");
  mkdirSync(join(dir, "backups"));
  writeFileSync(join(dir, "backups", "a-note.json"), "mine");
  writeFileSync(join(dir, "backups", "ab-2019-01-01.json"), "other store");
  writeFileSync(file, "x");
  for (let n = 1; n <= 4; n++) backupDaily(file, { now: day(n), keep: 2 });
  assert.deepEqual(readdirSync(join(dir, "backups")).sort(), ["a-2020-01-03.json", "a-2020-01-04.json", "a-note.json", "ab-2019-01-01.json"]);
  rmSync(dir, { recursive: true, force: true });
});

test("a database copy holds the rows that are still in the write-ahead log", () => {
  const dir = temp(), file = join(dir, "health.db");
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode=WAL; CREATE TABLE t(v TEXT); INSERT INTO t VALUES ('kept')");
  const copy = backupDatabaseDaily(db, file, { now: day(1) });
  db.exec("DELETE FROM t");
  assert.equal(backupDatabaseDaily(db, file, { now: day(1) }), null);
  db.close();
  const old = new DatabaseSync(copy, { readOnly: true });
  assert.equal(old.prepare("SELECT v FROM t").get().v, "kept");
  old.close();
  assert.deepEqual(readdirSync(join(dir, "backups")), ["health-2020-01-01.db"]);
  rmSync(dir, { recursive: true, force: true });
});
