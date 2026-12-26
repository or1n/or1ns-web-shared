import { test } from "node:test";
import assert from "node:assert/strict";
import { appI18n } from "./i18n-app.mjs";

test("forLang stays in its own language, whatever the page is", () => {
  const { t, forLang } = appI18n({ en: { paid: "Paid" }, nl: { paid: "Betaald" } });
  assert.equal(forLang("nl").t("paid"), "Betaald");
  assert.equal(forLang("nl").locale(), "nl-NL");
  assert.equal(t("paid"), "Paid");
});
