import { test } from "node:test";
import assert from "node:assert/strict";
import { createQueue } from "./server-log.mjs";

test("same message is kept once a minute", () => {
  let t = 0;
  const q = createQueue({ now: () => t });
  assert.equal(q.add({ level: "error", msg: "x" }), true);
  assert.equal(q.add({ level: "error", msg: "x" }), false);
  t = 61_000;
  assert.equal(q.add({ level: "error", msg: "x" }), true);
  assert.equal(q.take().length, 2);
  assert.equal(q.size, 0);
});

test("at most perMinute lines leave per minute", () => {
  let t = 0;
  const q = createQueue({ now: () => t, perMinute: 3 });
  for (let i = 0; i < 10; i++) q.add({ level: "error", msg: `m${i}` });
  assert.equal(q.size, 3);
  t = 70_000;
  assert.equal(q.add({ level: "error", msg: "new" }), true);
});
