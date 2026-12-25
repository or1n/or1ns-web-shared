import { test } from "node:test";
import assert from "node:assert/strict";
import { createSaver, bindLeave, fitsKeepalive } from "./saver.mjs";

/** Timers that only run when the test says so. */
function clock() {
  const waits = [];
  let next = null, id = 0;
  return {
    waits,
    setT: (fn, ms) => { waits.push(ms); next = { fn, id: ++id }; return id; },
    clearT: (i) => { if (next?.id === i) next = null; },
    run: () => { const n = next; next = null; n?.fn(); },
    get set() { return next !== null; },
  };
}
/** A send that stays on its way until released. */
function held() {
  const calls = [];
  const send = (opts) => new Promise((ok, no) => { calls.push({ opts, ok, no }); });
  return { calls, send };
}
const tick = () => new Promise((r) => setImmediate(r));
const httpError = (status) => Object.assign(new Error("no"), { status });

test("edits are debounced into one save", async () => {
  const c = clock();
  let posts = 0;
  const s = createSaver({ ...c, delay: 250, send: async () => { posts++; } });
  s.touch(); s.touch(); s.touch();
  assert.equal(posts, 0);
  assert.ok(s.waiting && s.unsaved);
  c.run();
  await tick();
  assert.equal(posts, 1);
  assert.ok(!s.unsaved && !s.busy && !s.failed);
});

test("one save in flight; an edit made during it is sent afterwards", async () => {
  const c = clock(), h = held();
  const s = createSaver({ ...c, send: h.send });
  s.touch();
  const first = s.flush();
  s.touch();
  const second = s.flush({ keepalive: true });
  assert.equal(h.calls.length, 1);
  h.calls[0].ok();
  await tick();
  assert.equal(h.calls.length, 2);
  assert.deepEqual(h.calls[1].opts, { keepalive: true });
  assert.ok(s.unsaved);
  h.calls[1].ok();
  assert.deepEqual(await Promise.all([first, second]), [true, true]);
  assert.equal(s.unsaved, false);
});

test("an edit during a save waits for its delay, or goes at once when eager", async () => {
  for (const eager of [false, true]) {
    const c = clock(), h = held();
    const s = createSaver({ ...c, eager, send: h.send });
    s.touch();
    s.flush();
    s.touch();
    h.calls[0].ok();
    await tick();
    assert.equal(h.calls.length, eager ? 2 : 1);
    assert.equal(c.set, !eager);
    assert.ok(s.unsaved);
  }
});

test("save() answers each caller with the send that carried its edit", async () => {
  const h = held();
  const s = createSaver({ send: h.send });
  const all = [s.save(), s.save(), s.save()];
  h.calls[0].ok("error");
  await tick();
  assert.equal(h.calls.length, 2);
  h.calls[1].ok();
  assert.deepEqual(await Promise.all(all), ["error", "ok", "ok"]);
});

test("errors are retried with backoff and counted", async () => {
  const c = clock(), fails = [];
  let status = 500;
  const s = createSaver({ ...c, delay: 250, retry: { first: 1000, max: 3000 }, send: async () => { if (status) throw httpError(status); },
    onResult: (r, i) => fails.push(i.fails) });
  s.touch();
  for (let i = 0; i < 4; i++) { assert.equal(await s.flush(), false); assert.ok(s.waiting && s.failed); }
  assert.deepEqual(c.waits, [250, 1000, 2000, 3000, 3000]);
  status = 0;
  c.run();
  await tick();
  assert.deepEqual(fails, [1, 2, 3, 4, 0]);
  assert.equal(s.unsaved, false);
});

test("without retry an error only stays unsaved", async () => {
  const c = clock();
  const s = createSaver({ ...c, send: async () => "error" });
  s.touch();
  assert.equal(await s.flush(), false);
  assert.ok(s.unsaved && !c.set);
});

test("too large is not retried until the next edit", async () => {
  const c = clock(), h = held();
  const s = createSaver({ ...c, retry: 5000, send: h.send });
  s.touch();
  s.flush();
  s.flush();
  h.calls[0].no(httpError(413));
  await tick();
  assert.equal(h.calls.length, 1);
  assert.ok(s.unsaved && !c.set);
  s.touch();
  assert.ok(c.set);
});

test("a conflict drops what waits, after the newer data was read", async () => {
  const c = clock(), sent = [];
  let reloads = 0;
  const s = createSaver({ ...c, send: async () => { sent.push(1); return "conflict"; }, onConflict: async () => { reloads++; } });
  assert.deepEqual(await Promise.all([s.save(), s.save()]), ["conflict", "conflict"]);
  assert.equal(sent.length, 1);
  assert.equal(reloads, 1);
  assert.ok(!s.unsaved && !s.stopped && s.failed);
});

test("a conflict whose reload fails is an error and is retried", async () => {
  const c = clock();
  const s = createSaver({ ...c, retry: 5000, send: async () => { throw httpError(409); }, onConflict: async () => { throw new Error("offline"); } });
  s.touch();
  await s.flush();
  assert.ok(s.unsaved);
  assert.equal(c.waits.at(-1), 5000);
});

test("stopOnConflict never sends again", async () => {
  let posts = 0, changes = 0;
  const c = clock();
  const s = createSaver({ ...c, stopOnConflict: true, send: async () => { posts++; return "conflict"; }, onChange: () => changes++ });
  s.touch();
  assert.equal(await s.flush(), false);
  s.touch();
  assert.equal(await s.save(), "conflict");
  assert.equal(await s.flush(), false);
  assert.deepEqual([posts, changes, s.unsaved, s.stopped], [1, 1, false, true]);
});

test("leaving: sends on pagehide and asks only while there is a risk", () => {
  for (const leaveWhenAsking of [false, true]) {
    const on = {};
    let left = 0, asked = 0, risk = false;
    bindLeave({ target: { addEventListener: (n, f) => { on[n] = f; } }, leave: () => left++, risk: () => risk, leaveWhenAsking });
    const e = { preventDefault: () => asked++ };
    on.pagehide();
    on.beforeunload(e);
    assert.deepEqual([left, asked], [1, 0]);
    risk = true;
    on.beforeunload(e);
    assert.deepEqual([left, asked], [leaveWhenAsking ? 2 : 1, 1]);
  }
});

test("keepalive is only for small bodies, counted in bytes", () => {
  assert.ok(fitsKeepalive("a".repeat(1000)));
  assert.ok(!fitsKeepalive("é".repeat(31000)));
});
