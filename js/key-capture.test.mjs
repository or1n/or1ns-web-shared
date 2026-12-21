import { test } from "node:test";
import assert from "node:assert/strict";
import { comboFromEvent, keyCaptureHandler } from "./key-capture.mjs";

const ev = (key, m = {}) => ({ key, ctrlKey: false, shiftKey: false, altKey: false, preventDefault() {}, ...m });
test("combo text", () => {
  assert.equal(comboFromEvent(ev("r", { ctrlKey: true, shiftKey: true })), "Ctrl+Shift+R");
  assert.equal(comboFromEvent(ev("Pause", { ctrlKey: true, shiftKey: true })), "Ctrl+Shift+Pause");
  assert.equal(comboFromEvent(ev(" ")), "Space");
  assert.equal(comboFromEvent(ev("F9")), "F9");
  assert.equal(comboFromEvent(ev("Shift", { shiftKey: true })), "");
});
test("handler: report, clear, Tab passes", () => {
  const got = []; const h = keyCaptureHandler((c) => got.push(c));
  h(ev("Tab")); h(ev("Escape")); h(ev("p", { ctrlKey: true })); h(ev("Control", { ctrlKey: true }));
  assert.deepEqual(got, ["", "Ctrl+P"]);
});
