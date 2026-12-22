import test from "node:test";
import assert from "node:assert/strict";
import { settleLayout } from "./layout-settle.mjs";

test("settleLayout sets data-settled after the quiet time and returns an early finish", async () => {
  const attrs = new Set();
  const el = /** @type {any} */ ({ setAttribute: (k) => attrs.add(k) });
  globalThis.window = /** @type {any} */ (globalThis);
  const fin = settleLayout(el, { quietMs: 20, maxMs: 200 });
  assert.equal(attrs.has("data-settled"), false);
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(attrs.has("data-settled"), true);
  fin();
});

test("settleLayout with no element is a no-op", () => { assert.equal(typeof settleLayout(null), "function"); });
