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

// Restart rules: JS port of RestartRules.cs (same globs, same code-extension rule); the patterns come from each config.json.
const toRe = (glob) => {
  let g = glob.replaceAll("\\", "/"); if (!g.startsWith("/") && !g.startsWith("**/")) g = "**/" + g;
  let o = "^";
  for (let i = 0; i < g.length; i++) {
    const c = g[i];
    if (c === "*" && g[i + 1] === "*") { i++; if (g[i + 1] === "/") { i++; o += "(?:.*/)?"; } else o += ".*"; }
    else if (c === "*") o += "[^/]*"; else if (c === "?") o += "[^/]"; else o += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(o + "$", "i");
};
const needs = (path, globs) => /\.(mjs|js|cjs|json)$/i.test(path) && !globs.map(toRe).some((r) => r.test(path.replaceAll("\\", "/")));
for (const [suite, rel] of Object.entries(dirs)) {
  const f = new URL(rel + "/config.json", import.meta.url);
  test(`tray restartIgnore: only server code restarts: ${suite}`, { skip: !existsSync(f) }, () => {
    const cfg = JSON.parse(readFileSync(f, "utf8"));
    for (const s of cfg.servers) {
      assert.ok(Array.isArray(s.restartIgnore) && s.restartIgnore.length > 0, "restartIgnore missing");
      const g = s.restartIgnore;
      for (const p of ["C:/x/hub/server.mjs", "C:/x/hub/lib/map-reader.mjs", "C:/x/hub/routes-a.mjs", "C:/x/hub/formulas/dmg.mjs", "C:/x/shared/node/suites.mjs", "C:/x/hub/package.json"]) assert.ok(needs(p, g), p);
      for (const p of ["C:/x/hub/lib/a.test.mjs", "C:/x/hub/web/app.mjs", "C:\\x\\hub\\web\\app.js", "C:/x/hub/docs/a.json", "C:/x/hub/data/s.json", "C:/x/hub/README.md", "C:/x/hub/a.png", "C:/x/hub/x.svg", "C:/x/hub/logs/a.log", "C:/x/hub/node_modules/a/b.js"]) assert.ok(!needs(p, g), p);
    }
  });
}
