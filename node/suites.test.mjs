import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { suiteOrigin, suitePort, sharedPortFile } from "./suites.mjs";

process.env.SUITE_PORTS_FILE = join(tmpdir(), "no-such-ports-file.json");   // this PC's own choice must not decide the test

test("ports.json overrides a default; bad values and a broken file do not", () => {
  const dir = mkdtempSync(join(tmpdir(), "ports-")), was = process.env.SUITE_PORTS_FILE;
  process.env.SUITE_PORTS_FILE = join(dir, "ports.json");
  try {
    assert.equal(sharedPortFile("apps.json"), null);
    writeFileSync(process.env.SUITE_PORTS_FILE, "\uFEFF" + JSON.stringify({ msclassic: 8771, personal: 80, monoframe: "9000" }));
    assert.deepEqual(["msclassic", "personal", "monoframe"].map(suitePort), [8771, 8780, 8790]);
    const apps = JSON.parse(sharedPortFile("apps.json"));
    assert.equal(apps.suites.msclassic.port, 8771);
    for (const a of apps.apps.filter((x) => x.suite === "msclassic")) assert.ok(a.port === 8771 && a.url.includes(":8771/"), a.id);
    assert.match(sharedPortFile("js/suite-ports.mjs"), /"msclassic":8771/);
    assert.equal(sharedPortFile("js/hub.mjs"), null);
    writeFileSync(process.env.SUITE_PORTS_FILE, "not json");
    assert.equal(suitePort("msclassic"), 8770);
  } finally { process.env.SUITE_PORTS_FILE = was; rmSync(dir, { recursive: true, force: true }); }
});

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
