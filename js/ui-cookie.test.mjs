import test from "node:test";
import assert from "node:assert/strict";
import { decodeUi, encodeUi, setUiPref } from "./ui-cookie.mjs";
test("round trip keeps valid values only", () => {
  const s = encodeUi({ nav: "right", collapsed: "1", cursor: "2", font: "99", motion: "bad", evil: "x" });
  assert.deepEqual(decodeUi(s), { nav: "right", collapsed: "1", cursor: "2" });
  assert.ok(s.length < 100);
});
test("another version is ignored", () => assert.deepEqual(decodeUi("v=0&nav=left"), {}));
test("setUiPref merges into the cookie", () => {
  const doc = { cookie: "" };
  setUiPref("nav", "top", doc); const c1 = doc.cookie.split(";")[0];
  doc.cookie = c1; setUiPref("font", 18, doc);
  assert.deepEqual(decodeUi(decodeURIComponent(doc.cookie.split(";")[0].split("=")[1])), { nav: "top", font: "18" });
  assert.match(doc.cookie, /SameSite=Lax/);
});
