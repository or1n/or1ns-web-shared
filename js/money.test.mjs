import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCents, centsText, formatCents, signedCents } from "./money.mjs";

test("reads Dutch and plain amounts, refuses the rest", () => {
  assert.equal(parseCents("12,50"), 1250);
  assert.equal(parseCents("12.5"), 1250);
  assert.equal(parseCents("€ 1.234,05"), 123405);
  assert.equal(parseCents("1.234"), 123400);
  for (const bad of ["", "abc", "-1", "1,234", "1e3", null]) assert.equal(parseCents(bad), undefined);
});
test("shows cents back", () => {
  assert.equal(centsText(123450), "1234,50");
  assert.equal(centsText(""), "");
  assert.match(formatCents(123450, "nl-NL"), /1\.234,50/);
});
test("reads signed amounts from files", () => {
  assert.equal(signedCents("+1.234,56"), 123456);
  assert.equal(signedCents("-3,5"), -350);
  assert.equal(signedCents("12,00-"), -1200);
  assert.equal(signedCents("1.234,-"), 123400);
  assert.equal(signedCents("12,-"), 1200);
  assert.equal(signedCents("1234.56"), 123456);
  assert.equal(signedCents("-0,00"), 0);
  for (const bad of ["", "abc", "1.234", "1,234", null]) assert.equal(signedCents(bad), null);
});
