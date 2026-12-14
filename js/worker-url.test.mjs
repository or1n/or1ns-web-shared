import { test } from "node:test";
import assert from "node:assert/strict";
import { workerUrl } from "./worker-url.mjs";

const origin = "http://127.0.0.1:8770";

test("a same-origin .js path is accepted", () => {
  assert.equal(workerUrl("/hub/tick-worker.js", origin), `${origin}/hub/tick-worker.js`);
});

test("another origin is refused", () => {
  assert.throws(() => workerUrl("https://example.com/x.js", origin), /not allowed/);
});

test("a file that is not .js is refused", () => {
  assert.throws(() => workerUrl("/hub/secret.json", origin), /not allowed/);
});
