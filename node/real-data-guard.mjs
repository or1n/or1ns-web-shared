// Guard for the Personal apps: real profile data lives outside the repo (Personal user data folder) and must never be tracked by git.
// Used by each app's tests/profile-guard.test.mjs. Only paths and the .gitignore are checked, never file contents.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** Tracked paths that look like real profile storage. */
export const REAL_DATA_PATTERNS = [
  /(^|\/)data\//,
  /(^|\/)profiles\//,
  /(^|\/)userdata\//i,
  /(^|\/)backups\//,
  /(^|\/)photos\//,
  /\.(db|sqlite|db-wal|db-shm)$/i,
  /(^|\/)(cv|invoices|splitter|home-inventory|tasks|profiles)\.json$/,
  /(^|\/)ext-tokens\.json$/,
  /PersonalSuite/,
];

/** @param {string} appDir @param {RegExp[]} [allow] tracked paths that are public on purpose (for example a software catalogue)
 *  @returns {string[]} tracked paths that match real profile storage */
export function trackedRealData(appDir, allow = []) {
  const out = execFileSync("git", ["ls-files", "-z"], { cwd: appDir, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return out.split("\0").filter(Boolean)
    .filter((p) => !p.startsWith("tests/") && !p.startsWith("docs/screenshots/"))
    .filter((p) => REAL_DATA_PATTERNS.some((re) => re.test(p)) && !allow.some((re) => re.test(p)));
}

/** True when the app's .gitignore ignores its data folder. */
export function ignoresData(appDir) {
  const lines = readFileSync(join(appDir, ".gitignore"), "utf8").split(/\r?\n/).map((l) => l.trim());
  return lines.some((l) => /^\/?data\/?(\*)?$/.test(l) || /^data\/profiles\/?$/.test(l));
}
