import test from "node:test";
import assert from "node:assert/strict";
import { LIBRARY_LABELS } from "./library-view.mjs";

test("every size source a library card can carry has a label", () => {
  for (const source of ["measured", "maker", "estimated"]) assert.ok(LIBRARY_LABELS[source]);
});
