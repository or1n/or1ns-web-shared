// Reprints the shared parts of every README from one source, so a change to the notice is one edit:
//   shared/docs/readme/transparency.md     -> between <!-- shared:begin --> and <!-- shared:end -->, in every repo
//   shared/docs/readme/credits-msclassic.md -> between <!-- credits:begin --> and <!-- credits:end -->, only in MSClassic repos
// A README without the markers gets them right under its title. Non-MSClassic READMEs lose an old credits block.
//   node shared/scripts/readme-blocks.mjs          (from web-apps; prints what changed, commits nothing)
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";

const SHARED = join(dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = join(SHARED, "..");
const note = readFileSync(join(SHARED, "docs", "readme", "transparency.md"), "utf8").trim();
const credits = readFileSync(join(SHARED, "docs", "readme", "credits-msclassic.md"), "utf8").trim();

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

const block = (k, body) => `<!-- ${k}:begin -->\n${body}\n<!-- ${k}:end -->`;
const re = (k) => new RegExp(`<!-- ${k}:begin -->[\\s\\S]*?<!-- ${k}:end -->\\n*`);
for (const repo of repos) {
  const file = join(repo, "README.md"); if (!existsSync(file)) continue;
  const rel = relative(ROOT, repo).replace(/\\/g, "/") || ".";
  const msclassic = rel.startsWith("msclassic/");
  let s = readFileSync(file, "utf8").replace(/\r\n/g, "\n"), o = s;
  if (re("shared").test(s)) s = s.replace(re("shared"), block("shared", note) + "\n\n");
  else { const m = s.match(/^# .*\n/m); const at = m ? m.index + m[0].length : 0; s = s.slice(0, at) + "\n" + block("shared", note) + "\n\n" + s.slice(at).replace(/^\n+/, ""); }
  if (msclassic) {
    if (re("credits").test(s)) s = s.replace(re("credits"), block("credits", credits) + "\n\n");
    else s = s.replace(re("shared"), (x) => x + block("credits", credits) + "\n\n");
  } else s = s.replace(re("credits"), "");
  if (s !== o) { writeFileSync(file, s); console.log("updated", rel); }
}
