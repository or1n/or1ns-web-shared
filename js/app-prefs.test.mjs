// appPrefs: newest wins, one-time import, offline fallback. A fake localStorage and a fake hub.
import { test } from "node:test";
import assert from "node:assert/strict";
import { appPrefs } from "./app-prefs.mjs";

const fakeStorage = () => { const m = new Map(); globalThis.localStorage = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; return m; };
const fakeHub = (stored) => {
  const hub = { stored, puts: [], down: false };
  hub.fetch = async (u, o = {}) => {
    if (hub.down) throw new Error("offline");
    if (o.method === "PUT") { const b = JSON.parse(o.body); hub.puts.push(b); hub.stored = { doc: b.doc, updated_at: b.updated_at }; return { ok: true, status: 200, json: async () => ({ ok: true }) }; }
    return { ok: true, status: 200, json: async () => (hub.stored ? { ...hub.stored } : { doc: null, updated_at: null }) };
  };
  return hub;
};
const make = (hub, local) => { let doc = local; return { p: appPrefs({ app: "market", readLocal: () => doc, writeLocal: (d) => { doc = d; }, fetchFn: hub.fetch, debounceMs: 5 }), get: () => doc }; };

test("a local copy is imported once when the hub has nothing", async () => {
  fakeStorage(); const hub = fakeHub(null), a = make(hub, { x: 1 });
  assert.equal((await a.p.reconcile()).source, "local");
  assert.deepEqual(hub.stored.doc, { x: 1 });
  assert.equal((await a.p.reconcile()).source, "same");
});
test("a newer hub document replaces an older local one, and not the other way", async () => {
  const ls = fakeStorage(); ls.set("msc.prefs.at.default.market", "2026-01-01T00:00:00.000Z");
  const hub = fakeHub({ doc: { x: 9 }, updated_at: "2026-02-01T00:00:00.000Z" }), a = make(hub, { x: 1 });
  const r = await a.p.reconcile(); assert.equal(r.source, "hub"); assert.deepEqual(a.get(), { x: 9 });
  ls.set("msc.prefs.at.default.market", "2026-03-01T00:00:00.000Z");
  assert.equal((await a.p.reconcile()).source, "local"); assert.equal(hub.puts.length, 1);
});
test("save is debounced and offline keeps working", async () => {
  fakeStorage(); const hub = fakeHub(null), a = make(hub, { x: 1 });
  a.p.save({ x: 2 }); a.p.save({ x: 3 });
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(hub.puts.length, 1); assert.deepEqual(hub.puts[0].doc, { x: 3 });
  hub.down = true; assert.equal((await a.p.reconcile()).source, "offline");
});
