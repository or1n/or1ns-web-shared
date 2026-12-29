import "./no-dom.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
const { chosen } = await import("./template-bar.mjs");

test("a template that needs a date waits for it", () => {
  assert.equal(chosen({ id: "a", needsDate: true }, ""), null);
  assert.deepEqual(chosen({ id: "a", needsDate: true }, "2027-01-01"), { id: "a", date: "2027-01-01" });
  assert.deepEqual(chosen({ id: "b" }, ""), { id: "b", date: "" });
});
