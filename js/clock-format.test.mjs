import { test } from "node:test";
import assert from "node:assert/strict";
import { formatClock, formatElapsed, patternOf, timeParts } from "./clock-format.mjs";

test("formats of the clock", () => {
  const p = { y: 2026, mo: 12, d: 27, wd: 0, h: 0, mi: 5, s: 9 };
  assert.equal(formatClock(p, {}), "00:05");
  assert.equal(formatClock(p, { hour12: true, seconds: true }), "12:05:09 AM");
  assert.equal(formatClock(p, { format: "weekday" }), "Sun 00:05");
  assert.equal(formatClock(p, { format: "date" }), "2026-12-27 00:05");
  assert.equal(patternOf({ format: "custom", pattern: "" }), "HH:mm");
  assert.equal(formatElapsed(3723000), "1:02:03");
  assert.equal(timeParts(new Date(Date.UTC(2026, 0, 3, 13, 40)), true).h, 13);
});
