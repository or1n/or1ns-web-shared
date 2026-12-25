import test from "node:test";
import assert from "node:assert/strict";
import { badge, fmt, sortRows } from "./kit.mjs";

test("badge escapes, sortRows sorts numbers and text", () => {
  assert.equal(badge("<x>"), '<span class="badge badge--muted">&lt;x&gt;</span>');
  assert.deepEqual([fmt(1234.567), fmt(null), fmt(NaN), fmt(5, 0)], ["1,234.57", "—", "—", "5"]);   // app-inventory imports it
  const rows = [{ n: 2, s: "b10" }, { n: 1, s: "b2" }];
  assert.deepEqual(sortRows(rows, { n: (r) => r.n }, { key: "n", dir: 1 }).map((r) => r.n), [1, 2]);
  assert.deepEqual(sortRows(rows, { s: (r) => r.s }, { key: "s", dir: -1 }).map((r) => r.s), ["b10", "b2"]);
  assert.equal(sortRows(rows, {}, null), rows);
});
