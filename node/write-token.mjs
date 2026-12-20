// G7: a few sensitive writes (stop the hub, open a folder, file a bug report with the owner's GitHub login) are refused when they
// come from something that is not a web page of ours, unless the caller shows the local write token. Pages and the extension send an
// Origin header that writeRefusal already checks; a bare script, curl or a program on this PC sends none, so it needs the token.
// The token is a random file in the user data folder (created on first use). It keeps strangers and pasted commands out; it is not a
// defence against malware running as you, who can read the file too. Clients send it as the X-MSC-Token header.
import { randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { readLocalRoot } from "./userdir.mjs";

// everything that stops the hub, opens a folder, files a bug report with your GitHub login, or drives the overlays and the buff alerts from outside a web page
// the /api/buffwatch/* names are old aliases (the hub rewrites them to /api/mwatch/*); removable with the alias release
export const TOKEN_PATHS = ["/api/mwatch/open", "/api/mwatch/press", "/api/mwatch/command", "/api/mwatch/arm", "/api/mwatch/sendkey", "/api/shutdown", "/api/buffwatch/open", "/api/feedback", "/api/buffwatch/press", "/api/buffwatch/command", "/api/buffwatch/arm", "/api/buffwatch/sendkey", "/api/overlay/alert", "/api/game/extract", "/api/ext/revoke", "/api/ext/allow"];
export const tokenFile = () => join(readLocalRoot(), "write-token");

let cached = "";
/** The token; creates the file when it is missing. */
export function writeToken(file = tokenFile()) {
  if (cached && file === tokenFile()) return cached;
  let t = "";
  try { if (existsSync(file)) t = readFileSync(file, "utf8").trim(); } catch { /* make a new one */ }
  if (!/^[0-9a-f]{64}$/.test(t)) {
    t = randomBytes(32).toString("hex");
    try { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, t + "\n", { mode: 0o600 }); } catch { /* unwritable: the token still works for this process */ }
  }
  if (file === tokenFile()) cached = t;
  return t;
}

/** Returns "" when allowed, else the reason. Only writes without an Origin to a sensitive path are checked. */
export function tokenRefusal(req, path, token = writeToken()) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return "";
  if (req.headers.origin) return "";   // a page or the extension: writeRefusal has already judged its origin
  if (!TOKEN_PATHS.some((p) => path === p || path.startsWith(p + "/"))) return "";
  const got = Buffer.from(String(req.headers["x-msc-token"] || "")), want = Buffer.from(token);
  return got.length === want.length && timingSafeEqual(got, want) ? "" : "this write needs the local write token (X-MSC-Token)";
}
