import { test } from "node:test";
import assert from "node:assert/strict";
import { fetchHubNames } from "./hub-names.mjs";

test("asks once per profile; no hub means empty lists", async () => {
  const asked = [];
  const get = async (url) => { asked.push(url); return { ok: true, json: async () => ({ parties: ["Example Shop"], products: [], categories: [{ key: "groceries", nl: "Eten", en: "Food" }] }) }; };
  assert.deepEqual(await fetchHubNames("sam", { get }), { parties: ["Example Shop"], products: [], categories: { groceries: { nl: "Eten", en: "Food" } } });
  await fetchHubNames("sam", { get });
  assert.equal(asked.length, 1);
  assert.deepEqual(await fetchHubNames("kim", { get: async () => { throw new Error("off"); } }), { parties: [], products: [], categories: {} });
  assert.deepEqual(await fetchHubNames("lee", { get: async () => ({ ok: false }) }), { parties: [], products: [], categories: {} });
});
