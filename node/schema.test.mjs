import { test } from "node:test";
import assert from "node:assert/strict";
import { parseJsonSafe, check, s, pick } from "./schema.mjs";

test("parseJsonSafe drops prototype keys and refuses deep nesting", () => {
  const v = parseJsonSafe('{"__proto__":{"admin":true},"a":1}');
  assert.equal(/** @type {any} */ ({}).admin, undefined);
  assert.deepEqual(Object.keys(v), ["a"]);
  assert.throws(() => parseJsonSafe("[".repeat(40) + "]".repeat(40)), /deep/);
});

test("object keeps only listed fields and checks each", () => {
  const rule = s.object({ name: s.string({ max: 5 }), qty: s.int({ min: 0 }), note: s.optional(s.string()) });
  assert.deepEqual(check(rule, { name: " ab ", qty: "3", extra: "x" }), { ok: true, value: { name: "ab", qty: 3 } });
  assert.equal(check(rule, { name: "toolong", qty: 1 }).ok, false);
  assert.match(/** @type {any} */ (check(rule, { name: "a", qty: 1.5 })).error, /qty: must be a whole number/);
  assert.equal(check(rule, null).ok, false);
});

test("array, record, bool and oneOf", () => {
  assert.equal(check(s.array(s.int(), { max: 2 }), [1, 2, 3]).ok, false);
  assert.equal(check(s.record(s.any()), { "bad key!": 1 }).ok, false);
  assert.deepEqual(check(s.bool(), "1"), { ok: true, value: true });
  assert.equal(check(s.string({ oneOf: ["a", "b"] }), "c").ok, false);
});

test("pick sends only chosen fields", () => {
  assert.deepEqual(pick([{ id: 1, secret: "x", name: "n" }], ["id", "name"]), [{ id: 1, name: "n" }]);
});
