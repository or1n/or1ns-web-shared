import test from "node:test";
import assert from "node:assert/strict";
import { MESOWATCH_CREDIT, creditHref, sourceCredit } from "./source-credit.mjs";

test("the MesoWatch credit names the delay and links the site", () => {
  assert.equal(MESOWATCH_CREDIT.name, "MesoWatch, 4-hour delayed");
  assert.equal(creditHref(MESOWATCH_CREDIT.url), "https://meso.watch/");
  assert.ok(sourceCredit(MESOWATCH_CREDIT).values.length);
});
test("only https addresses become links", () => {
  for (const bad of ["javascript:alert(1)", "http://meso.watch/", "", null, "https://x/ y"]) assert.equal(creditHref(bad), null);
});
