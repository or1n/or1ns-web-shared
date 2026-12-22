import { test } from "node:test";
import assert from "node:assert/strict";
import { decide, initialState, summarize, shedPlan, migrateParseSetting, statusLine, hiddenWarning, FLOOR_FPS, CEIL_FPS } from "./perf-governor.mjs";

const run = (trace, setting = 0) => { let st = initialState(); const out = []; trace.forEach((inp, i) => { const d = decide(st, { setting, ...inp }, i); st = d.state; out.push(d); }); return out; };
const calm = { procMs: 4, lagMs: 5, pressure: "nominal" }, busy = { procMs: 80, lagMs: 150, pressure: "serious" };

test("summarize: median, p95, max; empty is zeros", () => {
  assert.deepEqual(summarize([]), { median: 0, p95: 0, max: 0 });
  assert.deepEqual(summarize([5, 1, 3, 2, 4]), { median: 3, p95: 5, max: 5 });
});
test("migrateParseSetting: old 1..9 and junk become automatic, 10..30 kept", () => {
  for (const v of [1, 9, 0, "", null, undefined, "x"]) assert.equal(migrateParseSetting(v), 0);
  assert.equal(migrateParseSetting(10), 10); assert.equal(migrateParseSetting(25.4), 25); assert.equal(migrateParseSetting(99), 30);
});
test("calm trace rises 2 fps per 5 good seconds up to 20, never beyond", () => {
  const o = run(Array(60).fill(calm)); assert.equal(o[4].fps, 12); assert.equal(o.at(-1).fps, CEIL_FPS); assert.ok(o.every((d) => d.fps <= CEIL_FPS && d.fps >= FLOOR_FPS));
});
test("busy trace falls to the 10 floor, then sheds work, never below 10", () => {
  const up = Array(60).fill(calm), o = run([...up, ...Array(8).fill(busy)]);
  const tail = o.slice(60); assert.equal(tail.at(-1).fps, 10); assert.equal(tail.at(-1).shed, 2); assert.ok(o.every((d) => d.fps >= FLOOR_FPS));
});
test("hysteresis: one slow second does not flap; alternating signals never move the rate", () => {
  const o = run([...Array(60).fill(calm), busy, ...Array(3).fill(calm), busy, calm, busy, calm]);
  const fps = o.slice(60).map((d) => d.fps); assert.ok(fps[0] < 20); assert.ok(Math.max(...fps) - Math.min(...fps) <= 4);
});
test("work comes back before the rate rises", () => {
  const o = run([...Array(60).fill(calm), ...Array(8).fill(busy), ...Array(12).fill(calm)]);
  const k = o.findIndex((d, i) => i > 67 && d.shed < 2); assert.ok(k > 0); assert.equal(o[k].fps, 10);
});
test("manual setting is used as it is and ignores load", () => {
  const o = run(Array(5).fill(busy), 25); assert.ok(o.every((d) => d.fps === 25 && d.reason === "manual"));
});
test("battery saver and hot CPU block any rise", () => {
  assert.equal(run(Array(30).fill({ ...calm, saver: true })).at(-1).fps, 10);
  assert.equal(run(Array(30).fill({ ...calm, pressure: "critical" })).at(-1).fps, 10);
});
test("hidden tab warns", () => { assert.equal(run([{ ...calm, hidden: true }])[0].warn, "hidden"); assert.match(hiddenWarning(true), /background/); assert.equal(hiddenWarning(false), ""); });
test("shedPlan keeps buffs every frame; log records changes; status line", () => {
  assert.deepEqual(shedPlan(0), { buffsEvery: 1, vitalsEvery: 1, mapEvery: 1 }); assert.equal(shedPlan(9).mapEvery, 10); assert.equal(shedPlan(2).buffsEvery, 1);
  const o = run(Array(6).fill(calm)); assert.equal(o[5].state.log.length, 1);
  assert.match(statusLine({ capFps: 17.5, readFps: 12, procMs: 3.2, dropped: 1, pressure: "fair", reason: "steady" }), /Capture 17\.5 fps, read 12\.0 fps, 3\.2 ms a frame, dropped 1, pressure fair/);
});
