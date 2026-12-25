import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeAtomic, readJsonFile } from "./files.mjs";
import { readVersioned } from "./versioned-json.mjs";

test("a broken JSON file is kept aside before the fallback is used", async () => {
  const dir = mkdtempSync(join(tmpdir(), "files-")), f = join(dir, "s.json");
  assert.deepEqual(await readJsonFile(f, { n: 1 }), { n: 1 });
  assert.equal(readdirSync(dir).length, 0, "a missing file leaves nothing behind");
  writeFileSync(f, "{half");
  assert.deepEqual(await readJsonFile(f, { n: 1 }), { n: 1 });
  assert.deepEqual(readVersioned(f, { fallback: { n: 2 } }), { n: 2 });
  await writeAtomic(f, "{}");
  const kept = readdirSync(dir).find((n) => n.startsWith("s.json.corrupt-"));
  assert.equal(readFileSync(join(dir, kept), "utf8"), "{half");
  assert.equal(readFileSync(f, "utf8"), "{}");
});
