// T9 (code side): every 4xx and 5xx answer carries one request_id in the body and the same id in the X-Request-Id header,
// and the page's hub() error keeps it for the error banner. The live check after a hub restart is the owner's.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { makeSend, requestId } from "./http.mjs";

test("4xx answers: body.request_id equals the X-Request-Id header, for 400, 403, 404, 413, 429", async () => {
  const send = makeSend();
  const srv = createServer((req, res) => { requestId(req, res); send(req, res, Number(req.url.slice(1)), { error: "nope" }); });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  try {
    for (const code of [400, 403, 404, 413, 429]) {
      const r = await fetch(`http://127.0.0.1:${srv.address().port}/${code}`);
      const j = await r.json();
      assert.equal(r.status, code);
      assert.match(r.headers.get("content-type"), /problem\+json/);
      assert.match(j.request_id, /^[0-9a-f-]{36}$/);
      assert.equal(r.headers.get("x-request-id"), j.request_id);
    }
  } finally { srv.close(); }
});

test("the page error (hub()) keeps the request id for the error banner", async () => {
  const { hub } = await import("../js/hub.mjs");
  const real = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ error: "bad", request_id: "abcd1234-0000" }), { status: 400, headers: { "content-type": "application/problem+json" } });
  try { await assert.rejects(hub("/api/x?t=" + Date.now()), (e) => e.requestId === "abcd1234-0000" && /abcd1234/.test(e.message)); }
  finally { globalThis.fetch = real; }
});
