// Scan builder: choose scrolls or equipment (grouped like MapleStory), see how much of it the hub already holds, and start the extension.
// Used by the Wiki's Data page. Needs the hub (/api/scan-plan) and the Chrome extension for the jobs. The choice is remembered.
import { hub, getNewData } from "/shared/js/hub.mjs";

import { html, nothing, draw as litDraw, live, sty } from "/shared/js/view.mjs";
const fmt = (n) => (Number.isFinite(n) ? n.toLocaleString("en-US") : "—");
const $ = (s, r = document) => r.querySelector(s);
const KEY = "scanbuilder.v1";

// [label, word in the scroll's name, equipment sub category on cozy.markets]
const GEAR = {
  "One-handed weapons": [["Sword", "One-Handed Sword", "One-Handed Sword"], ["Axe", "One-Handed Axe", "One-Handed Axe"], ["Blunt", "One-Handed Blunt Weapon", "One-Handed Blunt Weapon"], ["Dagger", "Dagger", "Dagger"], ["Wand", "Wand", "Wand"]],
  "Two-handed weapons": [["Sword", "Two-handed Sword", "Two-Handed Sword"], ["Axe", "Two-handed Axe", "Two-Handed Axe"], ["Blunt", "Two-handed Blunt Weapon", "Two-Handed Blunt Weapon"], ["Spear", "Spear", "Spear"], ["Polearm", "Polearm", "Polearm"], ["Staff", "Staff", "Staff"]],
  "Ranged and claws": [["Bow", "Bow", "Bow"], ["Crossbow", "Crossbow", "Crossbow"], ["Claw", "Claw", "Claw"]],
  "Armour": [["Hat", "Hat", "Hat"], ["Top", "Topwear", "Top"], ["Bottom", "Bottomwear", "Bottom"], ["Overall", "Overall Armor", "Overall"], ["Shoes", "Shoes", "Shoes"], ["Gloves", "Gloves", "Gloves"], ["Cape", "Cape", "Cape"], ["Shield", "Shield", "Shield"]],
  "Accessories": [["Earring", "Earring", "Earring"], ["Pet gear", "Pet Equip", "Pet Equip"]],
};
const STATS = { "Attack": [["watk", "Weapon attack"], ["matk", "Magic attack"]], "Critical": [["critRate", "Crit rate"], ["critDmg", "Crit damage"]], "Main stats": [["str", "STR"], ["dex", "DEX"], ["int", "INT"], ["luk", "LUK"]], "Other": [["acc", "Accuracy"], ["avoid", "Avoid"], ["speed", "Speed"], ["jump", "Jump"], ["hp", "HP"], ["mp", "MP"], ["wdef", "Defence"]] };
const TIERS = [["Lesser", "Lesser 100%"], ["Intermediate", "Intermediate 60%"], ["Greater", "Greater 10%"], ["Chaos", "Chaos 10%"]];
const JOBS = [["all", "All classes"], ["Warrior", "Warrior"], ["Mage", "Mage"], ["Bowman", "Bowman"], ["Thief", "Thief"]];   // Pirate is not out yet
/** @type {[string, { scope: string, groups?: string[], stats?: string[], tiers?: string[] }][]} */
const PRESETS = [["All scrolls", { scope: "scrolls" }], ["Weapon scrolls", { scope: "scrolls", groups: ["One-handed weapons", "Two-handed weapons", "Ranged and claws"] }], ["Crit scrolls", { scope: "scrolls", stats: ["critRate", "critDmg"] }], ["Gear for Lv 30 to 60", { scope: "equips" }]];

let S = { scope: "scrolls", gear: [], stats: [], tiers: [], job: "all", lvMin: 30, lvMax: 60, redo: false };
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { /* defaults */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode */ } };
let plan = null, host = null;
const running = new Map();   // kind -> { pct, text }: history, listings and meso.watch may run at the same time, each with its own bar

