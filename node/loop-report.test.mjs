import test from "node:test";
import assert from "node:assert/strict";
import { loopSample, addSample } from "./loop-report.mjs";

test("loopSample turns nanoseconds into milliseconds", () => {
  const h = { percentile: (p) => (p === 99 ? 32_340_000 : 20_000_000), max: 70_000_000 };
  assert.deepEqual(loopSample(h), { p50_ms: 0, p99_ms: 12.34, max_ms: 50 });
});
test("addSample keeps 24 samples and the worst p99", () => {
  let doc = null;
  for (let i = 0; i < 30; i++) doc = addSample(doc, { p50_ms: 1, p99_ms: i === 5 ? 90 : 3, max_ms: 4 }, `t${i}`);
  assert.equal(doc.samples.length, 24);
  assert.equal(doc.worst_p99_ms, 90);
  assert.equal(doc.latest.at, "t29");
});
