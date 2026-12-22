import { test } from "node:test";
import assert from "node:assert/strict";
import { searchItems } from "./item-search.mjs";

test("searchItems asks the compact search index with an encoded query and a limit, and returns the hits", async () => {
  const real = globalThis.fetch; let asked = "";
  globalThis.fetch = async (u) => { asked = String(u); return new Response(JSON.stringify({ items: [{ id: 7, name: "Red Potion", category: "Use" }], total: 1 }), { status: 200 }); };
  try {
    const hits = await searchItems("red p&x " + Date.now(), 5);
    assert.match(asked, /\/api\/items\/search\?q=red%20p%26x%20\d+&limit=5$/);
    assert.deepEqual(hits, [{ id: 7, name: "Red Potion", category: "Use" }]);
  } finally { globalThis.fetch = real; }
});