const pick = () => { const rows = Object.values(GEAR).flat().filter((g) => S.gear.includes(g[0] + "|" + g[1])); return S.scope === "scrolls" ? rows.map((g) => g[1]) : rows.map((g) => g[2]); };
const query = () => { const q = new URLSearchParams({ scope: S.scope }), subs = pick(); if (subs.length) q.set("subs", subs.join(",")); if (S.scope === "scrolls") { if (S.stats.length) q.set("stats", S.stats.join(",")); if (S.tiers.length) q.set("tiers", S.tiers.join(",")); } else { q.set("job", S.job); if (S.lvMin) q.set("lvMin", String(S.lvMin)); if (S.lvMax) q.set("lvMax", String(S.lvMax)); } return q.toString(); };
const chunks = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const chips = (name, list, sel) => list.map(([k, l]) => html`<label><input type="checkbox" data-pick=${name} value=${k} .checked=${live(sel.includes(k))}>${l}</label>`);

async function refresh() { try { plan = await hub("/api/scan-plan?" + query(), { ttl: 0 }); } catch (e) { plan = { error: e.message }; } draw(); }

function actionBtn(kind, title, sub, have, total, disabled) {
  const p = total ? Math.round((have / total) * 100) : 0, run = running.get(kind), w = run ? run.pct : p;
  return html`<button type="button" class="sb-btn" data-go=${kind} ?disabled=${disabled}><span class="sb-btn__fill" ${sty(`width:${w}%`)}></span><strong>${title}</strong><span class="sb-btn__t">${run ? run.text : total ? `${fmt(have)} of ${fmt(total)} done (${p}%)` : "nothing matches yet"}</span><small>${sub}</small></button>`;
}
function draw() {
  if (!host) return; const ok = plan && !plan.error, total = ok ? plan.total : 0, scrolls = S.scope === "scrolls";
  const gearCard = ([g, list]) => html`<div class="sb-card"><h4 class="sb-grp" data-grp=${g} title="Click the title to select the whole category (click again to clear it)" role="button" tabindex="0">${g}</h4><div class="sb-chips">${list.map(([l, w]) => html`<label><input type="checkbox" data-pick="gear" value=${l + "|" + w} .checked=${live(S.gear.includes(l + "|" + w))}>${l}</label>`)}</div></div>`;
  const scrollCards = html`${Object.entries(STATS).map(([g, list]) => html`<div class="sb-card"><h4>Stat: ${g}</h4><div class="sb-chips">${chips("stats", list, S.stats)}</div></div>`)}<div class="sb-card"><h4>Scroll tier</h4><div class="sb-chips">${chips("tiers", TIERS, S.tiers)}</div></div>`;
  const equipCard = html`<div class="sb-card"><h4>Class and level</h4><div class="filters"><label class="field"><span class="field__label">Class</span><select id="sb-job" .value=${live(S.job)}>${JOBS.map(([k, l]) => html`<option value=${k} ?selected=${S.job === k}>${l}</option>`)}</select></label><label class="field"><span class="field__label">Level from</span><input id="sb-lv1" type="number" min="0" max="200" .value=${live(String(S.lvMin || ""))} ${sty("width:5rem")}></label><label class="field"><span class="field__label">to</span><input id="sb-lv2" type="number" min="0" max="200" .value=${live(String(S.lvMax || ""))} ${sty("width:5rem")}></label></div></div>`;
  litDraw(html`<div class="sb-chips" ${sty("margin-bottom:.6rem")}>${PRESETS.map(([n], i) => html`<button class="btn btn--ghost btn--sm" type="button" data-preset=${i}>${n}</button>`)}
      <span class="seg" role="group"><button type="button" class=${"seg__btn" + (scrolls ? " is-active" : "")} data-scope="scrolls">Scrolls</button><button type="button" class=${"seg__btn" + (scrolls ? "" : " is-active")} data-scope="equips">Equipment</button></span></div>
    <div class="sb-grid">
      ${Object.entries(GEAR).map(gearCard)}
      ${scrolls ? scrollCards : equipCard}
    </div>
    <p class="small muted" ${sty("margin:.6rem 0 0")}>${ok ? html`<strong>${fmt(total)}</strong> match${total === 1 ? "es" : ""}. Nothing ticked = all of that kind.` : plan?.error || "Counting…"}</p>
    <div class="sb-actions" ${sty("margin-top:.6rem")}>
      ${actionBtn("history", "1. Full history on meowdb", "meowdb: back to launch (sign in on meowdb, Windia)", ok ? total - plan.no_history - plan.no_meowdb_page : 0, ok ? total - plan.no_meowdb_page : 0, !ok || !total)}
      ${actionBtn("listings", "2. Listings and sales", "cozy.markets: scanned in the last day", ok ? total - plan.scan_stale : 0, total, !ok || !total)}
      ${actionBtn("prices", "3. Price list", "cozy.markets: one list per type", ok ? total - plan.never_scanned : 0, total, !ok || !total)}
      ${actionBtn("meso", "4. meso.watch per item", "listings and daily history of each item, one at a time (about 1 a second)", ok ? total - plan.no_game_id : 0, ok ? total - plan.no_game_id : 0, !ok || !total)}
      <button class="btn btn--primary btn--sm" type="button" data-go="all" title="Runs 1, 2 and 4 at the same time" ?disabled=${!ok || !total}>Run 1, 2 and 4 together</button>
      <a class="sb-btn" href="https://meso.watch/items" target="_blank" rel="noopener"><strong>5. meso.watch table</strong><span>Open it; the extension reads the table you see</span><small>the whole price list at once</small></a>
    </div>
    <label class="small" ${sty("display:inline-flex;gap:.4rem;margin-top:.6rem")}><input type="checkbox" id="sb-redo" .checked=${live(!!S.redo)}> Also redo what is already done</label>
    <p id="sb-msg" class="small" role="status" ${sty("min-height:1.4em")}></p>`, host);
}
const say = (kind, t, pct = null) => {
  const m = $("#sb-msg"); if (m) m.textContent = t;
  const run = running.get(kind); if (!run) return;
  run.text = t; if (pct != null) { run.pct = pct; draw(); }   // the running button shows the new bar and text
};
const progress = (say, label, t0, offset, total) => (txt) => {
  const m = /(\d[\d,]*)\s+of\s+(\d[\d,]*)/i.exec(txt); if (!m) { say(`${label}: ${txt}`); return; }
  const n = +m[1].replace(/,/g, "") + offset, el = (Date.now() - t0) / 1000, rate = n / Math.max(1, el), left = rate > 0 ? Math.round((total - n) / rate) : 0;
  say(`${label}: ${Math.round((n / total) * 100)}% (${n} of ${total})${n > 1 ? `, ${rate.toFixed(1)}/s, about ${left < 90 ? left + " s" : Math.round(left / 60) + " min"} left` : ""}`, (n / total) * 100);
};

