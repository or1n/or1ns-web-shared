import test from "node:test";
import assert from "node:assert/strict";
import { dictProblems, unusedKeys } from "./i18n-check.mjs";
import { markupFindings, scanSource } from "./i18n-scan.mjs";
import { pairsOf } from "./i18n-app.mjs";

test("dictProblems: missing keys, placeholders, plural shape", () => {
  const ok = { en: { a: "Hi {name}", n: { one: "{n} item", other: "{n} items" } }, nl: { a: "Hoi {name}", n: { one: "{n} stuk", other: "{n} stuks" } } };
  assert.deepEqual(dictProblems(ok), []);
  const bad = { en: { a: "Hi {name}", b: "x", n: { one: "1", other: "{n}" } }, nl: { a: "Hoi {naam}", n: "veel" } };
  const p = dictProblems(bad).join("|");
  assert.match(p, /missing in nl: b/); assert.match(p, /placeholders differ: a/); assert.match(p, /plural shape differs: n/);
});
test("unusedKeys finds keys never drawn", () => assert.deepEqual(unusedKeys({ en: { a: "A", b: "B", c: "C" } }, ['x(tl("a"))', "html`<i data-i18n=\"c\">`"]), ["b"]));
test("scan finds English text and attributes in html templates, ignores t() calls and ids", () => {
  const src = 'const v = html`<button class="x" title="Add a task" data-id="${id}">Save it</button><p>${tl("k")}</p><span>${n}</span>`;\nel.textContent = "Saved now";\nconst ok = tl("saved");';
  const f = scanSource(src).map((x) => x.text);
  assert.deepEqual(f.sort(), ["Add a task", "Save it", "Saved now"].sort());
});
test("scan sees nested templates and not plain strings", () => {
  const f = scanSource('const a = html`<ul>${rows.map((r) => html`<li>Nothing yet</li>`)}</ul>`; const s = "Not shown";').map((x) => x.text);
  assert.deepEqual(f, ["Nothing yet"]);
});
test("markupFindings: expressions inside an attribute are not exact literals", () => {
  const f = markupFindings([{ text: '<a title="Edit ', start: 0 }, { text: '">x</a>', start: 20 }]);
  assert.ok(f.every((x) => x.kind !== "attr" || x.text.includes("\u0001")) || f.length === 0);
});
test("pairsOf: base language text to the other language, plurals left out", () => {
  const S = { en: { a: "Hello  world", n: { one: "1", other: "2" } }, nl: { a: "Hallo wereld", n: { one: "1", other: "2" } } };
  assert.deepEqual(pairsOf(S), { "Hello world": "Hallo wereld" });
  assert.deepEqual(pairsOf(S, "nl"), { "Hallo wereld": "Hello  world" });
});
