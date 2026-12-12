import { test } from "node:test";
import assert from "node:assert/strict";
import { saveInstantly } from "./save.mjs";

test("applies at once and keeps the change when the server agrees", async () => {
  let v = 0;
  const ok = await saveInstantly({ apply: () => { v = 1; }, undo: () => { v = 0; }, send: async () => ({ ok: true }), onError: () => {} });
  assert.equal(ok, true); assert.equal(v, 1);
});

test("undoes and reports when the server refuses", async () => {
  let v = 0, msg = "";
  const ok = await saveInstantly({
    apply: () => { v = 1; }, undo: () => { v = 0; },
    send: async () => ({ ok: false, status: 400, clone: () => ({ json: async () => ({ error: "name too long" }) }) }),
    what: "Saving the name", onError: (m) => { msg = m; },
  });
  assert.equal(ok, false); assert.equal(v, 0); assert.match(msg, /Saving the name failed: name too long/);
});

test("with a key only the newest change is sent", async () => {
  let sent = 0;
  const go = () => saveInstantly({ apply() {}, undo() {}, send: async () => { sent++; return { ok: true }; }, key: "field", wait: 10, onError() {} });
  await Promise.all([go(), go(), go()]);
  assert.equal(sent, 1);
});
