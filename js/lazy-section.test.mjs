import { test } from "node:test";
import assert from "node:assert/strict";
import { createLazy, progressModel, loadInto } from "./lazy-section.mjs";
import { remainingFromFraction } from "./load-math.mjs";

test("progressModel: percent, label and time left from elapsed and progress", () => {
  assert.equal(progressModel({ fraction: 0.5, label: "Reading", startedAt: 0 }, 4000).pct, 50);
  assert.match(progressModel({ fraction: 0.5, label: "Reading", startedAt: 0 }, 4000).left, /4 s left/);
  assert.equal(progressModel({ fraction: 0, label: "", startedAt: 0 }, 100).left, "estimating time left");
  assert.equal(progressModel({ fraction: 1, label: "x", startedAt: 0 }, 100).left, "done");
  assert.equal(remainingFromFraction(1000, 0.01), null);
});

test("createLazy: loads once, reports progress, keeps the result", async () => {
  let calls = 0, t = 0; const seen = [];
  const lz = createLazy({ now: () => t, onChange: () => seen.push(lz.state.fraction), load: async ({ progress }) => { calls++; progress(0.4, "half"); progress(0.2); return [1, 2]; } });
  const [a, b] = await Promise.all([lz.ensure(), lz.ensure()]);
  assert.deepEqual(a, [1, 2]); assert.equal(a, b); assert.equal(calls, 1);
  assert.equal(lz.state.status, "ready"); assert.equal(lz.state.fraction, 1);
  assert.ok(seen.includes(0.4) && !seen.includes(0.2), "progress never moves backwards");
  await lz.ensure(); assert.equal(calls, 1);
});

test("createLazy: an error is shown and a reset retries", async () => {
  let n = 0; const lz = createLazy({ load: async () => { if (++n === 1) throw new Error("hub down"); return "ok"; } });
  await lz.ensure(); assert.equal(lz.state.status, "error"); assert.equal(lz.state.error, "hub down");
  lz.reset(); assert.equal(await lz.ensure(), "ok");
});

test("createLazy: abort drops the late result", async () => {
  let release; const lz = createLazy({ load: () => new Promise((r) => { release = r; }) });
  const p = lz.ensure(); await new Promise((r) => setImmediate(r)); lz.abort(); release("late"); await p;
  assert.notEqual(lz.state.status, "ready");
});

test("loadInto is exported and takes a host, load and render", () => { assert.equal(typeof loadInto, "function"); assert.equal(loadInto.length, 2); });
