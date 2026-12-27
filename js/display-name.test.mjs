import { test } from "node:test";
import assert from "node:assert/strict";
import { displayName, nameKey } from "./display-name.mjs";

test("the name of the language wins, then the glossary, then the name", () => {
  const made = { name: "Unit", nameNl: "Kastje", nameEn: "" };
  assert.equal(displayName(made, "nl-NL"), "Kastje");
  assert.equal(displayName(made, "en"), "Unit");
  assert.equal(displayName({ name: "Attic" }, "nl"), "Zolder");
  assert.equal(displayName({ name: "zolder 2" }, "en"), "Attic 2");
  assert.equal(displayName({ name: "Berging" }, "en"), "Storage");
  assert.equal(displayName({ name: "Berging" }, "nl"), "Berging");
  assert.equal(displayName({ name: "Studio" }, "nl"), "Studio");
  assert.equal(displayName(null, "en"), "");
  assert.deepEqual([nameKey("nl-BE"), nameKey("en-GB")], ["nameNl", "nameEn"]);
});
