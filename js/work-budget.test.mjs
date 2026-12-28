import test from "node:test";
import assert from "node:assert/strict";
import { createWorkBudget } from "./work-budget.mjs";

const rig = (opts) => {
  const clock = { t: 0 };
  const budget = createWorkBudget({ ...opts, now: () => clock.t });
  const job = (ms) => () => { clock.t += ms; return ms; };
  return { clock, budget, job };
};

test("expensive jobs never take more than their share of the thread, however many ask", () => {
  const { clock, budget, job } = rig({ share: 0.25, burstMs: 50 });
  let spent = 0;
  for (let look = 0; look < 200; look++) {
    budget.pass();
    for (let key = 0; key < 9; key++) spent += budget.run(key, job(30)).value ?? 0;
    clock.t += 100;
  }
  assert.ok(spent / clock.t <= 0.27, `share taken: ${spent / clock.t}`);
  assert.ok(spent / clock.t >= 0.15, "the budget is still used");
});

test("every asker gets its turn, the longest waiting first", () => {
  const { clock, budget, job } = rig({ share: 0.25, burstMs: 30 });
  const ran = new Map();
  for (let look = 0; look < 90; look++) {
    budget.pass();
    for (let key = 0; key < 9; key++) if (budget.run(key, job(30)).ran) ran.set(key, (ran.get(key) || 0) + 1);
    clock.t += 100;
  }
  assert.equal(ran.size, 9);
  assert.ok(Math.max(...ran.values()) - Math.min(...ran.values()) <= 1, [...ran.values()].join(","));
});

test("an asker that stopped asking does not hold the others up", () => {
  const { clock, budget, job } = rig({ share: 0.5, burstMs: 10 });
  budget.pass(); budget.run("a", job(40)); budget.run("b", job(40));   // a runs, b waits
  clock.t += 1000;
  budget.pass(); assert.equal(budget.run("c", job(1)).ran, false);   // b may still ask in this pass
  budget.pass(); assert.equal(budget.run("c", job(1)).ran, true);
});

test("an urgent job runs at once and is paid for afterwards", () => {
  const { budget, job } = rig({ share: 0.25, burstMs: 10 });
  budget.pass(); budget.run("a", job(100));
  assert.equal(budget.run("b", job(5)).ran, false);
  assert.equal(budget.run("b", job(5), { urgent: true }).ran, true);
});
