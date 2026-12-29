import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { suiteCursor } from "./cursor.mjs";

test("only the MSClassic suite gets the game cursor", () => {
  assert.equal(suiteCursor("msclassic"), "maplestory");
  assert.equal(suiteCursor(undefined), "maplestory");
  assert.equal(suiteCursor("personal"), null);
  assert.equal(suiteCursor("monoframe"), null);
});

test("no personal page asks for a cursor theme", () => {
  for (const app of ["app-inventory", "bookkeeping", "finance", "home-inventory", "planner", "resume", "splitter", "invoices"]) {
    assert.doesNotMatch(readFileSync(new URL(`../../${app === "invoices" ? "mono-backoffice/apps" : "apps"}/${app}/index.html`, import.meta.url), "utf8"), /data-cursor/, app);
  }
});
