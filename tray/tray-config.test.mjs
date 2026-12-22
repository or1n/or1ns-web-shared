// The tray's per-suite config.json must name the same port as shared/apps.json (the tray prefers apps.json; config.json is only the fallback).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { suitePort } from "../node/suites.mjs";

const dirs = { msclassic: "../../msclassic/apps/tray", personal: "../../personal/tray", monoframe: "../../monoframe/tray" };
for (const [suite, rel] of Object.entries(dirs)) {
  const f = new URL(rel + "/config.json", import.meta.url);
  test(`tray config port matches apps.json: ${suite}`, { skip: !existsSync(f) }, () => {
    const cfg = JSON.parse(readFileSync(f, "utf8"));
    for (const s of cfg.servers) assert.equal(s.port, suitePort(suite));
  });
}
