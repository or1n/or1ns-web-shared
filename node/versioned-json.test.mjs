import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { upgrade, readVersioned, writeVersioned } from "./versioned-json.mjs";

test("an old flat file is version 0 and is upgraded", () => {
  const r = upgrade({ a: 1 }, 2, { 0: (d) => ({ ...d, b: 2 }), 1: (d) => ({ ...d, c: 3 }) });
  assert.deepEqual(r.data, { a: 1, b: 2, c: 3 }); assert.equal(r.from, 0); assert.ok(r.changed);
});
test("a current file is left alone", () => {
  const r = upgrade({ schema: 1, data: { x: 1 } }, 1);
  assert.deepEqual(r.data, { x: 1 }); assert.equal(r.changed, false);
});
test("a newer file than the program refuses instead of losing data", () => assert.throws(() => upgrade({ schema: 5, data: {} }, 1), /update the program/));
test("write then read round-trips, missing file gives the fallback", async () => {
  const f = join(mkdtempSync(join(tmpdir(), "vj-")), "s.json");
  assert.deepEqual(readVersioned(f, { fallback: { none: true } }), { none: true });
  await writeVersioned(f, { k: "v" }, 1);
  assert.deepEqual(readVersioned(f, { schema: 1 }), { k: "v" });
});
