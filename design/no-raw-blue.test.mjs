// Gate: no new raw blue-range hex colour in the CSS (hue 190-260, saturation over 20 %). Blues come from the tokens (--info, --mp, --accent ...).
// KNOWN lists the blues that exist today (game art, charts, semantic stat colours); a file may only hold fewer, never more.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const ROOT = new URL("../../", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const SKIP = new Set(["node_modules", "vendor", ".git", "data", "potion-market", "archive"]);
const PALETTE = /(?:tokens[\\/]|tokens\.css$|\.generated\.|palette-|themes[\\/]|atlas)/;
const KNOWN = JSON.parse(readFileSync(new URL("./no-raw-blue.known.json", import.meta.url), "utf8"));

function* css(dir) {
  for (const n of readdirSync(dir)) {
    if (SKIP.has(n)) continue;
    const p = join(dir, n), s = statSync(p);
    if (s.isDirectory()) yield* css(p); else if (n.endsWith(".css")) yield p;
  }
}
export function isBlue(hex) {
  let h = hex.slice(1); if (h.length === 3) h = [...h].map((c) => c + c).join("");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (d < 0.12) return false;
  const hue = (((mx === r ? (g - b) / d : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60) + 360) % 360;
  const l = (mx + mn) / 2, sat = d / (1 - Math.abs(2 * l - 1));
  return sat > 0.2 && hue >= 190 && hue <= 260;
}

test("no new raw blue hex colours outside the token and palette files", () => {
  const found = {};
  for (const f of css(ROOT)) {
    const rel = relative(ROOT, f).split(sep).join("/");
    if (PALETTE.test(rel)) continue;
    const n = (readFileSync(f, "utf8").match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g) || []).filter(isBlue).length;
    if (n) found[rel] = n;
  }
  for (const [f, n] of Object.entries(found)) assert.ok(n <= (KNOWN[f] ?? 0), `${f}: ${n} raw blue colours, allowed ${KNOWN[f] ?? 0}. Use a token (--info, --mp, --accent).`);
});
