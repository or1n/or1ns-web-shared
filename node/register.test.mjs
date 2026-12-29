import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cleanRecord, createRegister } from "./register.mjs";

const FIELDS = [{ id: "name", type: "text", required: true, max: 10 }, { id: "price", type: "money" }, { id: "bought", type: "date" }, { id: "years", type: "int", min: 1, max: 20 }, { id: "period", type: "select", options: ["year", "month"] }];

test("values are checked and turned into stored values", () => {
  assert.deepEqual(cleanRecord(FIELDS, { name: " Lens ", price: "1.234,50", bought: "2026-02-28", years: "5", period: "year", extra: "x" }), { name: "Lens", price: 123450, bought: "2026-02-28", years: 5, period: "year" });
  for (const bad of [{ name: "" }, { name: "x".repeat(11) }, { name: "a", price: "-1" }, { name: "a", bought: "2026-02-30" }, { name: "a", years: "0" }, { name: "a", period: "week" }])
    assert.throws(() => cleanRecord(FIELDS, bad), JSON.stringify(bad));
});

test("add, change and delete; the example keeps its records once changed", async () => {
  const dir = mkdtempSync(join(tmpdir(), "register-"));
  try {
    const reg = createRegister({ dir, name: "things", fields: FIELDS, demo: () => [{ name: "Example" }] });
    assert.deepEqual(reg.list("jane-doe").map((r) => r.id), ["demo-1"]);
    await reg.save("jane-doe", { name: "Second" });
    assert.equal(reg.list("jane-doe").length, 2);
    await reg.save("main", { name: "Mine" });
    const [r] = reg.list("main");
    await reg.save("main", { id: r.id, name: "Renamed" });
    assert.equal(reg.list("main")[0].name, "Renamed");
    await assert.rejects(() => reg.save("main", { id: "nope", name: "a" }), /Not found/);
    await reg.remove("main", r.id);
    assert.deepEqual(reg.list("main"), []);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
