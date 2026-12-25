import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("the plain table is in the shared library, with right-aligned number cells", () => {
  const css = readFileSync(new URL("../design/forms.css", import.meta.url), "utf8");
  assert.match(css, /\.ui-table \{/);
  assert.match(css, /\.ui-table :is\(th, td\):is\(\.num, \.r\)/);
});
