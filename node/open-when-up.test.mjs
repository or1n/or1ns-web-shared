import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { waitForUp } from "./open-when-up.mjs";

test("waits for /__health, and gives up when nothing answers", async () => {
  const server = createServer((req, res) => { res.writeHead(req.url === "/__health" ? 200 : 404); res.end(); });
  await new Promise((done) => server.listen(0, "127.0.0.1", () => done(undefined)));
  const url = `http://127.0.0.1:${/** @type {any} */ (server.address()).port}/planner/`;
  try { assert.equal(await waitForUp(url, { timeoutMs: 2000, everyMs: 20 }), true); }
  finally { server.closeAllConnections(); await new Promise((done) => server.close(done)); }
  assert.equal(await waitForUp(url, { timeoutMs: 100, everyMs: 20 }), false);
});
