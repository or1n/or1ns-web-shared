import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("app sections sit in <main>, never in the app header", () => {
  for (const app of ["app-inventory", "bookkeeping", "finance", "home-inventory", "invoices", "planner", "resume", "splitter"]) {
    const page = readFileSync(new URL(`../../personal/${app}/index.html`, import.meta.url), "utf8");
    const header = /<header class="topbar[\s\S]*?<\/header>/.exec(page)?.[0] || "";
    assert.doesNotMatch(header, /class="tabs\b/, app);
  }
});
