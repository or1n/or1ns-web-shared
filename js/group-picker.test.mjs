import test from "node:test";
import assert from "node:assert/strict";
import { filterGroups, findOption } from "./group-picker.mjs";

const groups = [{ id: "a", label: "Travel", tone: 3, options: [{ id: "car", label: "Car" }, { id: "train", label: "Trêin" }] }, { id: "b", label: "Home", tone: 1, options: [{ id: "rent", label: "Rent" }] }];
test("search by option or group name, without accents", () => {
  assert.deepEqual(filterGroups(groups, "trein")[0].options.map((o) => o.id), ["train"]);
  assert.equal(filterGroups(groups, "travel")[0].options.length, 2);
  assert.equal(filterGroups(groups, "zzz").length, 0);
});
test("an option takes its group's tone", () => { assert.equal(findOption(groups, "rent").tone, 1); assert.equal(findOption(groups, "x"), null); });
