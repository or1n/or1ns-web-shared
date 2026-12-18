import { test } from "node:test";
import assert from "node:assert/strict";
import { ownerOf } from "./central-store.mjs";
test("suite keys are shared, app keys stay with their app, caches stay local", () => {
  assert.equal(ownerOf("msclassic.theme", { pageApp: "sin-builder" }), "suite");
  assert.equal(ownerOf("sin.build", { pageApp: "sin-builder" }), "sin-builder");
  assert.equal(ownerOf("avatar.cache", { pageApp: "sin-builder" }), null);
  assert.equal(ownerOf("msclassic.livereload", { pageApp: "hub" }), null);
});
test("explicit mode keeps only its prefixes", () => {
  assert.equal(ownerOf("msc.buffWatch.x", { explicitApp: "bw", prefixes: ["msc.buffWatch."] }), "bw");
  assert.equal(ownerOf("other", { explicitApp: "bw", prefixes: ["msc.buffWatch."] }), null);
});
test("keys that have a settings document are not mirrored a second time", () => {
  for (const k of ["sin-builder.state.v3", "scroll-lab.v2", "compass.filter"]) assert.equal(ownerOf(k, { pageApp: "x" }), null, k);
  assert.equal(ownerOf("sin-builder.scanPoolOpen", { pageApp: "sin-funding" }), "sin-funding");
  assert.equal(ownerOf("msclassic.theme", { pageApp: "market-compass" }), "suite");
});
