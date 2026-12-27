import test from "node:test";
import assert from "node:assert/strict";
import { MARKET_TAX, afterTax } from "./market-tax.mjs";

test("a seller keeps 97% of a sale", () => {
  assert.equal(MARKET_TAX, 0.03);
  assert.equal(afterTax(1000000), 970000);
});
