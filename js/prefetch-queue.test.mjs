import { test } from "node:test";
import assert from "node:assert/strict";
import { prefetchQueue } from "./prefetch-queue.mjs";

function rig(o = {}) {
  const cbs = []; const t = { n: 0 };
  const q = prefetchQueue({ idle: (f) => { cbs.push(f); return cbs.length; }, now: () => t.n, quietMs: 1000, ...o });
  const tick = () => new Promise((r) => setImmediate(r));
  const idle = async () => { await tick(); await tick(); const f = cbs.shift(); f?.(); await tick(); await tick(); };
  return { q, idle, t, cbs };
}

test("runs one task per idle slot, in order, never two at once", async () => {
  const { q, idle } = rig(); const log = []; let live = 0, max = 0;
  const job = (n) => async () => { live++; max = Math.max(max, live); log.push(n); await new Promise((r) => setImmediate(r)); live--; return n; };
  const a = q.add("a", job("a")), b = q.add("b", job("b"));
  await idle(); assert.equal(await a, "a"); await idle(); assert.equal(await b, "b");
  assert.deepEqual(log, ["a", "b"]); assert.equal(max, 1);
});

test("the same id twice is one task", async () => {
  const { q, idle } = rig(); let n = 0;
  const p1 = q.add("a", async () => ++n), p2 = q.add("a", async () => ++n);
  assert.equal(p1, p2); await idle(); await p1; assert.equal(n, 1);
});

test("waits while the user is busy, then runs", async () => {
  const { q, idle, t } = rig(); let ran = false;
  q.add("a", async () => { ran = true; }); q.touch();
  await idle(); assert.equal(ran, false);
  t.n += 2000; await idle(); assert.equal(ran, true);
});

test("pause stops scheduling; resume continues; abort cancels a queued task", async () => {
  const { q, idle, cbs } = rig(); let ran = 0;
  q.pause(); q.add("a", async () => { ran++; }); const b = q.add("b", async () => { ran++; });
  q.abort("b"); await assert.rejects(b, /cancelled/);
  q.resume(); await idle(); assert.equal(ran, 1); assert.equal(cbs.length, 0);
});

test("a running task gets an abort signal; clear stops the queue", async () => {
  const { q, idle } = rig(); let sig;
  q.add("a", (s) => { sig = s; return new Promise(() => {}); }); await idle();
  q.add("b", async () => 1); q.clear(); assert.equal(sig.aborted, true);
});
