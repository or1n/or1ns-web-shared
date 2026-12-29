import test from "node:test";
import assert from "node:assert/strict";
import { CHROME_PHRASES } from "./i18n-chrome.mjs";
import { compilePhrases } from "./i18n-phrases.mjs";
import { shellPairs } from "./i18n-shell.mjs";

const { translate } = compilePhrases(CHROME_PHRASES);
test("loader, theme, fold and view texts are Dutch", () => {
  assert.equal(translate("about 3 s"), "nog ongeveer 3 s");
  assert.equal(translate("estimating"), "tijd schatten");
  assert.equal(translate("Page ready"), "Pagina klaar");
  assert.equal(translate("Close Expenses"), "Expenses sluiten");
  assert.equal(translate("Switch to light mode (now dark)"), "Naar licht (nu donker)");
  assert.equal(translate("Menu: Left menu · sharp look · dark theme"), "Menu: Menu links · vorm scherp · thema donker");
});
test("an app's tooltip is translated with and without its name", () => {
  const nl = new Map(shellPairs());
  assert.equal(nl.get("Trip and event costs, split fairly"), "Reis- en evenementkosten, eerlijk verdeeld");
});
