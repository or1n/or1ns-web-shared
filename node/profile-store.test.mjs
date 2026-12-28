import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createProfileStore } from "./profile-store.mjs";

test("changes are saved per profile, a refused change is not, and the day's first change keeps a copy", async () => {
  const dir = mkdtempSync(join(tmpdir(), "ps-"));
  try {
    const s = createProfileStore({ dir, name: "thing", empty: () => ({ n: 0 }) });
    assert.equal(s.defaultProfile(), "demo");
    await s.mutate("demo", (d) => { d.n = 1; });
    assert.equal(s.defaultProfile(), "demo");
    await Promise.all([s.mutate("main", (d) => { d.n++; }), s.mutate("main", (d) => { d.n++; })]);
    assert.equal(s.read("main").n, 2);
    assert.equal(s.defaultProfile(), "main");
    assert.deepEqual(await s.mutate("main", (d) => { d.n = 99; return { error: "no" }; }), { error: "no" });
    assert.equal(s.read("main").n, 2);
    assert.equal(readdirSync(join(dir, "backups")).length, 1);
    assert.deepEqual(await s.profiles(), ["main", "demo"]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
