import test from "node:test";
import assert from "node:assert/strict";
import { splitCsvLine, parseNumber, parseCsv, readFiles } from "./csv.mjs";

test("fields with quotes and commas", () => {
  assert.deepEqual(splitCsvLine('a,"b,c","d ""e""",'), ["a", "b,c", 'd "e"', ""]);
});
test("numbers as market sites write them", () => {
  assert.deepEqual(["1,745", "~139", "12.2K", "2.36M", "1.36B", "−7%", "–", "No data", null, "abc"].map(parseNumber), [1745, 139, 12200, 2360000, 1360000000, -7, null, null, null, null]);
});
test("whole files: BOM, sort arrows, blank lines, no rows", async () => {
  assert.deepEqual(parseCsv("\uFEFFName ▲,Price\r\n\r\nApple,5\r\n"), { headers: ["Name", "Price"], rows: [{ Name: "Apple", Price: "5" }] });
  assert.throws(() => parseCsv("Name\n"), /no data rows/);
  assert.deepEqual(await readFiles([{ name: "a.csv", text: async () => "x" }]), [{ name: "a.csv", text: "x" }]);
});

test("written cells are quoted and never start a formula", async () => {
  const { csvCell, toCsv } = await import("./csv.mjs");
  for (const bad of ["=1+1", "+1", "-1", "@a", "  =x", String.fromCharCode(9) + "x"]) assert.ok(csvCell(bad).replace('"', "").startsWith("'"), bad);
  assert.equal(csvCell(-5), "-5");
  assert.equal(csvCell('a,"b"'), '"a,""b"""');
  assert.equal(toCsv(["a"], [[1]]).slice(1).split(String.fromCharCode(13, 10)).join("|"), "a|1|");
});
