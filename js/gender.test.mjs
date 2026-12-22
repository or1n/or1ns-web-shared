import test from "node:test";
import assert from "node:assert/strict";
import { genderOf, genderOk, wearableRows } from "./gender.mjs";

test("genderOf reads tops, overalls and bottoms from the game id", () => {
  assert.equal(genderOf(1040000), "male");
  assert.equal(genderOf(1051000), "female");
  assert.equal(genderOf(1002000), null);
});
test("wearableRows: a male preset drops female pieces and keeps unisex and unknown ones", () => {
  const rows = [{ name: "Avenger Overalls", game_id: 1051017 }, { name: "Male top", game_id: 1040010 }, { name: "Hat", game_id: 1002000 }, { name: "Unknown", game_id: null }];
  assert.deepEqual(wearableRows(rows, "male").map((r) => r.name), ["Male top", "Hat", "Unknown"]);
  assert.deepEqual(wearableRows(rows, "female").map((r) => r.name), ["Avenger Overalls", "Hat", "Unknown"]);
  assert.equal(wearableRows(rows, "any").length, 4);
  assert.equal(genderOk("female", "male"), false);
});
test("wearableRows: a row's own gender beats the game id", () => {
  assert.equal(wearableRows([{ gender: "female", game_id: 1040000 }], "male").length, 0);
});
