import { test } from "node:test";
import assert from "node:assert/strict";
import { snap, stepValue, parseTyped, wheelValue } from "./number-field.mjs";

const o = { min: 0, max: 100, step: 0.5 };
test("snap and clamp", () => {
  assert.equal(snap(10.3, o), 10.5); assert.equal(snap(-4, o), 0); assert.equal(snap(250, o), 100); assert.equal(snap("x", o), 0);
  assert.equal(snap(0.30000000000000004, { min: 0, max: 1, step: 0.1 }), 0.3);
});
test("steps, shift x10, clamped", () => {
  assert.equal(stepValue(10, 1, o), 10.5); assert.equal(stepValue(10, -1, o), 9.5); assert.equal(stepValue(10, 1, o, true), 15);
  assert.equal(stepValue(99.8, 1, o), 100); assert.equal(stepValue(1, -1, o, true), 0);
});
test("wheel up raises, down lowers", () => {
  assert.equal(wheelValue(10, -100, o, false), 10.5); assert.equal(wheelValue(10, 100, o, false), 9.5); assert.equal(wheelValue(10, -100, o, true), 15);
});
test("typed text", () => {
  assert.equal(parseTyped("12,5", o), 12.5); assert.equal(parseTyped("-3", o), 0); assert.equal(parseTyped("500", o), 100);
  assert.equal(parseTyped("", o), null); assert.equal(parseTyped("-", o), null); assert.equal(parseTyped("1.", o), null); assert.equal(parseTyped("abc", o), null);
  assert.equal(parseTyped("-5", { min: -50, max: 50 }), -5);
});

test("typing is applied only once the number is inside the limits", async () => {
  const { liveTyped } = await import("./number-field.mjs");
  const o = { min: 5, max: 100 };
  assert.equal(liveTyped("3", o), null); assert.equal(liveTyped("30", o), 30); assert.equal(liveTyped("300", o), null); assert.equal(liveTyped("-", o), null); assert.equal(liveTyped("7,5", o), 7.5);
});
