// Item pool picker: choose which items a scan covers, by clicking their icons in a sortable, filterable table.
// mountItemPool(host, { items: [{ id, name, icon, category, job, level, stats (text, optional), scannedAt }], storeKey, presets: [{ label, title, test(item) }],
//   onChange(ids) }) -> { ids(), set(ids) }. Picked items show as small icons in a strip above the table (click one to drop it).
// The choice is kept in localStorage under storeKey (an app's central-store prefix makes it follow the hub).
import { esc, table, bindSort } from "./bento.mjs";

const ago = (t) => { const h = (Date.now() - Date.parse(t)) / 36e5; return !Number.isFinite(h) ? "never" : h < 1 ? Math.round(h * 60) + " min" : h < 48 ? Math.round(h) + " h" : Math.round(h / 24) + " d"; };

export function mountItemPool(host, { items, storeKey, presets = [], onChange = () => {} }) {
  let picked = new Set();
  try { picked = new Set((JSON.parse(localStorage.getItem(storeKey)) || []).map(Number)); } catch { /* none or blocked */ }
  const byId = new Map(items.map((i) => [Number(i.id), i])), sort = { key: "category", dir: 1 };
  let lvMin = "", lvMax = "", stripAll = false, type = "";
  const types = [...new Set(items.map((i) => i.category).filter(Boolean))].sort();
  const save = () => { try { localStorage.setItem(storeKey, JSON.stringify([...picked])); } catch { /* blocked */ } onChange([...picked]); };
  const icon = (i, sm = false) => `<button type="button" class="icon-toggle${sm ? " icon-toggle--sm" : ""}" data-pool="${i.id}" aria-pressed="${picked.has(Number(i.id))}" title="${esc(i.name)}${sm ? " (click to drop)" : picked.has(Number(i.id)) ? ": picked, click to drop" : ": click to pick"}">${i.icon ? `<img src="${esc(i.icon)}" alt="" loading="lazy">` : esc(i.name.slice(0, 2))}</button>`;
  const shown = () => items.filter((i) => (!type || i.category === type) && (lvMin === "" || (i.level ?? 0) >= +lvMin) && (lvMax === "" || (i.level ?? 0) <= +lvMax));
  const cols = [
    { key: "pick", label: "Pick", value: (i) => (picked.has(Number(i.id)) ? "picked" : "not picked"), cell: (i) => icon(i) },
    { key: "name", label: "Item" },
    { key: "category", label: "Type" },
    { key: "job", label: "Class", value: (i) => i.job || "Any" },
    { key: "level", label: "Level", num: true },
    ...(items.some((i) => i.stats) ? [{ key: "stats", label: "Stats and slots", value: (i) => i.stats || "" }] : []),   /* the item's default stats, one line */
    { key: "scannedAt", label: "Last scan", value: (i) => (i.scannedAt ? -Date.parse(i.scannedAt) : null), cell: (i) => esc(ago(i.scannedAt)) },
  ];
  function strip() {
    const sel = [...picked].map((id) => byId.get(id)).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
    return `<div class="stack" style="gap:var(--space-1)"><span class="small"><b>${sel.length}</b> of ${items.length} items picked${sel.length ? "" : ": nothing picked, so the scan uses the default set"}</span>${sel.length ? `<div class="icon-toggles">${sel.slice(0, stripAll ? sel.length : 60).map((i) => icon(i, true)).join("")}${sel.length > 60 ? `<button type="button" class="btn btn--sm btn--ghost" data-pool-strip-all>${stripAll ? "Show fewer" : `+${sel.length - 60} more: show all`}</button>` : ""}</div>` : ""}</div>`;
  }
  function draw() {
    host.innerHTML = `<div class="stack">
      <div data-pool-strip>${strip()}</div>
      <div class="form-row">
        <label class="field"><span class="field__label">Type</span><select data-pool-type><option value="">All types</option>${types.map((t) => `<option${t === type ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label>
        <label class="field"><span class="field__label">Level from</span><input class="input input--num" type="number" min="0" max="200" data-pool-lv="min" value="${lvMin}" style="inline-size:6ch"></label>
        <label class="field"><span class="field__label">to</span><input class="input input--num" type="number" min="0" max="200" data-pool-lv="max" value="${lvMax}" style="inline-size:6ch"></label>
        ${presets.map((p, k) => `<button type="button" class="btn btn--sm" data-pool-preset="${k}" title="${esc(p.title || "")}">${esc(p.label)}</button>`).join("")}
        <button type="button" class="btn btn--sm" data-pool-all="1" title="Pick every row the filters show">Pick all shown</button>
        <button type="button" class="btn btn--sm btn--ghost" data-pool-all="0" title="Drop every row the filters show">Drop all shown</button>
        <button type="button" class="btn btn--sm btn--ghost" data-pool-clear title="Drop every picked item">Clear</button>
      </div>
      <div data-pool-table>${table({ columns: cols, rows: shown(), sort, empty: "No items." })}</div></div>`;
  }
  const visibleIds = () => [...host.querySelectorAll("[data-pool-table] tbody tr")].filter((r) => !r.hidden).map((r) => Number(r.querySelector("[data-pool]")?.dataset.pool)).filter(Boolean);
  const refresh = () => { host.querySelector("[data-pool-strip]").innerHTML = strip(); for (const b of host.querySelectorAll("[data-pool-table] [data-pool]")) b.setAttribute("aria-pressed", picked.has(Number(b.dataset.pool))); };
  host.addEventListener("click", (e) => {
    const t = e.target.closest("[data-pool]");
    if (t) { const id = Number(t.dataset.pool); picked.has(id) ? picked.delete(id) : picked.add(id); save(); refresh(); return; }
    const row = e.target.closest("[data-pool-table] tbody tr");
    if (row && !e.target.closest("button,a,input,select")) { row.querySelector("[data-pool]")?.click(); return; }   // the whole row picks
    if (e.target.closest("[data-pool-strip-all]")) { stripAll = !stripAll; refresh(); return; }
    const all = e.target.closest("[data-pool-all]");
    if (all) { for (const id of visibleIds()) all.dataset.poolAll === "1" ? picked.add(id) : picked.delete(id); save(); refresh(); return; }
    const pr = e.target.closest("[data-pool-preset]");
    if (pr) { const p = presets[Number(pr.dataset.poolPreset)]; for (const i of items) if (p.test(i)) picked.add(Number(i.id)); save(); refresh(); return; }
    if (e.target.closest("[data-pool-clear]")) { picked.clear(); save(); refresh(); }
  });
  host.addEventListener("change", (e) => { if (e.target.matches("[data-pool-type]")) { type = e.target.value; draw(); return; } const l = e.target.dataset.poolLv; if (!l) return; if (l === "min") lvMin = e.target.value; else lvMax = e.target.value; draw(); });
  bindSort(host, sort, draw);
  draw();
  return { ids: () => [...picked], set: (ids) => { picked = new Set(ids.map(Number)); save(); refresh(); } };
}
