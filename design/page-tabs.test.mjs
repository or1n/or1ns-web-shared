import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("app sections sit in <main>, never in the app header", () => {
  for (const app of ["app-inventory", "bookkeeping", "finance", "home-inventory", "planner", "resume", "splitter", "invoices"]) {
    const page = readFileSync(new URL(`../../${app === "invoices" ? "mono-backoffice/apps" : "apps"}/${app}/index.html`, import.meta.url), "utf8");
    const header = /<header class="topbar[\s\S]*?<\/header>/.exec(page)?.[0] || "";
    assert.doesNotMatch(header, /class="tabs\b/, app);
  }
});
