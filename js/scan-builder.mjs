// Scan builder: choose scrolls or equipment (type, class, level, stat, tier), see what the hub already has for each, and start the extension.
// Used by the Wiki's Data page. Needs the hub (/api/scan-plan) and the extension for the jobs.
import { hub, getNewData } from "/shared/js/hub.mjs";
import { esc, fmt } from "/shared/js/bento.mjs";
// ---------- scan builder: pick what to scan, see what the hub already has, start the extension ----------
const $ = (s, r = document) => r.querySelector(s);
const SB = { scope: "scrolls", subs: new Set(), stats: new Set(), tiers: new Set(), job: "all", lvMin: 30, lvMax: 60, plan: null, busy: false };
const SB_SLOTS = ["Claw", "Dagger", "Bow", "Crossbow", "Spear", "Polearm", "One-Handed Sword", "One-Handed Axe", "One-Handed Blunt Weapon", "Two-handed Sword", "Two-handed Axe", "Two-handed Blunt Weapon", "Wand", "Staff", "Shield", "Gloves", "Cape", "Earring", "Hat", "Topwear", "Bottomwear", "Overall", "Shoes", "Pet Equip"];
const SB_EQUIP = ["Claw", "Dagger", "Bow", "Crossbow", "Polearm", "Spear", "Wand", "Staff", "One-Handed Sword", "One-Handed Axe", "One-Handed Blunt Weapon", "Two-Handed Sword", "Two-Handed Axe", "Two-Handed Blunt Weapon", "Shield", "Hat", "Top", "Bottom", "Overall", "Shoes", "Gloves", "Cape", "Earring"];
const SB_STATS = [["watk", "Weapon attack"], ["matk", "Magic attack"], ["critRate", "Crit rate"], ["critDmg", "Crit damage"], ["luk", "LUK"], ["dex", "DEX"], ["str", "STR"], ["int", "INT"], ["acc", "Accuracy"], ["avoid", "Avoid"], ["speed", "Speed"], ["jump", "Jump"], ["hp", "HP"], ["mp", "MP"], ["wdef", "Defence"]];
const SB_TIERS = ["Lesser", "Intermediate", "Greater", "Chaos"];
const SB_PRESETS = [["All scrolls", { scope: "scrolls" }], ["Weapon scrolls", { scope: "scrolls", subs: ["Claw", "Dagger", "Bow", "Crossbow", "Spear", "Polearm", "One-Handed Sword", "One-Handed Axe", "One-Handed Blunt Weapon", "Two-handed Sword", "Two-handed Axe", "Two-handed Blunt Weapon", "Wand", "Staff"] }], ["Crit scrolls", { scope: "scrolls", stats: ["critRate", "critDmg"] }], ["Shoes, capes, gloves, earrings, hats", { scope: "scrolls", subs: ["Shoes", "Cape", "Gloves", "Earring", "Hat"] }], ["All equipment Lv 30 to 60", { scope: "equips" }]];
const sbQuery = () => { const q = new URLSearchParams({ scope: SB.scope }); if (SB.subs.size) q.set("subs", [...SB.subs].join(",")); if (SB.scope === "scrolls") { if (SB.stats.size) q.set("stats", [...SB.stats].join(",")); if (SB.tiers.size) q.set("tiers", [...SB.tiers].join(",")); } else { q.set("job", SB.job); if (SB.lvMin) q.set("lvMin", SB.lvMin); if (SB.lvMax) q.set("lvMax", SB.lvMax); } return q.toString(); };
const chunks = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
async function sbRefresh() { try { SB.plan = await hub("/api/scan-plan?" + sbQuery(), { ttl: 0 }); } catch (e) { SB.plan = { error: e.message }; } sbDraw(); }
function sbDraw() {
  const host = $("#sb"); if (!host) return;
  const box = (name, vals, labelOf = (x) => x) => vals.map((v) => { const k = Array.isArray(v) ? v[0] : v, l = Array.isArray(v) ? v[1] : labelOf(v); return `<label class="chk"><input type="checkbox" data-sb="${name}" value="${esc(k)}"${SB[name].has(k) ? " checked" : ""}> ${esc(l)}</label>`; }).join(" ");
  const pl = SB.plan, no = pl && !pl.error;
  host.innerHTML = `<div class="filters">${SB_PRESETS.map(([n], i) => `<button class="btn btn--ghost btn--sm" type="button" data-preset="${i}">${esc(n)}</button>`).join("")}</div>
    <div class="filters"><label class="field"><span class="field__label">What</span><select id="sb-scope"><option value="scrolls"${SB.scope === "scrolls" ? " selected" : ""}>Scrolls</option><option value="equips"${SB.scope === "equips" ? " selected" : ""}>Equipment</option></select></label>
      ${SB.scope === "equips" ? `<label class="field"><span class="field__label">Class</span><select id="sb-job">${[["all", "All classes"], ["Warrior", "Warrior"], ["Mage", "Magician"], ["Bowman", "Bowman"], ["Thief", "Thief"], ["Pirate", "Pirate"]].map(([k, l]) => `<option value="${k}"${SB.job === k ? " selected" : ""}>${l}</option>`).join("")}</select></label>
      <label class="field"><span class="field__label">Level from</span><input id="sb-lv1" type="number" min="0" max="200" value="${SB.lvMin || ""}"></label><label class="field"><span class="field__label">to</span><input id="sb-lv2" type="number" min="0" max="200" value="${SB.lvMax || ""}"></label>` : ""}</div>
    <p class="small"><strong>${SB.scope === "scrolls" ? "For which gear (empty = all)" : "Equipment type (empty = all)"}</strong><br>${box("subs", SB.scope === "scrolls" ? SB_SLOTS : SB_EQUIP)}</p>
    ${SB.scope === "scrolls" ? `<p class="small"><strong>Stat (empty = all)</strong><br>${box("stats", SB_STATS)}</p><p class="small"><strong>Scroll tier (empty = all)</strong><br>${box("tiers", SB_TIERS)}</p>` : ""}
    <div class="stat-chips">${no ? `<span class="stat-chip"><small>matches</small>${fmt(pl.total)}</span><span class="stat-chip ${pl.no_history ? "stat-chip--warn" : "stat-chip--good"}"><small>without meowdb history</small>${fmt(pl.no_history)}</span><span class="stat-chip"><small>listings older than a day or never scanned</small>${fmt(pl.scan_stale)}</span><span class="stat-chip"><small>no meowdb page known</small>${fmt(pl.no_meowdb_page)}</span>` : `<span class="muted small">${esc(pl?.error || "Counting…")}</span>`}</div>
    <div class="filters"><button class="btn" type="button" data-go="history"${no && pl.total ? "" : " disabled"}>1. History on meowdb (back to launch)</button><button class="btn" type="button" data-go="listings"${no && pl.total ? "" : " disabled"}>2. Listings and sales on cozy.markets</button><button class="btn" type="button" data-go="prices"${no && pl.total ? "" : " disabled"}>3. Price list on cozy.markets</button><a class="btn btn--ghost" href="https://meso.watch/items" target="_blank" rel="noopener">4. meso.watch: open its price table</a></div>
    <label class="chk small"><input type="checkbox" id="sb-all"> Also redo the ones that already have data</label>
    <p id="sb-msg" class="small muted" role="status"></p>
    <p class="small muted">The extension runs the job in the tab it opens: step 1 needs you signed in on meowdb (Windia), steps 2 and 3 run on cozy.markets. meowdb is used for the long history only; the current prices and listings come from cozy.markets and meso.watch. meso.watch forbids crawling, so its table is read from the page you open (everything loads at once; nothing else is requested).</p>`;
}
async function sbGo(kind) {
  const msg = $("#sb-msg"), say = (t) => { msg.textContent = t; };
  if (SB.busy) { say("A scan is already running."); return; } SB.busy = true;
  const redo = $("#sb-all")?.checked, items = SB.plan.items;
  try {
    if (kind === "history") {
      const ids = items.filter((i) => i.meowdb_id && (redo || !i.history_days)).map((i) => i.meowdb_id);
      if (!ids.length) { say("Nothing to do: every match already has history."); return; }
      let done = 0;
      for (const part of chunks(ids, 300)) { const j = await getNewData({ kind: "history-scan", params: { meowdb_ids: part } }, { onProgress: (t) => say(`History: ${t} (batch of ${part.length}, ${done} done)`) }); done += j.result?.count || 0; }
      say(`History filed for ${done} of ${ids.length} items.`);
    } else if (kind === "listings") {
      const day = Date.now() - 24 * 3600e3, ids = items.filter((i) => redo || !i.last_scan || Date.parse(i.last_scan) < day).map((i) => i.id);
      if (!ids.length) { say("Nothing to do: every match was scanned in the last day."); return; }
      let n = 0, listings = 0;
      for (const part of chunks(ids, 40)) { const j = await getNewData({ kind: "items-scan", params: { ids: part, window_seconds: 86400 } }, { onProgress: (t) => say(`Listings: ${t} (${n} of ${ids.length} done)`) }); n += j.result?.count || 0; listings += j.result?.listings || 0; }
      say(`Scanned ${n} items, ${fmt(listings)} listings saved.`);
    } else if (kind === "prices") {
      const urls = SB.scope === "scrolls" ? ["https://cozy.markets/items?cat=Use&sub=Scroll"] : (SB.subs.size ? [...SB.subs] : SB_EQUIP).map((sub) => `https://cozy.markets/items?cat=Equip&sub=${encodeURIComponent(sub)}${SB.job !== "all" ? "&job=" + SB.job : ""}${SB.lvMax ? "&lvl=" + SB.lvMax : ""}`);
      let n = 0;
      for (const u of urls) { const j = await getNewData({ kind: "list-prices", params: { url: u } }, { onProgress: (t) => say(`Prices: ${t} (${++n - 1} of ${urls.length} lists done)`) }); }
      say(`Price lists read: ${urls.length}.`);
    }
    await sbRefresh();
  } catch (e) { say(e.message); } finally { SB.busy = false; }
}
function sbBind() {
  const host = $("#sb"); if (!host) return;
  host.addEventListener("change", (e) => {
    const t = e.target;
    if (t.dataset.sb) { t.checked ? SB[t.dataset.sb].add(t.value) : SB[t.dataset.sb].delete(t.value); sbRefresh(); }
    else if (t.id === "sb-scope") { SB.scope = t.value; SB.subs.clear(); SB.stats.clear(); SB.tiers.clear(); sbRefresh(); }
    else if (t.id === "sb-job") { SB.job = t.value; sbRefresh(); } else if (t.id === "sb-lv1") { SB.lvMin = Number(t.value) || 0; sbRefresh(); } else if (t.id === "sb-lv2") { SB.lvMax = Number(t.value) || 0; sbRefresh(); }
  });
  host.addEventListener("click", (e) => {
    const p = e.target.closest("[data-preset]"); if (p) { const [, v] = SB_PRESETS[Number(p.dataset.preset)]; SB.scope = v.scope; SB.subs = new Set(v.subs || []); SB.stats = new Set(v.stats || []); SB.tiers = new Set(v.tiers || []); sbRefresh(); return; }
    const g = e.target.closest("[data-go]"); if (g) sbGo(g.dataset.go);
  });
  sbDraw(); sbRefresh();
}


export function mountScanBuilder(host) { host.innerHTML = '<div id="sb"></div>'; sbBind(); }
