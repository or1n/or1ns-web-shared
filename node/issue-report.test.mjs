import { test } from "node:test";
import assert from "node:assert/strict";
import { issueBody } from "./issue-report.mjs";
import { REPOS } from "../js/report-bug.mjs";

test("the body carries notes, the screenshot and the details", () => {
  const b = issueBody({ kind: "effect", notes: "Prices jump", expected: "Stay", context: { app: "hub", version: "1.2", errors: ["boom ```x```"] } }, "https://x/y.jpg");
  assert.match(b, /Unexpected effect/); assert.match(b, /Prices jump/); assert.match(b, /What I expected/);
  assert.match(b, /!\[screenshot\]\(https:\/\/x\/y\.jpg\)/); assert.match(b, /Version: 1\.2/);
  assert.ok(!b.includes("```x```"), "errors cannot break out of the code block");
});
test("a feature request without a screenshot", () => {
  const b = issueBody({ kind: "feature", notes: "", context: {} }, null);
  assert.match(b, /Feature request/); assert.match(b, /no notes/); assert.ok(!b.includes("screenshot]"));
});
test("the repository list loads in node", () => assert.equal(REPOS.hub, "or1ns-web-msclassic-hub"));
