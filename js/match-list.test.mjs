import assert from "node:assert/strict";
import { test } from "node:test";
import { confidence, matchList, paidLine, paidPct } from "./match-list.mjs";

test("a score becomes one of three levels and a share stays between 0 and 100", () => {
  assert.deepEqual([90, 75, 60, 10].map(confidence), ["high", "high", "medium", "low"]);
  assert.deepEqual([paidPct(5, 10), paidPct(20, 10), paidPct(-1, 10), paidPct(1, 0)], [50, 100, 0, 0]);
});
test("the parts build without a page", () => {
  assert.ok(matchList({ items: [], labels: { accept: "a", reject: "r", sure: (n) => String(n) }, onAccept() {}, onReject() {} }));
  assert.ok(paidLine({ label: "x", paid: 1, total: 2, text: "1 of 2" }));
});
