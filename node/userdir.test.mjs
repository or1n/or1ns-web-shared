import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
