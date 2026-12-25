import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_CITIZEN, getCitizen, setCitizen, bindCitizenBox } from "./citizen.mjs";

const box = new Map();
globalThis.localStorage = /** @type {any} */ ({ getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) });
test("defaults, then a change in the box is saved", () => {
  assert.equal(getCitizen().town, DEFAULT_CITIZEN.town);
  setCitizen({ town: "Ellinia" });
  assert.equal(getCitizen().grade, DEFAULT_CITIZEN.grade);
  let on, got;
  bindCitizenBox(/** @type {any} */ ({ addEventListener: (_e, f) => { on = f; } }), (c) => { got = c; });
  on({ target: { dataset: { cz: "grade" }, value: "7" } });
  assert.equal(got.grade, 7); assert.equal(getCitizen().grade, 7);
});
