import { test } from "node:test";
import assert from "node:assert/strict";
import { createReloadGate, hasTypedInput } from "./live-reload.mjs";

test("a new build reloads only after it stayed the same", () => {
  const gate = createReloadGate(5000);
  assert.equal(gate("a", 0), false);
  assert.equal(gate("b", 1000), false);
  assert.equal(gate("c", 4000), false);   // changed again (server restarted): wait anew
  assert.equal(gate("c", 8000), false);
  assert.equal(gate("c", 9000), true);
});

test("typed input holds the reload until it is cleared or gone", () => {
  const field = { value: "half a sentence", isConnected: true };
  const edited = new Map([[field, ""]]);
  assert.equal(hasTypedInput(edited), true);
  field.value = "";
  assert.equal(hasTypedInput(edited), false);
  field.value = "x"; field.isConnected = false;
  assert.equal(hasTypedInput(edited), false);
  assert.equal(edited.size, 0);
});
