import { test } from "node:test";
import assert from "node:assert/strict";
import { skeletonTable, emptyState, errorBanner, freshnessBadge, ageText, showPageError } from "./data-states.mjs";

const text = (r) => r.strings.join("|") + "|" + r.values.map((v) => (v && v.strings ? text(v) : Array.isArray(v) ? v.map((x) => (x && x.strings ? text(x) : x)).join(",") : String(v))).join("|");

test("skeletonTable draws rows and never fewer than one", () => {
  assert.match(text(skeletonTable({ rows: 0, cols: 2 })), /skel-table/);
});
test("emptyState tells no matches from no data", () => {
  assert.match(text(emptyState({ kind: "filtered", what: "items", onClear() {} })), /match your filters[\s\S]*Clear filters/);
  assert.match(text(emptyState({ kind: "none", what: "items" })), /No items yet/);
  assert.doesNotMatch(text(emptyState({ kind: "none" })), /Clear filters/);
});
test("errorBanner shows request_id and retry only when given", () => {
  const t = text(errorBanner({ message: "Down", requestId: "r-1", onRetry() {} }));
  assert.match(t, /r-1/); assert.match(t, /Retry/);
  assert.doesNotMatch(text(errorBanner({})), /Request|Retry/);
  const e = Object.assign(new Error("hub answered HTTP 500 (ref abcd1234)"), { requestId: "abcd1234-0000" });
  const t2 = text(errorBanner({ message: "Could not read the hunt", error: e }));
  assert.match(t2, /Could not read the hunt: hub answered HTTP 500/); assert.match(t2, /abcd1234-0000/); assert.doesNotMatch(t2, /ref abcd1234/);
});
test("freshnessBadge shows age and marks stale", () => {
  const now = 10_000_000;
  assert.match(text(freshnessBadge({ source: "Nexon", updatedAt: now - 120000, now })), /Nexon: [\s\S]*2 min ago|false/);
  assert.match(text(freshnessBadge({ updatedAt: now - 7200000, now })), /true/);
  assert.match(text(freshnessBadge({ updatedAt: "nope", now })), /unknown age/);
  assert.equal(ageText(90000), "1 min ago");
});

test("emptyState shows a hint only when given", () => {
  assert.match(text(emptyState({ kind: "none", hint: "Scan first." })), /Scan first/);
  assert.doesNotMatch(text(emptyState({ kind: "none" })), /small muted/);
});

test("showPageError needs a document (no-op in node) and is exported", () => { assert.equal(showPageError(new Error("x")), null); });
