import { test } from "node:test";
import assert from "node:assert/strict";
import { statOf, normalizeFilter, matches, pricePerPoint, filterRows, describe, savedFilters, toHubRules } from "./stat-filter.mjs";

const rows = [
  { name: "A", price: 100000, stats: { luk: 3, watk: { value: 20 } }, level: 40 },
  { name: "B", price: 50000, stats: { luk: 5, watk: 10 }, level: 35 },
  { name: "C", price: 300000, stats: { luk: 2, watk: 30, slots: 0 } },
  { name: "D", stats: { str: 9 } },
];

test("stats read from numbers and { value } objects, and missing ones are null", () => {
  assert.equal(statOf(rows[0], "watk"), 20); assert.equal(statOf(rows[0], "luk"), 3); assert.equal(statOf(rows[0], "dex"), null);
  assert.equal(statOf(rows[0], "level"), 40); assert.equal(statOf({ stats: { luk: "" } }, "luk"), null);
});

test("normalize drops junk, clamps the rule count and keeps numbers", () => {
  const f = normalizeFilter({ join: "weird", rules: [{ stat: "luk", op: ">=", value: "3" }, { stat: "nope", op: ">=", value: 1 }, { stat: "luk", op: "~", value: 1 }, { stat: "luk", op: "<", value: "" }, null] });
  assert.deepEqual(f, { join: "all", rules: [{ stat: "luk", op: ">=", value: 3 }] });
  assert.equal(normalizeFilter("x").rules.length, 0); assert.equal(normalizeFilter({ rules: Array(50).fill({ stat: "luk", op: "=", value: 1 }) }).rules.length, 12);
});

test("AND, OR, operators and missing stats", () => {
  const all = { join: "all", rules: [{ stat: "luk", op: ">=", value: 3 }, { stat: "watk", op: ">=", value: 15 }] };
  assert.deepEqual(rows.filter((r) => matches(r, all)).map((r) => r.name), ["A"]);
  const any = { ...all, join: "any" };
  assert.deepEqual(rows.filter((r) => matches(r, any)).map((r) => r.name), ["A", "B", "C"]);
  assert.deepEqual(rows.filter((r) => matches(r, { rules: [{ stat: "luk", op: "!=", value: 3 }] })).map((r) => r.name), ["B", "C", "D"], "a missing stat is 'not 3'");
  assert.deepEqual(rows.filter((r) => matches(r, { rules: [{ stat: "slots", op: "=", value: 0 }] })).map((r) => r.name), ["C"]);
  assert.equal(rows.filter((r) => matches(r, { rules: [] })).length, 4, "an empty filter passes all");
});

test("price per point and sorting put rows without the value last", () => {
  assert.equal(pricePerPoint(rows[0], "watk"), 5000); assert.equal(pricePerPoint(rows[3], "watk"), null); assert.equal(pricePerPoint({ price: 0, stats: { watk: 5 } }, "watk"), null);
  assert.deepEqual(filterRows(rows, null, { sort: "perPoint:watk" }).map((r) => r.name), ["A", "B", "C", "D"], "A and B tie at 5000 per point and keep their order; C is 10000; D has no W.ATK and goes last");
  assert.deepEqual(filterRows(rows, null, { sort: "price", dir: -1 }).map((r) => r.name), ["C", "A", "B", "D"]);
  assert.deepEqual(filterRows(rows, null, { sort: "stat:luk", dir: -1 }).map((r) => r.name), ["B", "A", "C", "D"]);
  assert.deepEqual(filterRows(rows, { rules: [{ stat: "luk", op: ">=", value: 3 }] }, { sort: "name" }).map((r) => r.name), ["A", "B"]);
});

test("describe and saved filters", () => {
  assert.equal(describe({ join: "any", rules: [{ stat: "luk", op: ">=", value: 3 }, { stat: "watk", op: ">", value: 9 }] }), "LUK at least 3 or W.ATK more than 9");
  assert.equal(describe(null), "no filter");
  let list = savedFilters.add([], "  Cheap LUK ", { rules: [{ stat: "luk", op: ">=", value: 3 }] });
  list = savedFilters.add(list, "Cheap LUK", { rules: [{ stat: "luk", op: ">=", value: 4 }] });
  assert.equal(list.length, 1); assert.equal(list[0].filter.rules[0].value, 4, "same name replaces");
  assert.equal(savedFilters.add(list, "  ", {}).length, 1, "no name, no save");
  assert.equal(savedFilters.remove(list, "Cheap LUK").length, 0);
  assert.deepEqual(savedFilters.normalize([{ name: "x", filter: 5 }, { nope: 1 }, null]), [{ name: "x", filter: { join: "all", rules: [] } }]);
});

test("toHubRules: the filter as the hub's rule text, junk dropped", () => {
  assert.deepEqual(toHubRules({ join: "any", rules: [{ stat: "luk", op: ">=", value: 5 }, { stat: "dex", op: "<=", value: 3 }, { stat: "bogus", op: ">=", value: 1 }, { stat: "slots", op: "!=", value: 0 }] }), { stats: "luk>=5,dex<=3,slots!=0", match: "any" });
  assert.deepEqual(toHubRules(null), { stats: "", match: "all" });
});
