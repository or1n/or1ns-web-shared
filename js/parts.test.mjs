import "./no-dom.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { badge, statusBadge, tileView } from "./parts.mjs";

const flat = (t) => (t?.strings ? t.strings.join("") + t.values.map(flat).join("|") : String(t));
test("badge tone falls back to muted; status picks a tone", () => {
  assert.match(flat(badge("x")), /badge--muted/);
  assert.match(flat(statusBadge("site data")), /badge--good/);
  assert.match(flat(statusBadge("unverified")), /badge--warn/);
});
test("tileView carries title and body", () => {
  const s = flat(tileView("Title", "Body", { sub: "Sub" }));
  assert.ok(s.includes("Title") && s.includes("Body") && s.includes("Sub"));
});
