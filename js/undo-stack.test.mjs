import { test } from "node:test";
import assert from "node:assert/strict";
import { createHistory, historyKey } from "./undo-stack.mjs";

const key = (k, extra = {}) => ({ key: k, ctrlKey: true, metaKey: false, altKey: false, shiftKey: false, target: { tagName: "DIV" }, ...extra });

test("Ctrl+Z, Ctrl+Y and Ctrl+Shift+Z, but not while typing", () => {
  assert.equal(historyKey(key("z")), "undo");
  assert.equal(historyKey(key("y")), "redo");
  assert.equal(historyKey(key("Z", { shiftKey: true })), "redo");
  assert.equal(historyKey(key("z", { ctrlKey: false })), null);
  assert.equal(historyKey(key("z", { target: { tagName: "INPUT" } })), null);
});

test("dropped entries leave the others to undo and redo", () => {
  const h = createHistory();
  h.push({ label: "a", before: { id: "a" }, after: { id: "a" } });
  h.push({ label: "b", before: { id: "b" }, after: { id: "b" } });
  h.push({ label: "c", before: { id: "a" }, after: { id: "a" } });
  h.undo();
  h.drop((e) => e.before.id === "a");
  assert.equal(h.canRedo(), false);
  assert.equal(h.undo().before.id, "b");
  assert.equal(h.undo(), null);
});
