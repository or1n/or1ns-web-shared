import test from "node:test";
import assert from "node:assert/strict";
import { defaultPeriod, periodRange, stepPeriod, periodLabel } from "./period-picker.mjs";

test("ranges per mode", () => {
  assert.deepEqual(periodRange({ mode: "month", at: "2024-02" }), { from: "2024-02-01", to: "2024-02-29" });
  assert.deepEqual(periodRange({ mode: "quarter", at: "2026-Q4" }), { from: "2026-10-01", to: "2026-12-31" });
  assert.deepEqual(periodRange({ mode: "year", at: "2025" }), { from: "2025-01-01", to: "2025-12-31" });
  assert.deepEqual(periodRange({ mode: "last3" }, "2026-02-10"), { from: "2025-12-01", to: "2026-02-10" });
  assert.deepEqual(periodRange({ mode: "last12" }, "2026-12-24"), { from: "2026-01-01", to: "2026-12-24" });
  assert.deepEqual(periodRange({ mode: "all" }), {});
  assert.deepEqual(periodRange({ mode: "range", from: "2026-01-05", to: "" }), { from: "2026-01-05" });
});
test("stepping crosses years", () => {
  assert.equal(stepPeriod({ mode: "month", at: "2026-01" }, -1).at, "2025-12");
  assert.equal(stepPeriod({ mode: "quarter", at: "2026-Q4" }, 1).at, "2027-Q1");
  assert.equal(stepPeriod({ mode: "quarter", at: "2026-Q1" }, -1).at, "2025-Q4");
  assert.equal(stepPeriod({ mode: "year", at: "2026" }, -1).at, "2025");
});
test("a mode starts at the newest data, own dates keep what was shown", () => {
  assert.equal(defaultPeriod("quarter", "2026-05-02").at, "2026-Q2");
  assert.deepEqual(defaultPeriod("range", "2026-05-02", { mode: "month", at: "2026-03" }), { mode: "range", from: "2026-03-01", to: "2026-03-31" });
  assert.equal(periodLabel({ mode: "quarter", at: "2026-Q2" }), "Q2 2026");
});
