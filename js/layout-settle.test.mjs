import test from "node:test";
import assert from "node:assert/strict";
import { settleLayout } from "./layout-settle.mjs";

test("settleLayout sets data-settled after the quiet time and returns an early finish", async () => {
  const attrs = new Set();
  const el = /** @type {any} */ ({ setAttribute: (k) => attrs.add(k) });
  globalThis.window = /** @type {any} */ (globalThis);
  const fin = settleLayout(el, { quietMs: 20, maxMs: 200, packedEvent: "" });
  assert.equal(attrs.has("data-settled"), false);
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(attrs.has("data-settled"), true);
  fin();
});

test("settleLayout with no element is a no-op", () => { assert.equal(typeof settleLayout(null), "function"); });

test("settleLayout waits for the bento-packed signal, then settles within the short quiet time", async () => {
  const attrs = new Set(), handlers = {};
  const el = /** @type {any} */ ({ setAttribute: (k) => attrs.add(k), addEventListener: (n, f) => { handlers[n] = f; }, removeEventListener: () => {}, classList: { contains: () => false } });
  globalThis.window = /** @type {any} */ (globalThis);
  const fin = settleLayout(el, { quietMs: 400, maxMs: 1000 });   // quietMs is capped at 150
  await new Promise((r) => setTimeout(r, 250));
  assert.equal(attrs.has("data-settled"), false, "no quiet clock before the first pack");
  handlers["bento-packed"]();
  await new Promise((r) => setTimeout(r, 220));
  assert.equal(attrs.has("data-settled"), true);
  fin();
});
