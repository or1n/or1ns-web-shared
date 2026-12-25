// Duplicate styling that can never apply stays out of the shared stylesheets.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// only what the suite stylesheets import: a sheet linked on its own (site.css on Monoframe) has no components-base.css, so its radii are real
const imports = (f) => [...readFileSync(new URL(f, import.meta.url), "utf8").matchAll(/^@import url\("([\w-]+\.css)"\)/gm)].flatMap((m) => [m[1], ...imports(m[1])]);
const files = [...new Set(["ui.css", "ui-personal.css", "ui-monoframe.css"].flatMap(imports))];
const read = (f) => readFileSync(new URL(f, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
/** innermost rules as { at: the @-blocks around it, sel, props } */
function rules(css) {
  const out = [], stack = [];
  let buf = "";
  for (const c of css) {
    if (c === "{") { stack.push(buf.trim()); buf = ""; }
    else if (c === "}") {
      const sel = stack.pop() || "";
      if (!sel.startsWith("@")) out.push({ at: stack.join(" "), sel: sel.replace(/\s+/g, " ").replace(/^.*?;\s*/, ""), props: buf.split(";").filter((d) => d.includes(":")).map((d) => ({ name: d.slice(0, d.indexOf(":")).trim(), important: /!important\s*$/.test(d) })) });
      buf = "";
    } else buf += c;
  }
  return out;
}

test("no border-radius that components-base.css overrides (it forces var(--radius) on every element)", () => {
  assert.match(read("components-base.css"), /\*, \*::before, \*::after \{ border-radius: var\(--radius\) !important/);
  const dead = [];
  for (const f of files) for (const r of rules(read(f))) {
    if ([...r.sel.matchAll(/::([a-zA-Z-]+)/g)].some((m) => m[1] !== "before" && m[1] !== "after")) continue;   // thumbs and tracks are not matched by *
    if (r.props.some((p) => /^border(-[a-z]+-[a-z]+)?-radius$/.test(p.name) && !p.important)) dead.push(`${f}: ${r.sel}`);
  }
  assert.deepEqual(dead, []);
});

test("shell.css has one rule for each selector of the stacked parts", () => {
  const seen = rules(read("shell.css")).filter((r) => !r.at).map((r) => r.sel);
  for (const sel of ['.frame[data-nav="left"] > .app-layout', '.frame[data-nav="right"] > .app-layout', '.frame[data-nav="left"] .topbar, .frame[data-nav="right"] .topbar', '.frame[data-nav="top"] .topbar',
    '.frame[data-nav="left"] #site-footer', ".brand__text", ".source-bar__main", ".hdr-controls", ".hdr-row", ".hdr-row--cursor .cursor-size"]) assert.equal(seen.filter((s) => s === sel).length, 1, sel);
});

test("reduced motion for every element is written once", () => {
  const hits = files.filter((f) => rules(read(f)).some((r) => r.at.includes("prefers-reduced-motion") && r.sel === "*, *::before, *::after"));
  assert.deepEqual(hits, ["components-feedback.css"]);
});
