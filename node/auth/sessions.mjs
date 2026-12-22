// Server-side sessions (C1). The browser holds only a random token in a cookie; the server keeps a SHA-256 hash of it, so a leaked
// store cannot be replayed. Idle and absolute timeouts, rotation on login (always a new token), revocation by token or by user.
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, renameSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

const hash = (t) => createHash("sha256").update(String(t)).digest("hex");

/** @param {{ idleMs?: number, absoluteMs?: number, now?: () => number, max?: number, file?: string, touchSaveMs?: number }} [o] */
export function createSessionStore({ idleMs = 30 * 60e3, absoluteMs = 12 * 3600e3, now = Date.now, max = 10000, file = "", touchSaveMs = 60e3 } = {}) {
  /** @type {Map<string, { user: any, csrf: string, created: number, seen: number }>} */
  const byHash = new Map();
  const expired = (s, t) => t - s.seen > idleMs || t - s.created > absoluteMs;
  // T12: with `file`, sessions survive a restart. Only token hashes are kept (a leaked file cannot be replayed as a cookie); expired ones are dropped on load.
  // Written whole through a temp file and a rename, on every create/revoke, and at most every touchSaveMs for plain activity.
  let lastSave = 0;
  const save = () => { if (!file) return; try { mkdirSync(dirname(file), { recursive: true }); const tmp = file + ".tmp"; writeFileSync(tmp, JSON.stringify([...byHash]), { mode: 0o600 }); renameSync(tmp, file); lastSave = now(); } catch { /* a full disk must not log everyone out: the memory copy still works */ } };
  if (file) { try { const t = now(); for (const [k, s] of JSON.parse(readFileSync(file, "utf8"))) if (typeof k === "string" && s && !expired(s, t)) byHash.set(k, s); } catch { /* no file yet, or unreadable: start empty */ } }
  return {
    /** A new session for a user. Pass the old token (if any) to end it: login always rotates. */
    create(user, oldToken = "") {
      if (oldToken) byHash.delete(hash(oldToken));
      const t = now();
      if (byHash.size >= max) { for (const [k, s] of byHash) if (expired(s, t)) byHash.delete(k); if (byHash.size >= max) byHash.delete(byHash.keys().next().value); }
      const token = randomBytes(32).toString("base64url"), csrf = randomBytes(24).toString("base64url");
      byHash.set(hash(token), { user, csrf, created: t, seen: t });
      save();
      return { token, csrf, maxAgeS: Math.floor(absoluteMs / 1000) };
    },
    /** The session for a token, or null (unknown, expired, revoked). Touches the idle timer. */
    get(token) {
      if (!token) return null;
      const h = hash(token), s = byHash.get(h);
      if (!s) return null;
      const t = now();
      if (expired(s, t)) { byHash.delete(h); save(); return null; }
      s.seen = t;
      if (file && t - lastSave > touchSaveMs) save();
      return s;
    },
    revoke: (token) => { const r = byHash.delete(hash(token || "")); if (r) save(); return r; },
    /** End every session of a user (for example when an admin removes them). Returns how many. */
    revokeUser(user) { let n = 0; for (const [k, s] of byHash) if (s.user === user || s.user?.id === user?.id) { byHash.delete(k); n++; } if (n) save(); return n; },
    size: () => byHash.size,
  };
}
