import assert from "node:assert/strict";
import { arrange, move, places, resize } from "./bento-math.mjs";
const lim = { wide: { min: 2 }, small: { max: 1 } };
let s = arrange(["a", "b", "wide", "small"], {}, { cols: 3, limits: lim });
assert.deepEqual(s.order, ["a", "b", "wide", "small"]);
assert.equal(s.span.wide, 2, "a wide block starts at its minimum"); assert.equal(s.span.a, 1);
// saved order wins, unknown ids drop, new ids go last
s = arrange(["a", "b", "c"], { order: ["c", "x", "a"], span: { a: 9, b: 0 } }, { cols: 3 });
assert.deepEqual(s.order, ["c", "a", "b"]); assert.equal(s.span.a, 3, "span is capped at the columns"); assert.equal(s.span.b, 1);
assert.deepEqual(move(["a", "b", "c"], "a", 1), ["b", "a", "c"]);
assert.deepEqual(move(["a", "b", "c"], "a", -1), ["a", "b", "c"], "cannot move past the start");
assert.deepEqual(move(["a", "b", "c"], "c", 5), ["a", "b", "c"]);
// resize never goes under a block's minimum or over its maximum
assert.equal(resize({ wide: 2 }, "wide", -1, { limits: lim }).wide, 2);
assert.equal(resize({ small: 1 }, "small", 1, { limits: lim }).small, 1);
assert.equal(resize({ a: 3 }, "a", 1, { cols: 3 }).a, 3);
assert.equal(resize({ a: 1 }, "a", 1, { cols: 3 }).a, 2);
console.log("bento layout tests passed");

// a two-column row that is not a block stays where the page puts it: the blocks only trade the places blocks have
assert.deepEqual(places(["a", null, "b", "c", null], ["a", "b", "c"]), [0, 1, 2, 3, 4]);
assert.deepEqual(places(["a", null, "b", "c"], ["c", "a", "b"]), [2, 1, 3, 0]);
assert.deepEqual(places([null, "a"], ["gone", "a"]), [0, 1]);
