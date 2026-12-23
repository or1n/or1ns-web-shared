import { test } from "node:test";
import assert from "node:assert/strict";
import { createProfiles, cleanName, MAX_PROFILES } from "./saved-profiles.mjs";

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) }; };
const make = () => createProfiles({ key: "t", storage: mem(), now: () => 1 });

test("save copies the data, the same name replaces, names are cleaned", () => {
  const p = make(), data = { a: [1] };
  assert.equal(p.save("  Boss   run ", data), true); data.a.push(2);
  assert.deepEqual(p.find("boss run").data, { a: [1] });
  p.save("BOSS RUN", { a: [3] });
  assert.equal(p.list().length, 1); assert.deepEqual(p.list()[0].data, { a: [3] });
  assert.equal(p.save("   ", data), false); assert.equal(cleanName("x".repeat(60)).length, 40);
});
test("rename refuses a taken or empty name; delete can be undone in place", () => {
  const p = make(); p.save("a", { n: 1 }); p.save("b", { n: 2 });
  assert.equal(p.rename("a", "B"), false); assert.equal(p.rename("a", " "), false); assert.equal(p.rename("a", "c"), true);
  const undo = p.remove("c"); assert.deepEqual(p.list().map((x) => x.name), ["b"]);
  undo(); assert.deepEqual(p.list().map((x) => x.name), ["c", "b"]);
});
test("a limit, and broken or full storage does not throw", () => {
  const p = make(); for (let i = 0; i < MAX_PROFILES; i++) p.save("p" + i, {});
  assert.equal(p.save("one more", {}), false);
  const broken = createProfiles({ key: "t", storage: { getItem: () => "{nope", setItem: () => { throw new Error("full"); } } });
  assert.deepEqual(broken.list(), []); assert.equal(broken.save("x", {}), false);
});
