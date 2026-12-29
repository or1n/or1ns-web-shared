// Keeps the "how this is made" note the same in every README, as the last block, from shared/docs/readme/transparency-web-apps-shared.md.
// The layout it sits in is shared/docs/readme/readme-standard-web-apps-shared.md.
//   node shared/scripts/readme-blocks.mjs          (from web-apps; prints what changed, commits nothing)
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";

const SHARED = join(dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = join(SHARED, "..");
const note = readFileSync(join(SHARED, "docs", "readme", "transparency-web-apps-shared.md"), "utf8").trim();

// every git repo up to 4 folders deep
const repos = [];
(function walk(dir, depth) {
  if (existsSync(join(dir, ".git"))) repos.push(dir);
  if (depth === 4) return;
  for (const n of readdirSync(dir)) {
    if (n.startsWith(".") || n === "node_modules" || n === "data" || n === "bin" || n === "obj" || n === "dist") continue;
    const p = join(dir, n); try { if (statSync(p).isDirectory()) walk(p, depth + 1); } catch { /* unreadable */ }
  }
})(ROOT, 0);

const block = `<!-- shared:begin -->\n${note}\n<!-- shared:end -->\n`;
const re = /\n*<!-- shared:begin -->[\s\S]*?<!-- shared:end -->\n*/;
for (const repo of repos) {
  const file = join(repo, "README.md"); if (!existsSync(file)) continue;
  const rel = relative(ROOT, repo).replace(/\\/g, "/") || ".";
  const old = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const s = old.replace(re, "\n\n").trimEnd() + "\n\n" + block;
  if (s !== old) { writeFileSync(file, s); console.log("updated", rel); }
}
