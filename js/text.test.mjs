import test from "node:test";
import assert from "node:assert/strict";
import { esc, ageText, shortAge, searchList, searchWords } from "./text.mjs";

const NOW = Date.parse("2026-01-10T00:00:00Z");
const back = (min) => new Date(NOW - min * 60000).toISOString();

test("esc escapes the five HTML characters and takes anything", () => {
  assert.equal(esc(`<a b="'&">`), "&lt;a b=&quot;&#39;&amp;&quot;&gt;");
  assert.equal(esc(null), "");
  assert.equal(esc(0), "0");
});
test("ageText: the words bento.ago and the source bar show", () => {
  assert.deepEqual([0, 1.4, 2, 89, 90, 2879, 2880].map((m) => ageText(back(m), NOW)), ["just now", "just now", "2 min ago", "89 min ago", "2 h ago", "48 h ago", "2 days ago"]);
  assert.equal(ageText("nonsense", NOW), null);
});
test("shortAge: the compact table cell form", () => {
  assert.deepEqual([30, 60, 47 * 60, 48 * 60].map((m) => shortAge(back(m), NOW)), ["30 min", "1 h", "47 h", "2 d"]);
  assert.equal(shortAge(undefined, NOW), "never");
});

test("search: every word, no case or accents, newest first, the total beside a short list", () => {
  const list = [{ id: 1, date: "2030-01-01", hay: ["Caf\u00e9 Example", "coffee"] }, { id: 2, date: "2030-02-01", hay: ["cafe", "tea"] }, { id: 3, hay: ["shop"] }];
  assert.deepEqual(searchList(list, searchWords(" CAFE "), 1), { total: 2, items: [{ id: 2, date: "2030-02-01" }] });
  assert.equal(searchList(list, searchWords("cafe coffee"), 10).total, 1);
  assert.equal(searchList(list, searchWords(""), 10).total, 0);
});
