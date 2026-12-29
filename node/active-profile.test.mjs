import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chosenProfile, profileState, setProfile } from "./active-profile.mjs";

test("one profile per suite: your own or the example, and nothing until it is chosen", async () => {
  const root = await mkdtemp(join(tmpdir(), "active-profile-"));
  try {
    assert.equal(chosenProfile(root), null);
    assert.equal(profileState(root).active, "jane-doe");
    await mkdir(join(root, "planner", "profiles", "sam"), { recursive: true });
    assert.equal(profileState(root).own, "sam");
    assert.equal(chosenProfile(root), null);
    assert.equal(setProfile(root, "other"), false);
    assert.equal(setProfile(root, "jane-doe"), true);
    assert.equal(chosenProfile(root), "jane-doe");
    assert.equal(setProfile(root, "sam"), true);
    assert.equal(chosenProfile(root), "sam");
  } finally { await rm(root, { recursive: true, force: true }); }
});
