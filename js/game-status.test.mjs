import { test } from "node:test";
import assert from "node:assert/strict";
import { gameNotice } from "./game-status.mjs";

test("nothing to say when the game files are current and nothing was refused", () => {
  assert.equal(gameNotice(null), null);
  assert.equal(gameNotice({ update: { available: false }, refused: { count: 0, items: [] } }), null);
});
test("an update and refused items are both named, with a stable signature", () => {
  const st = { update: { available: true, reason: "the game files changed since the last extract" }, refused: { count: 2, items: [{ name: "Brand New Hat" }, { name: "Other" }] }, extract: { running: false } };
  const n = gameNotice(st);
  assert.match(n.text, /changed since the last extract/); assert.match(n.text, /2 names/);
  assert.deepEqual(n.list, ["Brand New Hat", "Other"]); assert.equal(gameNotice(st).sig, n.sig);
  assert.notEqual(gameNotice({ ...st, refused: { count: 1, items: [{ name: "Other" }] } }).sig, n.sig, "a new situation asks again");
});
test("no second question while an extract is running", () => {
  assert.equal(gameNotice({ update: { available: true, reason: "x" }, refused: { count: 0, items: [] }, extract: { running: true } }).extracting, true);
});
