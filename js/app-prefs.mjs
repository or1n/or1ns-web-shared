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

/** @param {{ app: string, readLocal: () => (object | null), writeLocal: (doc: object) => void, profile?: string, retryMs?: number, onStatus?: (state: 'saving' | 'saved' | 'offline' | 'failed', text: string) => void, debounceMs?: number, fetchFn?: typeof fetch }} o */
export function appPrefs({ app, readLocal, writeLocal, profile = "default", debounceMs = 700, retryMs = 8000, onStatus = () => {}, fetchFn = (u, o) => fetch(u, o) }) {
  let timer = null, pending = null;
  const localAt = () => lsGet(AT(app, profile));
  // feedback: onStatus("saving" | "saved" | "offline" | "failed", text); a failed or offline write is retried once after retryMs
  const report = (r, doc, at) => { if (r === "pushed" || r === "hub") onStatus("saved", r === "hub" ? "Newer copy loaded from the hub" : "Saved to the hub"); else { onStatus(r, r === "offline" ? "Hub not reachable: kept in this browser, retrying" : "Hub refused the save: retrying"); if (retryMs > 0) setTimeout(() => { if (!pending) push(doc, at, true); }, retryMs); } return r; };
  const push = async (doc, at, retried = false) => {
    onStatus("saving", "Saving to the hub");
    const r = await send(doc, at);
    return retried ? (r === "pushed" || r === "hub" ? report(r) : (onStatus(r, "Not saved to the hub: it stays in this browser until the hub is back"), r)) : report(r, doc, at);
  };
  const send = async (doc, at) => {
    try {
      const body = JSON.stringify({ v: 1, doc, updated_at: at });
      const r = await fetchFn(url(app, profile), { method: "PUT", headers: { "Content-Type": "application/json" }, body, keepalive: body.length < 60000 });   // still sent when the tab closes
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
