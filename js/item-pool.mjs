// Item pool picker: choose which items a scan covers, by clicking their icons in a sortable, filterable table.
// mountItemPool(host, { items: [{ id, name, icon, category, job, level, stats (text, optional), scannedAt }], storeKey, presets: [{ label, title, test(item) }],
//   groups: [{ label, types: [...] }] (the type filter's columns; types in no group go to "Other"), onChange(ids) }) -> { ids(), set(ids) }.
// Filters are on/off chips, never a dropdown: types in columns of related slots with All / None, classes (Any = all-class) the same way. Picked items show as small icons in a strip above the table (click one to drop it).
// The choice is kept in localStorage under storeKey (an app's central-store prefix makes it follow the hub).
// Optional stat filter (D1): give items `statValues` ({ watk: 12, luk: 3 ... }, numbers) and `price`, and the picker adds a "filter by stats" panel (all/any, saved filters,
// price per point), kept under storeKey + ".stats". Items without statValues are not filtered by it.
// Drawn with lit-html: every change redraws through one diffed render, so focus and typing in the search box are kept.
import { bindSort } from "./bento.mjs";
import { html, live, draw as paint, sty } from "./view.mjs";
import { tableView } from "./table-view.mjs";
import { statFilterView, loadStatFilter, storeStatFilter } from "./stat-filter-view.mjs";
import { matches, pricePerPoint, STATS } from "./stat-filter.mjs";

const ago = (t) => { const h = (Date.now() - Date.parse(t)) / 36e5; return !Number.isFinite(h) ? "never" : h < 1 ? Math.round(h * 60) + " min" : h < 48 ? Math.round(h) + " h" : Math.round(h / 24) + " d"; };

