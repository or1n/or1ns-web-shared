// An app's settings, kept in the hub per profile AND in localStorage (instant first paint, works offline).
//   const prefs = appPrefs({ app: "market", readLocal, writeLocal });
//   paint from localStorage at once;  const r = await prefs.reconcile();  // r.source: "hub" (apply r.doc), "local", "same" or "offline"
//   on every change, after writing localStorage:  prefs.save(doc)   // stamps the time and writes to the hub 700 ms after the last change
// Rule: the newest updated_at wins. A local copy that was never stamped counts as oldest (the hub already has what the apps pushed before).
// First run with data in localStorage and nothing in the hub: the local copy is pushed once (the import).
const AT = (app, profile) => `msc.prefs.at.${profile}.${app}`;
const url = (app, profile) => `/api/prefs/doc/${app}?profile=${encodeURIComponent(profile)}`;
const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } };

/** @param {{ app: string, readLocal: () => (object | null), writeLocal: (doc: object) => void, profile?: string, debounceMs?: number, fetchFn?: typeof fetch }} o */
export function appPrefs({ app, readLocal, writeLocal, profile = "default", debounceMs = 700, fetchFn = (u, o) => fetch(u, o) }) {
  let timer = null, pending = null;
  const localAt = () => lsGet(AT(app, profile));
  const push = async (doc, at) => {
    try {
      const r = await fetchFn(url(app, profile), { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ v: 1, doc, updated_at: at }) });
      if (r.status === 409) { const j = await r.json(); if (j?.stored?.doc) { writeLocal(j.stored.doc); lsSet(AT(app, profile), j.stored.updated_at); return "hub"; } }
      return r.ok ? "pushed" : "failed";
    } catch { return "offline"; }
  };
  return {
    /** Call after the app wrote its own localStorage. */
    save(doc = readLocal()) {
      if (!doc) return;
      const at = new Date().toISOString(); lsSet(AT(app, profile), at);
      pending = { doc, at }; clearTimeout(timer);
      timer = setTimeout(() => { const p = pending; pending = null; if (p) push(p.doc, p.at); }, debounceMs);
    },
    /** Writes a pending save now (page hide). */
    flush() { clearTimeout(timer); const p = pending; pending = null; if (p) return push(p.doc, p.at); return Promise.resolve("same"); },
    /** @returns {Promise<{ source: "hub" | "local" | "same" | "offline", doc?: object }>} */
    async reconcile() {
      let j;
      try { const r = await fetchFn(url(app, profile), { cache: "no-cache" }); if (!r.ok) return { source: "offline" }; j = await r.json(); } catch { return { source: "offline" }; }
      const local = readLocal(), at = localAt();
      const hubAt = j.doc ? Date.parse(j.updated_at) : -Infinity, mine = at ? Date.parse(at) : -Infinity;
      if (j.doc && hubAt > mine) { writeLocal(j.doc); lsSet(AT(app, profile), j.updated_at); return { source: "hub", doc: j.doc }; }
      if (local && (!j.doc || mine > hubAt)) { const stamp = at || new Date().toISOString(); lsSet(AT(app, profile), stamp); await push(local, stamp); return { source: "local" }; }
      return { source: "same" };
    },
  };
}
