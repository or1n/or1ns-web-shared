import assert from "node:assert/strict";
import { test } from "node:test";
import { changed, inlineEdit } from "./inline-edit.mjs";

test("only a real change is saved, trimmed and capped", () => {
  assert.equal(changed("a", " a "), null);
  assert.equal(changed("a", "b "), "b");
  assert.equal(changed("", "abcdef", 3), "abc");
  assert.ok(inlineEdit({ label: "x", onSave() {} }));
});
