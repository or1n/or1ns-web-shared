import { test } from "node:test";
import assert from "node:assert/strict";
import { withoutProfile } from "./profile-switch.mjs";

test("switching drops the one-off profile and box from the address", () => {
  assert.equal(withoutProfile("http://x.test/a/?profile=sam&box=1&q=2#t"), "http://x.test/a/?q=2#t");
});
