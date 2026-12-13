import { test } from "node:test";
import assert from "node:assert/strict";
import { suiteOrigin, suitePort } from "./suites.mjs";

test("suite addresses come from apps.json and SUITE_HOST", () => {
  assert.equal(suitePort("msclassic"), 8770);
  assert.equal(suitePort("personal"), 8780);
  assert.equal(suitePort("monoframe"), 8790);
  assert.throws(() => suitePort("nope"));
  const was = process.env.SUITE_HOST;
  process.env.SUITE_HOST = "nas.local";
  try { assert.equal(suiteOrigin("msclassic"), "http://nas.local:8770"); } finally { if (was == null) delete process.env.SUITE_HOST; else process.env.SUITE_HOST = was; }
});

test("suiteOrigins adds the host aliases", async () => {
  const { suiteOrigins } = await import("./suites.mjs");
  assert.deepEqual(suiteOrigins("msclassic"), ["http://127.0.0.1:8770", "http://localhost:8770"]);
});
