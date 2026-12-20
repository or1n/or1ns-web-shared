import { test } from "node:test";
import assert from "node:assert/strict";
import { loadHubFilters, saveHubFilters, mergeSaved } from "./saved-filters-hub.mjs";

const f = (n, v = 1) => ({ name: n, filter: { join: "all", rules: [{ stat: "luk", op: ">=", value: v }] } });
const fake = (status, body) => async () => ({ ok: status === 200, status, json: async () => body });
const U = (p) => p;

test("load returns the hub's list, and an empty list without the hub", async () => {
  assert.deepEqual(await loadHubFilters("default", { fetchFn: fake(200, { saved: [f("a")] }), url: U }), { saved: [f("a")], fromHub: true });
  assert.deepEqual(await loadHubFilters("default", { fetchFn: fake(500, {}), url: U }), { saved: [], fromHub: false });
  assert.deepEqual(await loadHubFilters("default", { fetchFn: async () => { throw new Error("off"); }, url: U }), { saved: [], fromHub: false });
});

test("save sends the cleaned list and keeps the page's list when the hub is off", async () => {
  let sent; const ok = async (u, o) => { sent = JSON.parse(o.body); return { ok: true, json: async () => ({ saved: sent.saved }) }; };
  const r = await saveHubFilters([f("a"), { name: "", filter: {} }, null], "me", { fetchFn: ok, url: U });
  assert.equal(sent.profile, "me"); assert.deepEqual(r.saved, [f("a")]); assert.equal(r.fromHub, true);
  assert.deepEqual(await saveHubFilters([f("a")], "me", { fetchFn: fake(400, {}), url: U }), { saved: [f("a")], fromHub: false });
});

test("merge keeps the first of a name", () => {
  assert.deepEqual(mergeSaved([f("a", 5)], [f("a", 1), f("b")]).map((s) => [s.name, s.filter.rules[0].value]), [["a", 5], ["b", 1]]);
});
