import { test } from "node:test";
import assert from "node:assert/strict";
import { percent, estimateRemainingMs, formatRemaining } from "./load-math.mjs";

test("percent is clamped and whole", () => {
  assert.equal(percent(1, 3), 33);
  assert.equal(percent(5, 3), 100);
  assert.equal(percent(1, 0), 0);
});

test("estimate uses the running average of finished steps", () => {
  assert.equal(estimateRemainingMs({ durations: [], done: 0, total: 4 }), null);
  assert.equal(estimateRemainingMs({ durations: [100, 300], done: 2, total: 5 }), 600);
  assert.equal(estimateRemainingMs({ durations: [100], done: 4, total: 4 }), 0);
  assert.equal(estimateRemainingMs({ durations: [NaN, 200], done: 1, total: 2 }), 200);
});

test("formatRemaining words", () => {
  assert.equal(formatRemaining(null), "estimating");
  assert.equal(formatRemaining(400), "under 1 s");
  assert.equal(formatRemaining(3200), "about 3 s");
  assert.equal(formatRemaining(65000), "about 1 min 5 s");
  assert.equal(formatRemaining(0), "done");
});
