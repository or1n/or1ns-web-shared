// Saved stat filters kept on the hub (D1): the same list in Sin Builder, Market and later the extension panel.
// loadHubFilters(profile) reads GET /api/saved-filters; saveHubFilters(list, profile) replaces the list with PUT. The hub cleans every filter again (unknown stats and operators
// are dropped), so what comes back is the truth. Without the hub both fall back to what the caller already has: they never throw.
// Used with stat-filter-view.mjs: keep `saved` in the page state, show it with statFilterView, and call saveHubFilters from its onSaved callback.
import { hubUrl } from "./hub.mjs";
import { savedFilters } from "./stat-filter.mjs";

/** @param {string} [profile] @param {{ fetchFn?: typeof fetch, url?: (p: string) => string | null }} [io] @returns {Promise<{ saved: any[], fromHub: boolean }>} */
export async function loadHubFilters(profile = "default", { fetchFn = fetch, url = hubUrl } = {}) {
  try {
    const r = await fetchFn(url("/api/saved-filters?profile=" + encodeURIComponent(profile)) || "", { headers: { accept: "application/json" } });
    if (!r.ok) return { saved: [], fromHub: false };
    const j = await r.json();
    return { saved: savedFilters.normalize(j?.saved), fromHub: true };
  } catch { return { saved: [], fromHub: false }; }
}

/** @param {any[]} list @param {string} [profile] @param {{ fetchFn?: typeof fetch, url?: (p: string) => string | null }} [io] @returns {Promise<{ saved: any[], fromHub: boolean }>} */
export async function saveHubFilters(list, profile = "default", { fetchFn = fetch, url = hubUrl } = {}) {
  const mine = savedFilters.normalize(list);
  try {
    const r = await fetchFn(url("/api/saved-filters") || "", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ profile, saved: mine }) });
    if (!r.ok) return { saved: mine, fromHub: false };
    const j = await r.json();
    return { saved: savedFilters.normalize(j?.saved), fromHub: true };
  } catch { return { saved: mine, fromHub: false }; }
}

/** Merge two saved lists by name (the first one wins on a clash): what a page has locally and what the hub has. */
export function mergeSaved(a, b) {
  const seen = new Set(), out = [];
  for (const s of [...savedFilters.normalize(a), ...savedFilters.normalize(b)]) if (!seen.has(s.name)) { seen.add(s.name); out.push(s); }
  return out.slice(0, 50);
}
