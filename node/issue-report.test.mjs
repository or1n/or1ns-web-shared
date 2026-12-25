import { test } from "node:test";
import assert from "node:assert/strict";
import { issueBody, fileIssue } from "./issue-report.mjs";
import { REPORT_REPO, issueUrl } from "../js/report-bug.mjs";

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
/** A stand-in for GitHub: records every call. */
const fake = (info) => {
  const calls = [];
  const api = async (path, opts = {}) => { calls.push(`${opts.method || "GET"} ${path}`); return path === `/repos/or1n/${REPORT_REPO}` ? info : { number: 7, html_url: "https://x/7" }; };
  return { calls, api };
};
const shot = "data:image/png;base64,AAAA";

test("a report goes to the one private repository, whatever the app", async () => {
  const { calls, api } = fake({ private: true, default_branch: "main" });
  const r = await fileIssue({ kind: "bug", title: "t", screenshot: shot, context: { app: "nx" } }, api);
  assert.equal(r.repo, REPORT_REPO);
  assert.ok(calls.every((c) => c.includes(`/repos/or1n/${REPORT_REPO}`)), calls.join("; "));
  assert.ok(calls.some((c) => c.startsWith("PUT ")) && calls.some((c) => c.startsWith("POST ")));
  assert.match(issueUrl("nx"), new RegExp(`/or1n/${REPORT_REPO}/issues/new`));
});

test("nothing is sent when the repository is not private", async () => {
  for (const info of [{ private: false }, {}, null]) {
    const { calls, api } = fake(info);
    await assert.rejects(fileIssue({ kind: "bug", title: "t", screenshot: shot, addTo: 3, context: {} }, api), /not private/);
    assert.deepEqual(calls, [`GET /repos/or1n/${REPORT_REPO}`]);
  }
});
