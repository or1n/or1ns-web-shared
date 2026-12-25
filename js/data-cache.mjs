// Stale-while-revalidate cache for STATIC data (game maps, monsters, catalogues). One call: `cached(key, fetcher, { version, ttl, onFresh })`.
// Cached data is returned at once, even when old; an old entry is refreshed in the background and `onFresh(data)` is called when the new copy arrives.
// Versioned keys: change `version` (the app's data shape) and old entries are ignored and replaced. Size cap and expiry: the oldest entries go first.
// Never cache personal data, secrets or live market prices (prices stay server truth, read fresh): `personal: true` is refused.
// Storage is injected: `idbStorage()` in the browser (IndexedDB, large JSON), `memoryStorage()` in tests and as the fallback when IndexedDB is blocked.
//   const maps = await cached("maps", () => hub("/api/game/maps?limit=1000", { ttl: 0 }), { version: "1", ttl: 24 * 3600e3, onFresh: redraw });

/** @typedef {{ get(k: string): Promise<any>, set(k: string, v: any): Promise<void>, delete(k: string): Promise<void>, entries(): Promise<Array<[string, any]>> }} Storage */

/** In-memory storage: tests, and the fallback when IndexedDB is not available. @returns {Storage} */
export function memoryStorage() {
  const m = new Map();
  return { async get(k) { return m.get(k); }, async set(k, v) { m.set(k, v); }, async delete(k) { m.delete(k); }, async entries() { return [...m.entries()]; } };
}

/** IndexedDB storage (one object store). Falls back to memory when it cannot open. @param {string} [name] @returns {Storage} */
export function idbStorage(name = "msc-data-cache.v1") {
  /** @type {Promise<IDBDatabase | null> | null} */ let dbp = null;
  const open = () => dbp || (dbp = new Promise((res) => {
    try {
      const rq = indexedDB.open(name, 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore("kv");
      rq.onsuccess = () => res(rq.result); rq.onerror = () => res(null); rq.onblocked = () => res(null);
    } catch { res(null); }
  }));
  const mem = memoryStorage();
  /** @template T @param {IDBTransactionMode} mode @param {(s: IDBObjectStore) => IDBRequest<T>} f @returns {Promise<T | undefined>} */
  const run = async (mode, f) => {
    const db = await open(); if (!db) return undefined;
    return new Promise((res) => { try { const rq = f(db.transaction("kv", mode).objectStore("kv")); rq.onsuccess = () => res(rq.result); rq.onerror = () => res(undefined); } catch { res(undefined); } });
  };
  return {
    async get(k) { const db = await open(); return db ? run("readonly", (s) => s.get(k)) : mem.get(k); },
    async set(k, v) { const db = await open(); if (db) await run("readwrite", (s) => s.put(v, k)); else await mem.set(k, v); },
    async delete(k) { const db = await open(); if (db) await run("readwrite", (s) => s.delete(k)); else await mem.delete(k); },
    async entries() {
      const db = await open(); if (!db) return mem.entries();
      return new Promise((res) => { try { const out = [], rq = db.transaction("kv").objectStore("kv").openCursor(); rq.onsuccess = () => { const c = rq.result; if (c) { out.push([String(c.key), c.value]); c.continue(); } else res(out); }; rq.onerror = () => res(out); } catch { res([]); } });
    },
  };
}

/**
 * @param {{ storage?: Storage, now?: () => number, maxBytes?: number, maxEntries?: number, prefix?: string }} [o]
 * maxBytes: the cache never keeps more than this many characters of JSON (default 20 MB); maxEntries: and never more than this many entries (default 200).
 */
export function createDataCache({ storage = memoryStorage(), now = Date.now, maxBytes = 20e6, maxEntries = 200, prefix = "dc:" } = {}) {
  const flights = new Map();   // one fetch per key at a time
  /** @param {string} key @param {{ version?: string, ttl?: number }} [o] @returns {Promise<{ data: any, stale: boolean, age: number } | null>} */
  async function get(key, { version = "1", ttl = 0 } = {}) {
    const e = await storage.get(prefix + key);
    if (!e || e.v !== version) return null;
    const age = now() - e.t, hardLimit = (e.ttl ?? ttl) * 7;   // an entry far past its ttl is expired for good, not just stale
    if (hardLimit > 0 && age > hardLimit) { await storage.delete(prefix + key); return null; }
    return { data: e.d, stale: age > (ttl || e.ttl || 0), age };
  }
  /** @param {string} key @param {any} data @param {{ version?: string, ttl?: number, personal?: boolean }} [o] @returns {Promise<boolean>} false when refused or too big */
  async function set(key, data, { version = "1", ttl = 0, personal = false } = {}) {
    if (personal) throw new Error("data-cache: personal data and secrets are never cached");
    let json; try { json = JSON.stringify(data); } catch { return false; }
    if (json === undefined || json.length > maxBytes / 2) return false;   // one entry may take half the budget at most
    await storage.set(prefix + key, { v: version, t: now(), ttl, s: json.length, d: data });
    hold(prefix + key, json.length);
    await trim();
    return true;
  }
  // A running count of what is stored, so a write only reads every entry when the cache may be over its caps (or on the first write of a page).
  let held = /** @type {Map<string, number> | null} */ (null), heldBytes = 0;
  const hold = (k, s) => { if (!held) return; heldBytes += s - (held.get(k) || 0); held.set(k, s); };
  async function trim() {
    if (held && heldBytes <= maxBytes && held.size <= maxEntries) return;
    const all = (await storage.entries()).filter(([k]) => k.startsWith(prefix)).map(([k, e]) => ({ k, t: e?.t ?? 0, s: e?.s ?? 0 })).sort((a, b) => a.t - b.t);
    let bytes = all.reduce((n, e) => n + e.s, 0), count = all.length;
    let gone = 0;
    for (const e of all) { if (bytes <= maxBytes && count <= maxEntries) break; await storage.delete(e.k); bytes -= e.s; count--; gone++; }
    held = new Map(all.slice(gone).map((e) => [e.k, e.s])); heldBytes = bytes;
  }
  /** Stale-while-revalidate. @template T @param {string} key @param {() => Promise<T>} fetcher @param {{ version?: string, ttl?: number, onFresh?: (d: T) => void, personal?: boolean }} [o] @returns {Promise<T>} */
  async function cached(key, fetcher, o = {}) {
    if (o.personal) throw new Error("data-cache: personal data and secrets are never cached");
    const hit = await get(key, o);
    const refresh = () => {
      if (flights.has(key)) return flights.get(key);
      const p = Promise.resolve().then(fetcher).then(async (d) => { await set(key, d, o); return d; }).finally(() => flights.delete(key));
      flights.set(key, p); return p;
    };
    if (hit) {
      if (hit.stale) refresh().then((d) => o.onFresh?.(d), () => { /* the cached copy stays; the next call tries again */ });
      return hit.data;
    }
    return refresh();
  }
  /** Drop one key, or everything of this cache. @param {string} [key] */
  async function clear(key) { if (key) return storage.delete(prefix + key); for (const [k] of await storage.entries()) if (k.startsWith(prefix)) await storage.delete(k); }
  return { get, set, cached, clear };
}

let shared = null;
/** The page's one cache (IndexedDB). */
export function dataCache() { return shared || (shared = createDataCache({ storage: idbStorage() })); }
/** Shortcut for the page cache. @template T @param {string} key @param {() => Promise<T>} fetcher @param {{ version?: string, ttl?: number, onFresh?: (d: T) => void }} [o] @returns {Promise<T>} */
export function cached(key, fetcher, o) { return dataCache().cached(key, fetcher, o); }
