import { test } from "node:test";
import assert from "node:assert/strict";
import { pageParams, pageOf } from "./paging.mjs";

const u = (q) => new URL("http://x/api/y" + q);

test("limits: defaults, caps for remote and loopback, junk falls back", () => {
  assert.deepEqual(pageParams(u(""), { loopback: false }), { limit: 100, offset: 0 });
  assert.equal(pageParams(u("?limit=5000"), { loopback: false }).limit, 100, "remote is capped at 100");
  assert.equal(pageParams(u("?limit=5000"), { loopback: true }).limit, 5000);
  assert.equal(pageParams(u("?limit=999999"), { loopback: true }).limit, 5000, "even this PC has a cap");
  assert.equal(pageParams(u("?limit=abc"), { loopback: true, defaultLimit: 200 }).limit, 200);
  assert.equal(pageParams(u("?limit=-4"), { loopback: true, defaultLimit: 200 }).limit, 200);
});

test("cursor walks the whole list once, with a stable total", () => {
  const rows = Array.from({ length: 25 }, (_, i) => ({ i }));
  const seen = []; let cursor = null, pages = 0;
  do {
    const p = pageParams(u("?limit=10" + (cursor ? "&cursor=" + cursor : "")), { loopback: true });
    const r = pageOf(rows, p); seen.push(...r.items.map((x) => x.i)); cursor = r.next_cursor; pages++;
    assert.equal(r.total, 25);
  } while (cursor);
  assert.equal(pages, 3); assert.deepEqual(seen, rows.map((x) => x.i));
  assert.equal(pageParams(u("?cursor=not-a-cursor"), { loopback: true }).offset, 0, "a bad cursor starts over");
});

test("a byte budget ends a page early, but never with zero rows", () => {
  const rows = Array.from({ length: 10 }, () => ({ s: "x".repeat(100) }));
  const r = pageOf(rows, { limit: 10, offset: 0 }, { budgetBytes: 350 });
  assert.ok(r.items.length >= 1 && r.items.length < 10 && r.next_cursor);
  const one = pageOf(rows, { limit: 10, offset: 0 }, { budgetBytes: 5 });
  assert.equal(one.items.length, 1, "one row always fits");
});
