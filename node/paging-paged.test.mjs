import { test } from "node:test";
import assert from "node:assert/strict";
import { paged } from "./paging.mjs";

const u = (q) => new URL("http://x/api/y" + q);
const rows = Array.from({ length: 30 }, (_, i) => ({ id: i + 1, name: "n" + i, secret: "path/" + i, usual: i }));
const declared = ["id", "name", "usual"];

test("paged: declared fields only, undeclared fields never leave even when asked", () => {
  const some = paged(rows, u("?limit=5&fields=name,secret"), { loopback: true, declared });
  assert.deepEqual(Object.keys(some.items[0]), ["id", "name"], "id is kept, secret dropped");
  const none = paged(rows, u("?limit=5"), { loopback: true, declared });
  assert.deepEqual(Object.keys(none.items[0]), declared);
  assert.ok(none.items.every((r) => !("secret" in r)));
});

test("paged: remote callers are capped, this PC may ask for more", () => {
  assert.equal(paged(rows, u("?limit=25"), { loopback: false, declared, maxRemote: 10 }).items.length, 10);
  assert.equal(paged(rows, u("?limit=25"), { loopback: true, declared, maxRemote: 10 }).items.length, 25);
  assert.equal(paged(rows, u("?limit=99999"), { loopback: true, declared, maxLoopback: 20 }).items.length, 20);
});

test("paged: the cursor walks every row once and the byte budget ends a page early", () => {
  const seen = []; let cursor = "";
  do {
    const r = paged(rows, u("?limit=12" + (cursor ? "&cursor=" + cursor : "")), { loopback: true, declared });
    assert.equal(r.total, 30); seen.push(...r.items.map((x) => x.id)); cursor = r.next_cursor || "";
  } while (cursor);
  assert.deepEqual(seen, rows.map((r) => r.id));
  const small = paged(rows, u("?limit=30"), { loopback: true, declared, budgetLoopback: 120 });
  assert.ok(small.items.length < 30 && small.items.length >= 1 && small.next_cursor);
});

test("paged: a key that is not declared is not forced in", () => {
  const r = paged(rows, u("?fields=name"), { loopback: true, declared: ["name", "usual"], key: "id" });
  assert.deepEqual(Object.keys(r.items[0]), ["name"]);
});
