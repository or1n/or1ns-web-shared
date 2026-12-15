// A small fixed-window counter for login attempts (C1), used per account and per address, on top of the guard's per-address bucket.
/** @param {{ max?: number, windowMs?: number, now?: () => number }} [o] */
export function createLimiter({ max = 5, windowMs = 15 * 60e3, now = Date.now } = {}) {
  /** @type {Map<string, { n: number, until: number }>} */
  const m = new Map();
  return {
    /** Count one attempt. Returns { ok, retryAfterS }. */
    hit(key) {
      const t = now(); let e = m.get(key);
      if (!e || t >= e.until) { e = { n: 0, until: t + windowMs }; m.set(key, e); }
      e.n++;
      if (m.size > 5000) for (const [k, v] of m) if (t >= v.until) m.delete(k);
      return e.n > max ? { ok: false, retryAfterS: Math.ceil((e.until - t) / 1000) } : { ok: true, retryAfterS: 0 };
    },
    reset: (key) => m.delete(key),
  };
}
