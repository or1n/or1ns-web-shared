import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SHARED_APPS = ["planner", "finance", "documents", "bookkeeping", "invoices", "resume"];
const folderOf = (app) => (app === "invoices" ? "mono-backoffice/apps/invoices" : `apps/${app}`);

test("apps that serve more than one suite never name a suite folder or a port", () => {
  for (const app of SHARED_APPS) {
    const dir = join(ROOT, folderOf(app));
    if (!existsSync(dir)) continue;
    const files = ["server.mjs", ...(existsSync(join(dir, "lib")) ? readdirSync(join(dir, "lib")).filter((f) => f.endsWith(".mjs")).map((f) => join("lib", f)) : [])];
    for (const f of files) {
      const code = readFileSync(join(dir, f), "utf8").split("\n").filter((l) => !/^\s*(\/\/|\/?\*)/.test(l)).join("\n");
      assert.doesNotMatch(code, /["'`]PersonalSuite|suitePort\(["']personal|suiteRoot\(/, `${app}/${f}`);
    }
  }
});

test("a mono process reads and writes only its own folder, whatever the environment offers", { skip: !existsSync(join(ROOT, "apps", "finance")) }, () => {
  const root = mkdtempSync(join(tmpdir(), "instance-"));
  try {
    mkdirSync(join(root, "documents-inbox"), { recursive: true });
    writeFileSync(join(root, "documents-inbox", "private.txt"), "a personal file");
    const script = `
      const i = await import("./shared/node/instance.mjs");
      for (const dir of ${JSON.stringify(SHARED_APPS.map(folderOf))}) await import("./" + dir + "/server.mjs");
      const { loadRules } = await import("./apps/documents/lib/rules.mjs");
      const { scanSources } = await import("./apps/documents/lib/sources.mjs");
      const found = scanSources(i.sourceRoot(), loadRules(i.sourceRoot()));
      process.stdout.write(JSON.stringify({ sources: i.sourceRoot(), env: i.personalEnv("DOCUMENTS_SOURCE_ROOT") ?? null, found: JSON.stringify(found).includes("private.txt") }));
      process.exit(0);`;
    const env = { ...process.env, MSC_DATA_ROOT: root, LOCALAPPDATA: join(root, "local"), SUITE_INSTANCE: "mono", DOCUMENTS_SOURCE_ROOT: root, FINANCE_LETTERS_DIR: join(root, "berichtenbox") };
    const out = JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", script], { cwd: ROOT, env, encoding: "utf8" }).trim().split("\n").at(-1));
    assert.equal(out.sources, join(root, "Monoframe"));
    assert.equal(out.env, null);
    assert.equal(out.found, false, "the personal inbox is not read");
    assert.equal(existsSync(join(root, "PersonalSuite")), false, "no personal folder was touched");
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("an unknown suite does not start", () => {
  assert.throws(() => execFileSync(process.execPath, ["--input-type=module", "-e", 'const { instance } = await import("./shared/node/instance.mjs"); instance();'], { cwd: ROOT, env: { ...process.env, SUITE_INSTANCE: "other" }, stdio: "ignore" }));
});
