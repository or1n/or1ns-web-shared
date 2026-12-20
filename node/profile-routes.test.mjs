import test from "node:test";
import assert from "node:assert/strict";
import { profileRoutes } from "./profile-routes.mjs";
import { s } from "./schema.mjs";

function app(extra = {}) {
  const store = new Map([["main", { items: [1] }]]); const out = [];
  const send = (_res, status, body) => out.push({ status, body });
  const r = profileRoutes({ send, listProfiles: async () => [...store.keys()], defaultProfile: () => "main", profileOf: (u) => { const p = u.searchParams.get("profile") || "main"; if (!/^[a-z0-9-]+$/.test(p)) throw Object.assign(new Error("Bad profile name"), { status: 400 }); return p; },
    readData: async (p) => store.get(p) ?? { items: [] }, writeData: async (b, p) => { if (b.fail) throw Object.assign(new Error("Changed in another tab"), { status: 409 }); store.set(p, b); return { ok: true }; }, emptyProfile: () => ({ items: [] }),
    stateShape: s.object({ items: s.optional(s.any()), fail: s.optional(s.any()) }), ...extra });
  const call = async (method, path, body) => { out.length = 0; const text = body === undefined ? "" : JSON.stringify(body);
    await r.api({ method, url: path, headers: {}, bodyPromise: Promise.resolve(text) }, {}, new URL(path, "http://h")); return out[0]; };
  return { call, store, r };
}

test("profiles: list, create, refuse a bad or existing name", async () => {
  const { call, store } = app();
  assert.deepEqual((await call("GET", "/api/profiles")).body, { profiles: ["main"], default: "main" });
  assert.deepEqual((await call("POST", "/api/profiles", { name: " Jane Doe! " })).body, { ok: true, name: "jane-doe" });
  assert.ok(store.has("jane-doe"));
  assert.equal((await call("POST", "/api/profiles", { name: "jane doe" })).status, 409);
  assert.equal((await call("POST", "/api/profiles", { name: "!!!" })).status, 400);
});
test("state: read, save, nothing to save, errors keep their status", async () => {
  const { call, store } = app({ nothingToSave: (b) => !Array.isArray(b.items) });
  assert.deepEqual((await call("GET", "/api/state")).body, { items: [1] });
  assert.equal((await call("POST", "/api/state", { items: [2] })).status, 200);
  assert.deepEqual(store.get("main"), { items: [2] });
  assert.deepEqual((await call("POST", "/api/state", {})).body, { error: "Nothing to save" });
  await assert.rejects(call("GET", "/api/state?profile=BAD"), /Bad profile name/, "a bad profile name throws to the server's own catch (400 there)");
});
test("splitter style: a failed save answers with its status or 400", async () => {
  const { call } = app({ stateErrorStatus: 400 });
  assert.equal((await call("POST", "/api/state", { fail: true })).status, 409);
});
test("unknown path and method answer 404 with the app's text", async () => {
  const { call } = app({ notFound: "not found" });
  assert.deepEqual((await call("GET", "/api/other")).body, { error: "not found" });
  assert.equal((await call("DELETE", "/api/state")).status, 404);
});
test("a body that is not an object is refused", async () => {
  const { call } = app();
  assert.equal((await call("POST", "/api/state", [1])).status, 400);
});
