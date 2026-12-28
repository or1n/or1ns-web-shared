// The tray's per-suite config.json must name the same port as shared/apps.json (the tray prefers apps.json; config.json is only the fallback),
// watch every file its server imports, and never ignore one of them. The restart rules under test are the real C# (RestartRules.cs, compiled by pwsh).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, statSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { suitePort } from "../node/suites.mjs";

const dirs = { msclassic: "../../msclassic/apps/tray", personal: "../../personal/tray", monoframe: "../../monoframe/tray", mono: "../../mono-backoffice/tray" };
const suites = Object.entries(dirs).map(([suite, rel]) => {
  const dir = fileURLToPath(new URL(rel + "/", import.meta.url));
  const file = resolve(dir, "config.json");
  return { suite, dir, cfg: existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null };
});
const slash = (p) => p.replaceAll("\\", "/");

for (const { suite, cfg } of suites) {
  test(`tray config port matches apps.json: ${suite}`, { skip: !cfg }, () => {
    for (const s of cfg.servers) assert.equal(s.port, suitePort(suite));
  });
}

const registry = JSON.parse(readFileSync(new URL("../apps.json", import.meta.url), "utf8"));
for (const { suite, cfg } of suites) {
  test(`tray menu lists every app of apps.json: ${suite}`, { skip: !cfg || !cfg.servers.some((s) => s.pages) }, () => {
    const pages = cfg.servers.flatMap((s) => s.pages || []).map((p) => new URL(p.url).pathname);
    const borrowed = registry.suites[suite]?.apps;   // a suite may show apps that live in another one
    assert.deepEqual(registry.apps.filter((a) => (borrowed ? borrowed.includes(a.id) : a.suite === suite)).map((a) => new URL(a.url).pathname).filter((p) => !pages.includes(p)), []);
  });
}