/** @param {HTMLElement} host @param {{ items: any[], storeKey: string, presets?: any[], groups?: any[], onChange?: (picked: any[]) => void }} o */
export function mountItemPool(host, { items, storeKey, presets = [], groups = [], onChange = () => {} }) {
  let picked = new Set();
  try { picked = new Set((JSON.parse(localStorage.getItem(storeKey)) || []).map(Number)); } catch { /* none or blocked */ }
  const byId = new Map(items.map((i) => [Number(i.id), i])), sort = { key: "category", dir: 1 };
  let lvMin = "", lvMax = "", stripAll = false, q = "";
  const hasStats = items.some((i) => i.statValues), sKey = storeKey + ".stats", SF = loadStatFilter(sKey);
  const rowOf = (i) => ({ name: i.name, level: i.level, price: i.price, stats: i.statValues || {} });
  const saveSF = () => { storeStatFilter(sKey, SF); draw(); };
  const jobOf = (i) => i.job || "Any";
  const types = [...new Set(items.map((i) => i.category).filter(Boolean))].sort(), jobs = [...new Set(items.map(jobOf))].sort();
  const grouped = new Set(groups.flatMap((g) => g.types));
  const cols = [...groups.map((g) => ({ label: g.label, types: g.types.filter((t) => types.includes(t)) })), { label: groups.length ? "Other" : "Types", types: types.filter((t) => !grouped.has(t)) }].filter((g) => g.types.length);
  // the on/off filters are remembered with the picks (types and classes left out are the ones switched off)
  const fKey = storeKey + ".filters"; let off = { types: [], jobs: [] };
  try { off = { types: [], jobs: [], ...JSON.parse(localStorage.getItem(fKey) || "{}") }; } catch { /* none */ }
  const typeOn = new Set(types.filter((t) => !off.types.includes(t))), jobOn = new Set(jobs.filter((j) => !off.jobs.includes(j)));
  const saveF = () => { try { localStorage.setItem(fKey, JSON.stringify({ types: types.filter((t) => !typeOn.has(t)), jobs: jobs.filter((j) => !jobOn.has(j)) })); } catch { /* blocked */ } };
  const count = (pred) => items.filter(pred).length;
  const chip = (kind, v, on, n) => html`<button type="button" class="chip-toggle btn--sm" data-pool-kind=${kind} data-pool-v=${v} aria-pressed=${String(on)} title=${on ? "Shown: click to hide" : "Hidden: click to show"}>${v} <span class="muted">${n}</span></button>`;
  const filters = () => html`<div class="pool-filters">
      <div class="pool-filters__row"><input type="search" class="input" data-pool-q placeholder="Find by name or stat (e.g. LUK)" .value=${live(q)} aria-label="Find items by name or stat" ${sty("inline-size:min(100%,22rem)")}></div>
      <div class="pool-filters__row"><span class="field__label">Types</span><button type="button" class="btn btn--sm" data-pool-tall="1">All</button><button type="button" class="btn btn--sm btn--ghost" data-pool-tall="0">None</button></div>
      <div class="pool-groups">${cols.map((g) => html`<div class="pool-group"><span class="small muted">${g.label}</span>${g.types.map((t) => chip("t", t, typeOn.has(t), count((i) => i.category === t)))}</div>`)}</div>
      <div class="pool-filters__row"><span class="field__label">Class</span>${jobs.map((j) => chip("j", j, jobOn.has(j), count((i) => jobOf(i) === j)))}</div></div>`;
  const save = () => { try { localStorage.setItem(storeKey, JSON.stringify([...picked])); } catch { /* blocked */ } onChange([...picked]); };
  const icon = (i, sm = false) => {
    const on = picked.has(Number(i.id));
    return html`<button type="button" class=${`icon-toggle${sm ? " icon-toggle--sm" : ""}`} data-pool=${i.id} aria-pressed=${String(on)} title=${`${i.name}${sm ? " (click to drop)" : on ? ": picked, click to drop" : ": click to pick"}`}>${i.icon ? html`<img src=${i.icon} alt="" loading="lazy">` : i.name.slice(0, 2)}</button>`;
  };
  const shown = () => items.filter((i) => typeOn.has(i.category) && jobOn.has(jobOf(i)) && (!hasStats || !i.statValues || matches(rowOf(i), SF.filter)) && (!q || `${i.name} ${i.stats || ""}`.toLowerCase().includes(q.toLowerCase())) && (lvMin === "" || (i.level ?? 0) >= +lvMin) && (lvMax === "" || (i.level ?? 0) <= +lvMax));
  const columnsNow = () => [
    { key: "pick", label: "Pick", value: (i) => (picked.has(Number(i.id)) ? "picked" : "not picked"), cell: (i) => icon(i) },
    { key: "name", label: "Item" },
    { key: "category", label: "Type" },
    { key: "job", label: "Class", value: (i) => i.job || "Any" },
    { key: "level", label: "Level", num: true },
    ...(items.some((i) => i.stats) ? [{ key: "stats", label: "Stats and slots", value: (i) => i.stats || "" }] : []),
    ...(hasStats && items.some((i) => i.price != null) ? [{ key: "price", label: "Usual price", num: true, value: (i) => i.price ?? null }] : []),
    ...(hasStats && SF.perPoint && items.some((i) => i.price != null) ? [{ key: "pp", label: `Price per ${(STATS.find(([k]) => k === SF.perPoint) || [0, SF.perPoint])[1]}`, num: true, value: (i) => { const v = pricePerPoint(rowOf(i), SF.perPoint); return v === null ? null : Math.round(v); } }] : []),   /* the item's default stats, one line */
    { key: "scannedAt", label: "Last scan", value: (i) => (i.scannedAt ? -Date.parse(i.scannedAt) : null), cell: (i) => ago(i.scannedAt) },
  ];
  function strip() {
    const sel = [...picked].map((id) => byId.get(id)).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
    return html`<div class="stack" ${sty("gap:var(--space-1)")}><span class="small"><b>${sel.length}</b> of ${items.length} items picked${sel.length ? "" : ": nothing picked, so the scan uses the default set"}</span>${sel.length ? html`<div class="icon-toggles">${sel.slice(0, stripAll ? sel.length : 60).map((i) => icon(i, true))}${sel.length > 60 ? html`<button type="button" class="btn btn--sm btn--ghost" data-pool-strip-all>${stripAll ? "Show fewer" : `+${sel.length - 60} more: show all`}</button>` : ""}</div>` : ""}</div>`;
  }
  function draw() {
    const rows = shown();
    paint(html`<div class="stack">
      <div data-pool-strip>${strip()}</div>
      ${filters()}
      ${hasStats ? statFilterView({ filter: SF.filter, perPoint: SF.perPoint, saved: SF.saved, onFilter: (f) => { SF.filter = f; saveSF(); }, onPerPoint: (s) => { SF.perPoint = s; saveSF(); }, onSaved: (l) => { SF.saved = l; saveSF(); } }) : ""}
      <div class="form-row">
        <label class="field"><span class="field__label">Level from</span><input class="input input--num" type="number" min="0" max="200" data-pool-lv="min" .value=${live(lvMin)} ${sty("inline-size:6ch")}></label>
        <label class="field"><span class="field__label">to</span><input class="input input--num" type="number" min="0" max="200" data-pool-lv="max" .value=${live(lvMax)} ${sty("inline-size:6ch")}></label>
        ${presets.map((p, k) => html`<button type="button" class="btn btn--sm" data-pool-preset=${k} title=${p.title || ""}>${p.label}</button>`)}
        <button type="button" class="btn btn--sm" data-pool-all="1" title="Pick every row the filters show">Pick all shown</button>
        <button type="button" class="btn btn--sm btn--ghost" data-pool-all="0" title="Drop every row the filters show">Drop all shown</button>
        <button type="button" class="btn btn--sm btn--ghost" data-pool-clear title="Drop every picked item">Clear</button>
      </div>
      <div data-pool-table>${tableView({ columns: columnsNow(), rows, sort, filters: false, rowKey: (i) => i.id, empty: q ? "No items match." : "No items: every type or class is switched off." })}</div></div>`, host);
  }
  const visibleIds = () => shown().map((i) => Number(i.id));
  host.addEventListener("click", (e) => {
    const t = /** @type {Element} */ (e.target).closest("[data-pool]");
    if (t) { const id = Number(/** @type {HTMLElement} */ (t).dataset.pool); picked.has(id) ? picked.delete(id) : picked.add(id); save(); draw(); return; }
    const row = /** @type {Element} */ (e.target).closest("[data-pool-table] tbody tr");
    if (row && !/** @type {Element} */ (e.target).closest("button,a,input,select")) { /** @type {HTMLElement | null} */ (row.querySelector("[data-pool]"))?.click(); return; }   // the whole row picks
    if (/** @type {Element} */ (e.target).closest("[data-pool-strip-all]")) { stripAll = !stripAll; draw(); return; }
    const all = /** @type {Element} */ (e.target).closest("[data-pool-all]");
    if (all) { for (const id of visibleIds()) /** @type {HTMLElement} */ (all).dataset.poolAll === "1" ? picked.add(id) : picked.delete(id); save(); draw(); return; }
    const pr = /** @type {Element} */ (e.target).closest("[data-pool-preset]");
    if (pr) { const p = presets[Number(/** @type {HTMLElement} */ (pr).dataset.poolPreset)]; for (const i of items) if (p.test(i)) picked.add(Number(i.id)); save(); draw(); return; }
    if (/** @type {Element} */ (e.target).closest("[data-pool-clear]")) { picked.clear(); save(); draw(); return; }
    const f = /** @type {Element} */ (e.target).closest("[data-pool-kind]"), fa = /** @type {Element} */ (e.target).closest("[data-pool-tall]");
    if (f) { const set = /** @type {HTMLElement} */ (f).dataset.poolKind === "t" ? typeOn : jobOn, v = /** @type {HTMLElement} */ (f).dataset.poolV; set.has(v) ? set.delete(v) : set.add(v); }
    else if (fa) { typeOn.clear(); if (/** @type {HTMLElement} */ (fa).dataset.poolTall === "1") types.forEach((t) => typeOn.add(t)); }
    else return;
    saveF(); draw();
  });
  host.addEventListener("input", (e) => { if (!/** @type {Element} */ (e.target).matches("[data-pool-q]")) return; q = /** @type {HTMLInputElement} */ (e.target).value; draw(); });
  host.addEventListener("change", (e) => { const l = /** @type {HTMLElement} */ (e.target).dataset?.poolLv; if (!l) return; if (l === "min") lvMin = /** @type {HTMLInputElement} */ (e.target).value; else lvMax = /** @type {HTMLInputElement} */ (e.target).value; draw(); });
  bindSort(host, sort, draw);
  draw();
  return { ids: () => [...picked], set: (ids) => { picked = new Set(ids.map(Number)); save(); draw(); } };
}
