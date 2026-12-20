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

import { createProgress } from "./load-math.mjs";

test("createProgress counts real steps, gives time left and the back-end line", () => {
  let t = 0;
  const p = createProgress(() => t);
  p.step("Reading buffs (0 of 4 requests)", 0, 4, "Hub: /api/buffs");
  t = 200; p.step("Reading buffs (1 of 4 requests)", 1, 4);
  const s = p.snapshot();
  assert.equal(s.pct, 25);
  assert.equal(s.leftMs, 600);
  assert.equal(s.backend, "Hub: /api/buffs");
  assert.match(s.text, /1 of 4/);
});

test("createProgress: fractions work until a count is given, then only change the text", () => {
  const p = createProgress(() => 0);
  p.fraction("Page ready", 0.35);
  assert.equal(p.snapshot().pct, 35);
  p.step("Asking the hub", 0, 3);
  p.fraction("Drawing", 0.9);
  const s = p.snapshot();
  assert.equal(s.pct, 0);
  assert.equal(s.text, "Drawing");
});

test("createProgress: failure shows 100 percent with the message; restart clears", () => {
  const p = createProgress(() => 0);
  p.step("x", 1, 2); p.fail("hub off");
  assert.equal(p.snapshot().text, "Failed: hub off");
  p.restart("Next"); assert.equal(p.snapshot().pct, 0);
});
