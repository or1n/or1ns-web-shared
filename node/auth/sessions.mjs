// Server-side sessions (C1). The browser holds only a random token in a cookie; the server keeps a SHA-256 hash of it, so a leaked
// store cannot be replayed. Idle and absolute timeouts, rotation on login (always a new token), revocation by token or by user.
import { createHash, randomBytes } from "node:crypto";

const hash = (t) => createHash("sha256").update(String(t)).digest("hex");

/** @param {{ idleMs?: number, absoluteMs?: number, now?: () => number, max?: number }} [o] */
export function createSessionStore({ idleMs = 30 * 60e3, absoluteMs = 12 * 3600e3, now = Date.now, max = 10000 } = {}) {
  /** @type {Map<string, { user: any, csrf: string, created: number, seen: number }>} */
  const byHash = new Map();
  const expired = (s, t) => t - s.seen > idleMs || t - s.created > absoluteMs;
  return {
    /** A new session for a user. Pass the old token (if any) to end it: login always rotates. */
    create(user, oldToken = "") {
      if (oldToken) byHash.delete(hash(oldToken));
      const t = now();
      if (byHash.size >= max) { for (const [k, s] of byHash) if (expired(s, t)) byHash.delete(k); if (byHash.size >= max) byHash.delete(byHash.keys().next().value); }
      const token = randomBytes(32).toString("base64url"), csrf = randomBytes(24).toString("base64url");
      byHash.set(hash(token), { user, csrf, created: t, seen: t });
      return { token, csrf, maxAgeS: Math.floor(absoluteMs / 1000) };
    },
    /** The session for a token, or null (unknown, expired, revoked). Touches the idle timer. */
    get(token) {
      if (!token) return null;
      const h = hash(token), s = byHash.get(h);
      if (!s) return null;
      const t = now();
      if (expired(s, t)) { byHash.delete(h); return null; }
      s.seen = t;
      return s;
    },
    revoke: (token) => byHash.delete(hash(token || "")),
    /** End every session of a user (for example when an admin removes them). Returns how many. */
    revokeUser(user) { let n = 0; for (const [k, s] of byHash) if (s.user === user || s.user?.id === user?.id) { byHash.delete(k); n++; } return n; },
    size: () => byHash.size,
  };
}
