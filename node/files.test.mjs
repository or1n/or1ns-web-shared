import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeAtomic, readJsonFile, DamagedFileError } from "./files.mjs";
import { readVersioned } from "./versioned-json.mjs";

test("a damaged or unreadable file is never read as empty", async () => {
  const dir = mkdtempSync(join(tmpdir(), "files-")), f = join(dir, "s.json");
  assert.deepEqual(await readJsonFile(f, { n: 1 }), { n: 1 });
  assert.equal(readdirSync(dir).length, 0, "a missing file leaves nothing behind");
  writeFileSync(f, "{half");
  await assert.rejects(readJsonFile(f, { n: 1 }), DamagedFileError);
  assert.throws(() => readVersioned(f, { fallback: { n: 2 } }), DamagedFileError);
  assert.equal(readFileSync(f, "utf8"), "{half", "the damaged file stays where it is");
  assert.deepEqual(await readJsonFile(f, { n: 1 }, { damaged: "fallback" }), { n: 1 });
  assert.deepEqual(readVersioned(f, { fallback: { n: 2 }, damaged: "fallback" }), { n: 2 });
  // a path that cannot be read for another reason than "not there" (here: a folder) is an error too
  const d = join(dir, "folder.json");
  mkdirSync(d);
  await assert.rejects(readJsonFile(d, { n: 1 }), (e) => e.code !== "ENOENT");
  assert.throws(() => readVersioned(d), (e) => e.code !== "ENOENT");
  await writeAtomic(f, "{}");
  const kept = readdirSync(dir).find((n) => n.startsWith("s.json.corrupt-"));
  assert.equal(readFileSync(join(dir, kept), "utf8"), "{half");
  assert.equal(readFileSync(f, "utf8"), "{}");
});
