import test from "node:test";
import assert from "node:assert/strict";

// A failed hub call keeps the request id that the hub also wrote in its log line, so the page can show it.
test("hub() errors carry the request_id from the problem body, and from the X-Request-Id header", async () => {
  const { hub } = await import("./hub.mjs");
  const real = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response(JSON.stringify({ error: "boom", request_id: "11112222-aaaa" }), { status: 500, headers: { "content-type": "application/json" } });
    await assert.rejects(hub("/api/x1"), (e) => e.requestId === "11112222-aaaa" && /ref 11112222/.test(e.message) && /boom/.test(e.message));
    globalThis.fetch = async () => new Response("not json", { status: 502, headers: { "X-Request-Id": "33334444-bbbb" } });
    await assert.rejects(hub("/api/x2"), (e) => e.requestId === "33334444-bbbb");
  } finally { globalThis.fetch = real; }
});
