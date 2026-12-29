import test from "node:test";
import assert from "node:assert/strict";
import { bySentence, compilePhrases } from "./i18n-phrases.mjs";
import { literals, phrasesOfData, phrasesOfHtml, phrasesOfSource } from "./i18n-phrases-check.mjs";

const p = compilePhrases({ "Nothing here.": "Niets hier.", "{} days ago": "{} dagen geleden", "{} of {}": "{2} waarvan {1}", "Update available": "Update beschikbaar", "Status: {}": "Toestand: {}" });

test("exact phrases, parts in order or by number, and a part that is a phrase itself", () => {
  assert.equal(p.translate(" Nothing   here. "), "Niets hier.");
  assert.equal(p.translate("3 days ago"), "3 dagen geleden");
  assert.equal(p.translate("1 of 2"), "2 waarvan 1");
  assert.equal(p.translate("Status: Update available"), "Toestand: Update beschikbaar");
  assert.equal(p.translate("Unknown words"), null);
});

test("several sentences are translated one by one", () => {
  assert.equal(bySentence("Nothing here. Kept as is.", p.translate), "Niets hier. Kept as is.");
  assert.equal(bySentence("Kept. As is.", p.translate), null);
  assert.equal(bySentence("Nothing here.", p.translate), null);
});

test("readable text is found in code and data; a quote inside a regex does not start a string", () => {
  assert.deepEqual(literals('const a = /["]/.test(s); function f(s) { return /[",\\n]/.test(s) ? "Two words" : `has ${n} files`; }'), ["Two words", "has {} files"]);
  assert.ok(phrasesOfSource('toast("Saved the list")').includes("Saved the list"));
  assert.deepEqual(phrasesOfData({ a: { why: ["Not needed"] }, name: "Tool" }, ["why"]), ["Not needed"]);
});

test("a static page: text and attributes, without what a key already fills or code", () => {
  const page = '<p>Start it again <code>npm start</code> there.</p><button title="Check now" data-i18n="check">Check</button><input placeholder="Type a name"><script>var no = "shown";</script>';
  assert.deepEqual(phrasesOfHtml(page), ["Check now", "Type a name", "Start it again", "there."]);
});
