import "./no-dom.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { fmtDuration } from "./feedback.mjs";

test("fmtDuration", () => {
  assert.equal(fmtDuration(0), "0:00");
  assert.equal(fmtDuration(65), "1:05");
  assert.equal(fmtDuration(3661), "1:01:01");
  assert.equal(fmtDuration(-5), "0:00");
});
