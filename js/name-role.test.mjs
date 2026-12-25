import { test } from "node:test";
import assert from "node:assert/strict";
import { nameRoleSize } from "./name-role.mjs";

test("the picture size stays between 16 and 96 pixels", () => {
  assert.equal(nameRoleSize(undefined), 32); assert.equal(nameRoleSize(4), 16); assert.equal(nameRoleSize(500), 96); assert.equal(nameRoleSize(48.9), 48);
});
