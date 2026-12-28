import test from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { userDataDir, readLocalRoot, storageRoutes } from "./userdir.mjs";

test("MSC_DATA_ROOT is the root and the app folder is made in it", () => {
  const root = mkdtempSync(join(tmpdir(), "udir-")), was = process.env.MSC_DATA_ROOT;
  process.env.MSC_DATA_ROOT = root;
  try {
    assert.equal(readLocalRoot(), root);
    const dir = userDataDir({ suite: "s", app: "a" });
    assert.equal(dir, join(root, "s", "a")); assert.ok(existsSync(dir));
  } finally { if (was === undefined) delete process.env.MSC_DATA_ROOT; else process.env.MSC_DATA_ROOT = was; rmSync(root, { recursive: true, force: true }); }
});
test("a server folder that is not a full path is refused (nothing is written)", async () => {
  let status = 0;
  const handled = await storageRoutes({ method: "POST" }, {}, "/api/storage", { suite: "s", app: "a", dir: "." }, { send: (_r, code) => { status = code; }, readJson: async () => ({ mirror: { root: "relative\\folder" } }) });
  assert.equal(handled, true); assert.equal(status, 400);
});

// The default location is relative to userdir.mjs itself, so a copy of it in a temp tree has its default there too: no real folder is touched.
test("old data is copied into the default root only, never into a chosen one", async () => {
  const tmp = mkdtempSync(join(tmpdir(), "udir-old-"));
  const was = { MSC_DATA_ROOT: process.env.MSC_DATA_ROOT, LOCALAPPDATA: process.env.LOCALAPPDATA };
  const put = (dir, name) => { mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, name), "made up"); };
  try {
    const shared = join(tmp, "work", "web-apps", "shared"), legacy = join(tmp, "earlier");
    mkdirSync(join(shared, "node"), { recursive: true });
    copyFileSync(fileURLToPath(new URL("./userdir.mjs", import.meta.url)), join(shared, "node", "userdir.mjs"));
    process.env.LOCALAPPDATA = join(tmp, "appdata");
    for (const app of ["env", "conf", "plain"]) put(join(tmp, "appdata", "s", app), "old.json");
    put(legacy, "kept.json");
    const copy = await import(pathToFileURL(join(shared, "node", "userdir.mjs")).href);
    const empty = (dir) => assert.deepEqual([existsSync(join(dir, "old.json")), existsSync(join(dir, "earlier"))], [false, false], dir);

    process.env.MSC_DATA_ROOT = join(tmp, "demo");
    empty(copy.userDataDir({ suite: "s", app: "env", legacy }));

    delete process.env.MSC_DATA_ROOT;
    writeFileSync(join(shared, "storage.json"), JSON.stringify({ local: { root: join(tmp, "moved") } }));
    empty(copy.userDataDir({ suite: "s", app: "conf", legacy }));

    rmSync(join(shared, "storage.json"));
    const dir = copy.userDataDir({ suite: "s", app: "plain", legacy });
    assert.equal(dir, join(tmp, "work", "userdata", "s", "plain"));
    assert.ok(existsSync(join(dir, "old.json")) && existsSync(join(dir, "earlier", "kept.json")));
  } finally {
    for (const [k, v] of Object.entries(was)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    rmSync(tmp, { recursive: true, force: true });
  }
});
