import { test } from "node:test";
import assert from "node:assert/strict";
import { filterQuery, withFilter } from "./filter-bar.mjs";

test("only the filters that are set reach the request, encoded", () => {
  assert.equal(filterQuery({ level_min: "10", boss: "", town: "a b&c", x: null }), "&level_min=10&town=a%20b%26c");
  assert.equal(filterQuery({}), "");
});
test("an empty value takes a filter out without touching the old object", () => {
  const v = { boss: "1" };
  assert.deepEqual(withFilter(v, "boss", ""), {}); assert.deepEqual(withFilter(v, "town", "5"), { boss: "1", town: "5" }); assert.deepEqual(v, { boss: "1" });
});