/** Every file a server imports (static, dynamic and `file:` mounts with a relative path), the entry included. */
function imports(entry) {
  const re = /(?:\bfrom\s*|\bimport\s*\(?\s*|\bfile:\s*)["'](\.\.?\/[^"']+\.(?:mjs|js|cjs|json))["']/g;
  const seen = new Set();
  const walk = (f) => {
    if (seen.has(f) || !existsSync(f)) return;
    seen.add(f);
    for (const m of readFileSync(f, "utf8").matchAll(re)) walk(resolve(dirname(f), m[1]));
  };
  walk(entry);
  return [...seen];
}
const serverFiles = (dir, s) => imports(resolve(dir, s.folder, s.script));

for (const { suite, dir, cfg } of suites) {
  test(`tray watch covers every server import: ${suite}`, { skip: !cfg }, () => {
    for (const s of cfg.servers) {
      const watched = s.watch.map((w) => resolve(dir, w.replaceAll("\\", sep))).filter(existsSync);
      const files = serverFiles(dir, s);
      assert.ok(files.length > 1, "no imports found");
      const missed = files.filter((f) => !watched.some((w) => (statSync(w).isDirectory() ? f.startsWith(w + sep) : f === w)));
      assert.deepEqual(missed.map(slash), []);
    }
  });
}

// One PowerShell run compiles RestartRules.cs and answers "does this path restart?" for every suite's cases.
const probe = `
$ErrorActionPreference = "Stop"
$in = [Console]::In.ReadToEnd() | ConvertFrom-Json
$src = "#nullable enable" + [Environment]::NewLine + "using System; using System.Linq; using System.Collections.Generic;" + [Environment]::NewLine + [IO.File]::ReadAllText($in.rules)
Add-Type -TypeDefinition $src
$out = foreach ($c in $in.cases) {
  $re = [MscTray.RestartRules]::Compile([string[]]$c.ignore, [string[]]$c.extra)
  , @(foreach ($p in $c.paths) { [MscTray.RestartRules]::NeedsRestart($p, $re) })
}
ConvertTo-Json @($out) -Depth 4 -Compress
`;
const server = ["C:/x/hub/server.mjs", "C:/x/hub/lib/map-reader.mjs", "C:/x/hub/routes-a.mjs", "C:/x/hub/formulas/dmg.mjs", "C:/x/shared/node/suites.mjs", "C:/x/hub/package.json"];
const quiet = ["C:/x/hub/lib/a.test.mjs", "C:/x/hub/web/app.mjs", "C:\\x\\hub\\web\\app.js", "C:/x/hub/docs/a.json", "C:/x/hub/data/s.json", "C:/x/hub/README.md", "C:/x/hub/a.png", "C:/x/hub/x.svg", "C:/x/hub/logs/a.log", "C:/x/hub/node_modules/a/b.js"];
const client = {
  msclassic: ["C:/x/apps/sin-builder/js/planner/app.mjs", "C:/x/apps/scroll-lab/js/main.mjs", "C:/x/apps/market/js/hunt.mjs", "C:/x/apps/nx-portfolio/js/app.js"],
  personal: ["C:/x/planner/js/app.mjs", "C:/x/resume/js/render.mjs", "C:/x/app-inventory/js/ui/a.mjs", "C:/x/home-inventory/js/room3d.mjs"],
  monoframe: ["C:/x/monoframe/js/site.mjs"],
};
client.mono = client.personal.filter((p) => !/resume|splitter|app-inventory|home-inventory|maker/.test(p));   // the apps the business suite runs
const cases = suites.filter((x) => x.cfg).flatMap(({ suite, dir, cfg }) => cfg.servers.map((s) => ({
  suite, ignore: s.restartIgnore ?? null, extra: s.clientOnly ?? [],
  // a file that is its own watch entry restarts whatever the globs say (ServerRunner.OnFile), so the rules are not asked about it
  imported: serverFiles(dir, s).filter((f) => !s.watch.some((w) => resolve(dir, w.replaceAll("\\", sep)) === f)).map(slash),
})));
const run = spawnSync("pwsh", ["-NoProfile", "-NonInteractive", "-Command", probe], {
  encoding: "utf8",
  input: JSON.stringify({
    rules: fileURLToPath(new URL("RestartRules.cs", import.meta.url)),
    cases: cases.map((c) => ({ ignore: c.ignore, extra: c.extra, paths: [...server, ...quiet, ...client[c.suite], ...c.imported] })),
  }),
});
const noPwsh = run.error?.code === "ENOENT";

test("tray restart rules (RestartRules.cs): only server code restarts, no imported file is ignored", { skip: noPwsh && "pwsh not installed" }, () => {
  assert.equal(run.status, 0, run.stderr);
  const answers = JSON.parse(run.stdout);
  assert.equal(answers.length, cases.length);
  cases.forEach((c, i) => {
    const paths = [...server, ...quiet, ...client[c.suite], ...c.imported];
    const got = paths.filter((_, j) => answers[i][j]);
    assert.deepEqual(got, [...server, ...c.imported.filter((f) => !/\.test\.m?js$/.test(f))], c.suite);
  });
});

// The user's own ports (Ports.cs, compiled by pwsh): the same file and rules as the Node side.
const portsProbe = `
$ErrorActionPreference = "Stop"
$in = [Console]::In.ReadToEnd() | ConvertFrom-Json
Add-Type -TypeDefinition ("#nullable enable" + [Environment]::NewLine + [IO.File]::ReadAllText($in.source))
$env:SUITE_PORTS_FILE = $in.file
$w = $in.webApps
$read = { [MscTray.Ports]::Effective($w, "msclassic"); [MscTray.Ports]::Effective($w, "personal") }
$out = [ordered]@{ missing = @(& $read) }
[IO.File]::WriteAllText($in.file, '{"msclassic": 80, "personal": 8781, "other": 1}', [Text.UTF8Encoding]::new($true))
$out.bom = @(& $read)
[IO.File]::WriteAllText($in.file, '{broken')
$out.broken = @(& $read)
[MscTray.Ports]::Save($w, "personal", 8781)
[MscTray.Ports]::Save($w, "msclassic", 8771)
[MscTray.Ports]::Save($w, "msclassic", 8770)
$out.saved = [IO.File]::ReadAllText($in.file) | ConvertFrom-Json
$out.problems = @(foreach ($p in 1023, 65536, 8771.5, [double]::NaN, 8781, 8790, 8771) { $null -eq [MscTray.Ports]::Problem($w, "msclassic", $p) })
$out | ConvertTo-Json -Depth 4 -Compress
`;

test("tray port override (Ports.cs): read, validate, save", { skip: noPwsh && "pwsh not installed" }, () => {
  const tmp = mkdtempSync(join(tmpdir(), "tray-ports-"));
  try {
    const r = spawnSync("pwsh", ["-NoProfile", "-NonInteractive", "-Command", portsProbe], {
      encoding: "utf8",
      input: JSON.stringify({ source: fileURLToPath(new URL("Ports.cs", import.meta.url)), file: join(tmp, "ports.json"), webApps: fileURLToPath(new URL("../../", import.meta.url)) }),
    });
    assert.equal(r.status, 0, r.stderr);
    const got = JSON.parse(r.stdout);
    const def = [suitePort("msclassic"), suitePort("personal")];
    assert.deepEqual(got.missing, def);
    assert.deepEqual(got.bom, [def[0], 8781]);
    assert.deepEqual(got.broken, def);
    assert.deepEqual(got.saved, { personal: 8781 });
    assert.deepEqual(got.problems, [false, false, false, false, false, false, true]);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
