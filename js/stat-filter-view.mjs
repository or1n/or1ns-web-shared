// The multi-stat filter as a UI part (D1). statFilterView({ filter, perPoint, saved, ... callbacks }) draws: "All / Any of these", one row per rule (stat, how, number),
// "Add condition", a "price per point of" choice, and saved filters (pick one, save the current one under a name, delete). It owns no state: the caller keeps
// the filter and redraws when a callback fires. loadStatFilter / storeStatFilter keep it in localStorage under a key (the shell's central-store makes it follow the hub).
// Used by: item-pool.mjs (Sin Builder's scan picker). Maths: stat-filter.mjs.
import { html, live, ref, sty } from "./view.mjs";
import { OPS, STATS, normalizeFilter, describe, savedFilters } from "./stat-filter.mjs";

const HUB = "/api/saved-filters";
/** Loads the filter from localStorage; the saved list also comes from the hub (GET ${HUB}) when it has one, then onHydrate(state) runs so the caller can redraw.
 * @param {string} key @param {(s: { filter: any, perPoint: string, saved: any[] }) => void} [onHydrate] @returns {{ filter: any, perPoint: string, saved: any[] }} */
export function loadStatFilter(key, onHydrate) {
  let st;
  try { const j = JSON.parse(localStorage.getItem(key) || "{}"); st = { filter: normalizeFilter(j.filter), perPoint: STATS.some(([k]) => k === j.perPoint) ? j.perPoint : "", saved: savedFilters.normalize(j.saved) }; }
  catch { st = { filter: normalizeFilter(null), perPoint: "", saved: [] }; }
  if (onHydrate && typeof fetch === "function") {
    fetch(HUB, { headers: { accept: "application/json" } }).then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (!j) return;
      const server = savedFilters.normalize(j.saved);
      if (server.length) { st.saved = server; storeStatFilter(key, st, false); onHydrate(st); }
      else if (st.saved.length) putSaved(st.saved);   // first run: push what this browser already had
    }).catch(() => { /* hub offline: localStorage stays the copy */ });
  }
  return st;
}
/** @param {any[]} saved */
function putSaved(saved) {
  if (typeof fetch !== "function") return;
  fetch(HUB, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ saved }) }).catch(() => { /* offline: localStorage copy stays */ });
}
/** @param {string} key @param {{ filter: any, perPoint: string, saved: any[] }} s @param {boolean} [sync] */
export function storeStatFilter(key, s, sync = true) {
  try { localStorage.setItem(key, JSON.stringify({ filter: s.filter, perPoint: s.perPoint, saved: s.saved })); } catch { /* blocked */ }
  if (sync) putSaved(s.saved);
}

/**
 * @param {{ filter: any, perPoint?: string, saved?: any[], stats?: Array<[string, string]>, onFilter: (f: any) => void, onPerPoint?: (stat: string) => void, onSaved?: (list: any[]) => void }} o
 */
export function statFilterView({ filter, perPoint = "", saved = [], stats = STATS, onFilter, onPerPoint, onSaved }) {
  const f = normalizeFilter(filter), emit = (next) => onFilter(normalizeFilter(next));
  const setRule = (i, patch) => emit({ ...f, rules: f.rules.map((r, n) => (n === i ? { ...r, ...patch } : r)) });
  let nameBox = /** @type {HTMLInputElement | null} */ (null);
  return html`<div class="stat-filter stack" ${sty("gap:var(--space-2)")} role="group" aria-label="Filter by stats">
    <div class="form-row">
      <label class="field"><span class="field__label">Show items that match</span>
        <select class="select" @change=${(e) => emit({ ...f, join: /** @type {any} */ (e.target).value })} .value=${live(f.join)}><option value="all">all of these</option><option value="any">any of these</option></select></label>
      <button type="button" class="btn btn--sm" ?disabled=${f.rules.length >= 12} @click=${() => emit({ ...f, rules: [...f.rules, { stat: stats[0][0], op: ">=", value: 1 }] })}>Add condition</button>
      ${f.rules.length ? html`<button type="button" class="btn btn--sm btn--ghost" @click=${() => emit({ ...f, rules: [] })}>Clear</button>` : ""}
    </div>
    ${f.rules.map((r, i) => html`<div class="form-row" data-rule=${i}>
      <select class="select" aria-label=${`Stat ${i + 1}`} @change=${(e) => setRule(i, { stat: /** @type {any} */ (e.target).value })} .value=${live(r.stat)}>${stats.map(([k, l]) => html`<option value=${k}>${l}</option>`)}</select>
      <select class="select" aria-label=${`How ${i + 1}`} @change=${(e) => setRule(i, { op: /** @type {any} */ (e.target).value })} .value=${live(r.op)}>${OPS.map(([k, l]) => html`<option value=${k}>${l}</option>`)}</select>
      <input class="input input--num" type="number" aria-label=${`Value ${i + 1}`} ${sty("inline-size:7ch")} .value=${live(String(r.value))} @change=${(e) => setRule(i, { value: /** @type {any} */ (e.target).value })}>
      <button type="button" class="btn btn--sm btn--ghost" aria-label=${`Remove condition ${i + 1}`} @click=${() => emit({ ...f, rules: f.rules.filter((_, n) => n !== i) })}>Remove</button>
    </div>`)}
    ${onPerPoint ? html`<label class="field"><span class="field__label">Show the price per point of</span>
      <select class="select" @change=${(e) => onPerPoint(/** @type {any} */ (e.target).value)} .value=${live(perPoint)}><option value="">(none)</option>${stats.map(([k, l]) => html`<option value=${k}>${l}</option>`)}</select></label>` : ""}
    ${onSaved ? html`<div class="form-row">
      <label class="field"><span class="field__label">Saved filters</span>
        <select class="select" @change=${(e) => { const s = saved.find((x) => x.name === /** @type {any} */ (e.target).value); if (s) emit(s.filter); /** @type {any} */ (e.target).value = ""; }}><option value="">Load one ...</option>${saved.map((s) => html`<option value=${s.name} title=${describe(s.filter)}>${s.name}</option>`)}</select></label>
      <label class="field"><span class="field__label">Save this one as</span><input class="input" type="text" maxlength="60" placeholder="a name" ${ref((el) => { nameBox = /** @type {HTMLInputElement} */ (el); })} ${sty("inline-size:14ch")}></label>
      <button type="button" class="btn btn--sm" ?disabled=${!f.rules.length} @click=${() => { const n = nameBox?.value || ""; if (n.trim()) { onSaved(savedFilters.add(saved, n, f)); if (nameBox) nameBox.value = ""; } }}>Save</button>
      ${saved.length ? html`<select class="select" aria-label="Delete a saved filter" @change=${(e) => { const v = /** @type {any} */ (e.target).value; if (v) onSaved(savedFilters.remove(saved, v)); /** @type {any} */ (e.target).value = ""; }}><option value="">Delete one ...</option>${saved.map((s) => html`<option value=${s.name}>${s.name}</option>`)}</select>` : ""}
    </div>` : ""}
    <p class="small muted" role="status">${f.rules.length ? `Showing items with ${describe(f)}.` : "No stat conditions: every item is shown."}</p></div>`;
}