async function go(kind) {
  if (running.has(kind)) { say(kind, "This scan is already running."); return; }
  const items = plan.items, day = Date.now() - 24 * 3600e3; running.set(kind, { pct: 0, text: "starting" }); draw();
  const tell = (t, pct = null) => say(kind, t, pct);
  try {
    if (kind === "history") {
      const ids = items.filter((i) => i.meowdb_id && (S.redo || !i.history_days)).map((i) => i.meowdb_id);
      if (!ids.length) { tell("Nothing to do: every match already has history."); return; }
      let done = 0, asked = 0; const t0 = Date.now();
      for (const part of chunks(ids, 300)) { const j = await getNewData({ kind: "history-scan", params: { meowdb_ids: part } }, { onProgress: progress(tell, "History", t0, asked, ids.length) }); done += j.result?.count || 0; asked += part.length; }
      tell(`History filed for ${done} of ${ids.length} items.`, 100);
    } else if (kind === "listings") {
      const ids = items.filter((i) => S.redo || !i.last_scan || Date.parse(i.last_scan) < day).map((i) => i.id);
      if (!ids.length) { tell("Nothing to do: every match was scanned in the last day."); return; }
      let n = 0, listings = 0, asked = 0; const t0 = Date.now();
      for (const part of chunks(ids, 40)) { const j = await getNewData({ kind: "items-scan", params: { ids: part, window_seconds: 86400 } }, { onProgress: progress(tell, "Listings", t0, asked, ids.length) }); n += j.result?.count || 0; listings += j.result?.listings || 0; asked += part.length; }
      tell(`Scanned ${n} items, ${fmt(listings)} listings saved.`, 100);
    } else if (kind === "meso") {
      const ids = items.filter((i) => i.game_id).map((i) => i.game_id);
      if (!ids.length) { tell("No item here has a game id yet: run the meowdb card scan first."); return; }
      let done = 0, asked = 0; const t0 = Date.now();
      for (const part of chunks(ids, 150)) { const j = await getNewData({ kind: "mesowatch-scan", params: { game_ids: part, history: true } }, { onProgress: progress(tell, "meso.watch", t0, asked, ids.length) }); done += j.result?.count || 0; asked += part.length; }
      tell(`meso.watch: ${done} of ${ids.length} items read.`, 100);
    } else {
      const subs = S.scope === "scrolls" ? null : (pick().length ? pick() : Object.values(GEAR).flat().map((g) => g[2]));
      const urls = S.scope === "scrolls" ? ["https://cozy.markets/items?cat=Use&sub=Scroll"] : subs.map((sub) => `https://cozy.markets/items?cat=Equip&sub=${encodeURIComponent(sub)}${S.job !== "all" ? "&job=" + S.job : ""}${S.lvMax ? "&lvl=" + S.lvMax : ""}`);
      let k = 0;
      for (const u of urls) { await getNewData({ kind: "list-prices", params: { url: u } }, { onProgress: (t) => tell(`Prices, list ${k + 1} of ${urls.length}: ${t}`, (k / urls.length) * 100) }); k++; }
      tell(`Price lists read: ${urls.length}.`, 100);
    }
  } catch (e) { tell(e.message); } finally { running.delete(kind); await refresh(); }
}

