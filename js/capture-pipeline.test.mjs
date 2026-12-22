import { test } from "node:test";
import assert from "node:assert/strict";
import { captureConstraints, createRateMeter, chooseFrameSource, createLagProbe } from "./capture-pipeline.mjs";
import { poolSize, createPool } from "./frame-worker-pool.mjs";

test("constraints: ideal 30, max 60, window, no cursor", () => { const c = captureConstraints(); assert.deepEqual(c.frameRate, { ideal: 30, max: 60 }); assert.equal(c.displaySurface, "window"); });
test("rate meter: 20 frames in 2 s is 10 fps; old frames fall out; idle is 0", () => {
  const m = createRateMeter(2000); for (let t = 0; t < 2000; t += 100) m.mark(t);
  assert.equal(m.fps(1999), 10); assert.equal(m.fps(10_000), 0); assert.equal(m.sinceLast(10_000), Infinity);
});
test("frame source preference", () => { assert.equal(chooseFrameSource({ processor: true, rvfc: true }), "processor"); assert.equal(chooseFrameSource({ rvfc: true }), "rvfc"); assert.equal(chooseFrameSource({}), "timer"); });
test("lag probe reports lateness once", () => {
  let t = 0, fn = () => {}; const p = createLagProbe(100, () => t, (f) => { fn = f; return 1; });
  t = 100; fn(); t = 350; fn(); assert.equal(p.take(), 150); assert.equal(p.take(), 0);
});
test("pool size: cores minus headroom, 1..8", () => { assert.equal(poolSize(16), 8); assert.equal(poolSize(4), 2); assert.equal(poolSize(1), 1); assert.equal(poolSize(undefined), 1); });
test("pool: balances, resolves and rejects through a fake worker", async () => {
  class W { constructor() { W.n++; } postMessage(m) { setTimeout(() => this.onmessage({ data: m.task === "bad" ? { id: m.id, error: "x" } : { id: m.id, result: m.payload } }), 1); } terminate() { W.t++; } }
  W.n = 0; W.t = 0; const pool = createPool(3, /** @type {any} */ (W)); assert.equal(W.n, 3);
  assert.equal(await pool.run("grey", 7), 7); await assert.rejects(pool.run("bad", 1)); pool.close(); assert.equal(W.t, 3); await assert.rejects(pool.run("grey", 1));
});
