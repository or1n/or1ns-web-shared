// Pick a monster by walking the game's own map list: region, then street, then map, then the monsters that live there (with their pictures and parameters from the
// game files, via the hub). The caller says what to show next to each monster (for Sin Builder: hit chance and casts to kill) and what to do when one is chosen.
//   const mp = mountMapMobPicker(host, { storeKey: "sin-builder.mobPick", columns: (mob) => [{ label: "Hit chance", cell: html\`...\` }], onPick: (mob) => {...}, selectedId: () => mob id });
//   options: read(path) fetches game data (default: hub with a 10 min memory cache; pass a data-cache reader to keep it between visits)
//   mp.refresh()   redraws (call it when the numbers in the extra columns change)
import { html, draw, nothing, sty } from "./view.mjs";
import { hub, hubUrl } from "./hub.mjs";
import { tableView } from "./table-view.mjs";

const SKIP_REGION = /^(dev|event|hidden|test|unknown)/i;

/** Regions with their streets and maps that have monsters. @param {Array<{ id: number, name: string, street?: string, region?: string, mobs: number }>} maps */
export function groupMaps(maps) {
  const regions = new Map();
  for (const m of maps) {
    if (!m.mobs || SKIP_REGION.test(m.region || "")) continue;
    const r = regions.get(m.region || "Other") || { name: m.region || "Other", count: 0, streets: new Map() };
    const s = r.streets.get(m.street || "-") || { name: m.street || "-", maps: [] };
    s.maps.push(m); r.count++; r.streets.set(s.name, s); regions.set(r.name, r);
  }
  for (const r of regions.values()) for (const s of r.streets.values()) s.maps.sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);
  return [...regions.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

const icon = (mob) => html`<img class="mob-ico" src=${hubUrl(`/data/sprites/mobs/${mob.id}/icon.png`)} alt="" width="40" height="40" loading="lazy" decoding="async" ${sty("image-rendering:pixelated;object-fit:contain")} @error=${(e) => { e.target.style.visibility = "hidden"; }}>`;

/**
 * @param {HTMLElement} host
 * @param {{ storeKey: string, columns?: (mob: any) => Array<{ label: string, cell: any }>, onPick?: (mob: any) => void, selectedId?: () => number | null, read?: (path: string) => Promise<any> }} o
 */
export function mountMapMobPicker(host, { storeKey, columns = () => [], onPick = () => {}, selectedId = () => null, read = (path) => hub(path, { ttl: 600000 }) }) {   // read(path): how to fetch game data (an app passes a cached reader: data-cache.mjs)
  const saved = (() => { try { return JSON.parse(localStorage.getItem(storeKey) || "{}"); } catch { return {}; } })();
  const S = { groups: /** @type {any[]} */ ([]), region: saved.region || "", street: saved.street || "", mapId: saved.mapId || 0, map: /** @type {any} */ (null), mobs: /** @type {any[]} */ ([]), loading: "", error: "" };
  const keep = () => { try { localStorage.setItem(storeKey, JSON.stringify({ region: S.region, street: S.street, mapId: S.mapId })); } catch { /* blocked */ } };
  const region = () => S.groups.find((g) => g.name === S.region), street = () => region()?.streets.get(S.street);

  async function loadMap(id) {
    S.mapId = id; keep(); S.loading = "Reading the monsters of this map..."; S.error = ""; S.mobs = []; paint();
    try {
      const m = await read(`/api/game/maps/${id}`);
      const mobs = (await Promise.all((m.mobs || []).map((x) => read(`/api/game/mobs/${x.id}`).then((d) => ({ ...d, count: x.count }), () => null)))).filter(Boolean).sort((a, b) => a.level - b.level);
      if (S.mapId !== id) return;   // another map (or area) was picked while this one loaded
      S.map = m; S.mobs = mobs;
    } catch (e) { if (S.mapId !== id) return; S.error = "Could not read this map: " + /** @type {any} */ (e).message; }
    S.loading = ""; paint();
  }
  const pickRegion = (name) => { S.region = name; S.street = [...(region()?.streets.keys() || [])][0] || ""; S.mapId = 0; S.map = null; S.mobs = []; S.loading = ""; keep(); paint(); };
  const pickStreet = (name) => { S.street = name; S.mapId = 0; S.map = null; S.mobs = []; S.loading = ""; keep(); paint(); };

  const chip = (label, on, fn, title = "") => html`<button type="button" class="chip-toggle btn--sm" aria-pressed=${String(on)} title=${title} @click=${fn}>${label}</button>`;
  function paint() {
    const r = region(), s = street();
    const extra = S.mobs.length ? columns(S.mobs[0]).map((c) => c.label) : [];
    const cols = [
      { key: "icon", label: "", value: () => "", cell: (m) => icon(m) },
      { key: "name", label: "Monster" }, { key: "level", label: "Lv", num: true }, { key: "hp", label: "HP", num: true, cell: (m) => m.hp?.toLocaleString("en-US") },
      { key: "defense", label: "W.DEF", num: true }, { key: "magic_defense", label: "M.DEF", num: true }, { key: "accuracy", label: "ACC", num: true }, { key: "avoid", label: "Avoid", num: true },
      { key: "elements", label: "Element", value: (m) => Object.entries(m.elements || {}).map(([k, v]) => `${k} ${v}`).join(", "), cell: (m) => Object.entries(m.elements || {}).map(([k, v]) => `${k} ${v}`).join(", ") || "–" },
      { key: "count", label: "On map", num: true },
      ...extra.map((label, i) => ({ key: "x" + i, label, value: () => "", cell: (m) => columns(m)[i]?.cell })),
      { key: "use", label: "", value: () => "", cell: (m) => html`<button type="button" class=${"btn btn--sm" + (selectedId() === m.id ? "" : " btn--ghost")} aria-pressed=${String(selectedId() === m.id)} @click=${() => { onPick(m); paint(); }}>${selectedId() === m.id ? "Chosen" : "Use this monster"}</button>` },
    ];
    draw(html`<div class="stack" data-mob-picker>
      ${S.error ? html`<p class="empty" role="alert">${S.error}</p>` : nothing}
      <div class="pool-filters__row"><span class="field__label">Region</span>${S.groups.map((g) => chip(`${g.name} (${g.count})`, g.name === S.region, () => pickRegion(g.name)))}</div>
      ${r ? html`<div class="pool-filters__row"><span class="field__label">Area</span>${[...r.streets.values()].map((x) => chip(`${x.name} (${x.maps.length})`, x.name === S.street, () => pickStreet(x.name)))}</div>` : nothing}
      ${s ? html`<div class="pool-filters__row"><span class="field__label">Map</span>${s.maps.map((m) => chip(`${m.name} · ${m.mobs}`, m.id === S.mapId, () => loadMap(m.id), `${m.mobs} kinds of monster`))}</div>` : nothing}
      ${S.loading ? html`<p class="small muted" role="status">${S.loading}</p>` : nothing}
      ${S.map ? html`<div class="form-row" ${sty("align-items:center")}>
        <img src=${hubUrl(`/data/sprites/map/minimap/${S.map.id}.png`)} alt=${`Minimap of ${S.map.name}`} loading="lazy" ${sty("max-block-size:140px;max-inline-size:240px;image-rendering:auto;object-fit:contain")} @error=${(e) => { e.target.style.display = "none"; }}>
        <div class="stack" ${sty("gap:var(--space-1)")}><b>${S.map.name}</b><span class="small muted">${S.map.street || ""} · ${S.map.region || ""}</span>
          <div class="form-row">${S.mobs.map((m) => html`<button type="button" class=${"icon-toggle" + (selectedId() === m.id ? " is-on" : "")} aria-pressed=${String(selectedId() === m.id)} title=${`${m.name}, level ${m.level}`} @click=${() => { onPick(m); paint(); }}>${icon(m)}</button>`)}</div></div></div>` : nothing}
      ${S.mobs.length ? tableView({ columns: cols, rows: S.mobs, sort: null, filters: false, rowKey: (m) => m.id, empty: "" }) : (S.map && !S.loading ? html`<p class="empty">No monsters read for this map.</p>` : html`<p class="small muted">Choose a region, an area and a map to see its monsters.</p>`)}
    </div>`, host);
  }

  (async () => {
    try {
      const j = await read("/api/game/maps?limit=1000");
      S.groups = groupMaps(j.items || []);
      if (!region()) S.region = S.groups.find((g) => g.name === "Victoria Island")?.name || S.groups[0]?.name || "";
      if (!street()) S.street = [...(region()?.streets.keys() || [])][0] || "";
      paint();
      if (S.mapId) loadMap(S.mapId);
    } catch (e) { S.error = "The hub did not answer: " + /** @type {any} */ (e).message; paint(); }
  })();
  paint();
  return { refresh: paint };
}
