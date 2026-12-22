import test from "node:test";
import assert from "node:assert/strict";
import { createLoopLag } from "./loop-lag.mjs";
test("a blocked loop shows up in max_ms", async () => {
  const l = createLoopLag(5);
  await new Promise((r) => setTimeout(r, 30));
  const end = Date.now() + 120; while (Date.now() < end) { /* block */ }
  await new Promise((r) => setTimeout(r, 30));
  assert.ok(l.summary().max_ms >= 80, JSON.stringify(l.summary()));
  l.stop();
});
