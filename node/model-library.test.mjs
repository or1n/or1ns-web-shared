import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createModelLibrary } from "./model-library.mjs";

const cube = { parts: [{ id: "m0", name: "oak", color: "#b98d5b", mesh: { v: [0, 0, 0, 10, 0, 0, 0, 10, 0], t: [0, 1, 2] } }] };

async function library(t) {
  const dir = await mkdtemp(join(tmpdir(), "lib-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(join(dir, "items"));
  await writeFile(join(dir, "items", "demo-table.model.json"), JSON.stringify(cube));
  await writeFile(join(dir, "items", "demo-table.png"), "png");
  await writeFile(join(dir, "items", "unlisted.png"), "no");
  await writeFile(join(dir, "index.json"), JSON.stringify({ version: 1, items: [
    { id: "demo-table", app: "workshop", profile: "demo", ref: "table", name: "Demo table", model: "items/demo-table.model.json", render: "items/demo-table.png", views: ["../secret.png"], secret: "x" },
  ] }));
  return createModelLibrary({ dir });
}

test("lists only the entries of the asked app and profile, with declared fields", async (t) => {
  const lib = await library(t);
  const [one] = await lib.list("workshop", "demo");
  assert.deepEqual(one, { id: "demo-table", ref: "table", name: "Demo table", model: "demo-table.model.json", render: "demo-table.png", views: [], sizeSource: "estimated", sizeNote: "" });
  assert.deepEqual(await lib.list("home-inventory", "demo"), []);
  assert.deepEqual(await lib.list("workshop", "other"), []);
});

test("serves listed files only", async (t) => {
  const lib = await library(t);
  assert.equal(String(await lib.picture("workshop", "demo", "demo-table.png")), "png");
  assert.equal(await lib.picture("workshop", "demo", "unlisted.png"), null);
  assert.equal(await lib.picture("workshop", "demo", "../index.json"), null);
  assert.equal(await lib.picture("workshop", "other", "demo-table.png"), null);
  assert.equal((await lib.model("workshop", "demo", "demo-table.model.json")).parts.length, 1);
});

test("a folder without a library is empty, not an error", async () => {
  const lib = createModelLibrary({ dir: join(tmpdir(), "no-such-library") });
  assert.deepEqual(await lib.list("workshop", "demo"), []);
});
