// One profile for every app of a suite: your own, or the made-up example (jane-doe). Kept in profile.json in the suite's
// data folder (private, never in a repository). Until that file exists every app keeps picking its own default. Logging in
// will later replace this choice, so apps only ever ask here.
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

export const DEMO = "jane-doe";
const NAME = /^[a-z0-9][a-z0-9-]{0,30}$/;
const file = (root) => join(root, "profile.json");
const stored = (root) => { try { return JSON.parse(readFileSync(file(root), "utf8")); } catch { return null; } };
const own = (n) => typeof n === "string" && NAME.test(n) && n !== DEMO && n !== "main" && n !== "demo";

/** The name of your own profile: the stored one, else the first one any app has a folder for, else none. */
export function ownProfile(root) {
  const kept = stored(root)?.own;
  if (own(kept)) return kept;
  if (!existsSync(root)) return null;
  const names = readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).flatMap((d) => {
    const all = join(root, d.name, "profiles");
    return existsSync(all) ? readdirSync(all).filter(own) : [];
  });
  return names.sort()[0] ?? null;
}

/** What the header shows. */
export function profileState(root) {
  const mine = ownProfile(root);
  return { own: mine, demo: DEMO, active: mine && !stored(root)?.demo ? mine : DEMO };
}

/** The profile every app opens with, or null when no choice has been stored yet. @param {string} root the suite's data folder */
export const chosenProfile = (root) => (stored(root) ? profileState(root).active : null);

/** Stores the choice; false when the name is neither your own profile nor the example. */
export function setProfile(root, name) {
  const mine = ownProfile(root);
  if (name !== DEMO && (!mine || name !== mine)) return false;
  mkdirSync(root, { recursive: true });
  writeFileSync(file(root), JSON.stringify({ own: mine, demo: name === DEMO }));
  return true;
}
