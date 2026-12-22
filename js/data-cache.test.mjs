import { test } from "node:test";
import assert from "node:assert/strict";
import { createDataCache, memoryStorage } from "./data-cache.mjs";

const mk = (o = {}) => { const t = { n: 1000 }; const c = createDataCache({ storage: memoryStorage(), now: () => t.n, ...o }); return { c, t }; };

test("first call fetches and stores; second returns the cached copy without fetching", async () => {
  const { c } = mk(); let calls = 0;
  const f = async () => { calls++; return { a: 1 }; };
  assert.deepEqual(await c.cached("k", f, { version: "1", ttl: 1000 }), { a: 1 });
  assert.deepEqual(await c.cached("k", f, { version: "1", ttl: 1000 }), { a: 1 });
  assert.equal(calls, 1);
});

test("stale entry is returned at once and refreshed in the background (onFresh)", async () => {
  const { c, t } = mk(); let n = 0;
  const f = async () => ({ n: ++n });
  await c.cached("k", f, { ttl: 100 });
  t.n += 500;
  const fresh = new Promise((res) => c.cached("k", f, { ttl: 100, onFresh: res }).then((d) => assert.deepEqual(d, { n: 1 })));
  assert.deepEqual(await fresh, { n: 2 });
  assert.deepEqual((await c.get("k", { ttl: 100 }))?.data, { n: 2 });
});

test("a new version ignores the old shape", async () => {
  const { c } = mk();
  await c.cached("k", async () => "old", { version: "1", ttl: 1000 });
  assert.equal(await c.cached("k", async () => "new", { version: "2", ttl: 1000 }), "new");
});

test("an entry far past its ttl is dropped, not served", async () => {
  const { c, t } = mk();
  await c.set("k", 1, { ttl: 100 }); t.n += 100 * 7 + 1;
  assert.equal(await c.get("k", { ttl: 100 }), null);
});

test("size cap and entry cap drop the oldest first", async () => {
  const { c, t } = mk({ maxEntries: 2 });
  await c.set("a", 1); t.n++; await c.set("b", 2); t.n++; await c.set("c", 3);
  assert.equal(await c.get("a"), null); assert.ok(await c.get("b")); assert.ok(await c.get("c"));
  const small = mk({ maxBytes: 100 });
  assert.equal(await small.c.set("big", "x".repeat(80)), false, "one entry may take half the budget at most");
});

test("personal data is refused", async () => {
  const { c } = mk();
  await assert.rejects(() => c.set("k", 1, { personal: true }), /personal/);
  await assert.rejects(() => c.cached("k", async () => 1, { personal: true }), /personal/);
});

test("a failing refresh keeps the cached copy; concurrent calls share one fetch", async () => {
  const { c, t } = mk(); await c.set("k", "kept", { ttl: 10 }); t.n += 50;
  assert.equal(await c.cached("k", async () => { throw new Error("down"); }, { ttl: 10 }), "kept");
  let calls = 0; const f = async () => { calls++; await new Promise((r) => setTimeout(r, 5)); return 1; };
  await Promise.all([c.cached("z", f), c.cached("z", f)]); assert.equal(calls, 1);
});
