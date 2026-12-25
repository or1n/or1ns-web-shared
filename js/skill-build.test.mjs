import "./no-dom.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { fitLevels, usedSP, buffSeconds, fmtSeconds } from "./skill-build.mjs";

const data = { jobs: [{ job: "rogue", sp: 10, skills: [{ name: "A", max: 8 }, { name: "B", max: 8 }] }] };
test("levels stay within the skill max and the job's points", () => {
  assert.deepEqual(fitLevels(data, { A: 20, B: 8 }), { A: 8, B: 2 });
  assert.equal(usedSP(data, { A: 8, B: 2 }, "rogue"), 10);
});
test("buff time", () => {
  assert.equal(buffSeconds({ durations: [30, 60] }, 5), 60);
  assert.equal(buffSeconds({ durations: [30] }, 0), null);
  assert.equal(fmtSeconds(90), "1 min 30 s");
  assert.equal(fmtSeconds(null), "");
});
