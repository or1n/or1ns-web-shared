import "./no-dom.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
const { formValues, inputText, cellText } = await import("./register-view.mjs");
const { REGISTER_WORDS } = await import("./register-page.mjs");

test("form values are one string per field", () => {
  const typed = { name: "Camera", price: "12,50" };
  assert.deepEqual(formValues([{ id: "name" }, { id: "price" }, { id: "note" }], (n) => typed[n]), { name: "Camera", price: "12,50", note: "" });
});

test("stored values show as input text and as cell text", () => {
  assert.equal(inputText({ type: "money" }, 1250), "12,50");
  assert.equal(inputText({ type: "int" }, null), "");
  assert.equal(cellText({ type: "select", options: [{ value: "y", label: "Yearly" }] }, "y", "en-GB"), "Yearly");
  assert.equal(cellText({ type: "date" }, "", "en-GB"), "-");
});

test("both languages have the same words", () => assert.deepEqual(Object.keys(REGISTER_WORDS.en).sort(), Object.keys(REGISTER_WORDS.nl).sort()));