export function mountScanBuilder(el) {
  host = el;
  el.addEventListener("change", (e) => {
    const t = e.target;
    if (t.dataset.pick) { const k = t.dataset.pick; S[k] = t.checked ? [...new Set([...S[k], t.value])] : S[k].filter((x) => x !== t.value); }
    else if (t.id === "sb-job") S.job = t.value; else if (t.id === "sb-lv1") S.lvMin = Number(t.value) || 0; else if (t.id === "sb-lv2") S.lvMax = Number(t.value) || 0;
    else if (t.id === "sb-redo") { S.redo = t.checked; save(); return; } else return;
    save(); refresh();
  });
  el.addEventListener("click", (e) => {
    const sc = e.target.closest("[data-scope]"); if (sc) { S.scope = sc.dataset.scope; save(); refresh(); return; }
    const p = e.target.closest("[data-preset]"); if (p) { const [, v] = PRESETS[+p.dataset.preset]; S.scope = v.scope; S.gear = (v.groups || []).flatMap((g) => GEAR[g].map((x) => x[0] + "|" + x[1])); S.stats = v.stats || []; S.tiers = v.tiers || []; save(); refresh(); return; }
    const gt = e.target.closest("[data-grp]"); if (gt) { const list = (GEAR[gt.dataset.grp] || []).map(([l, w]) => l + "|" + w); const all = list.every((x) => S.gear.includes(x)); S.gear = all ? S.gear.filter((x) => !list.includes(x)) : [...new Set([...S.gear, ...list])]; save(); refresh(); return; }
    const g = e.target.closest("[data-go]"); if (g && !g.disabled) { if (g.dataset.go === "all") { go("history"); go("listings"); go("meso"); } else go(g.dataset.go); }
  });
  draw(); refresh();
}
