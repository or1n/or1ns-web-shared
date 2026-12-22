import { test } from "node:test";
import assert from "node:assert/strict";
import { ICON_NAMES, uiIcon } from "./ui-icons.mjs";

test("every icon name makes a template", () => {
  assert.ok(ICON_NAMES.length >= 10);
  for (const n of ICON_NAMES) assert.ok(uiIcon(n));
});
