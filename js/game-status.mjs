// Tells the user when the game files may be out of date, and offers to extract them again.
// Two things raise it: the game on this PC changed since the last extract, or the sites showed items the game files do not have
// (the hub refuses those: the game files are the truth). Asks once per situation (a "Not now" is remembered for six hours).
import { hub, hubPost } from "./hub.mjs";
import { ask } from "./dialog.mjs";
import { toast } from "./feedback.mjs";
import * as view from "./view.mjs";

const HOURS6 = 6 * 3600e3, KEY = "msc.gameStatus.snoozed";
const snoozed = () => { try { return JSON.parse(sessionStorage.getItem(KEY) || localStorage.getItem(KEY) || "null"); } catch { return null; } };
const snooze = (sig) => { try { localStorage.setItem(KEY, JSON.stringify({ sig, until: Date.now() + HOURS6 })); } catch { /* private window: it asks again next time */ } };

/** What the pop-up should say for a status answer, or null when there is nothing to ask. Pure. */
export function gameNotice(st) {
  if (!st) return null;
  const names = (st.refused?.items || []).map((i) => i.name), update = !!st.update?.available;
  if (!update && !names.length) return null;
  const parts = [];
  if (update) parts.push(`The game on this PC changed since the last extract (${st.update.reason}).`);
  if (names.length) parts.push(`${st.refused.count} name${st.refused.count === 1 ? "" : "s"} listed by the sites ${st.refused.count === 1 ? "is" : "are"} not in the game files, and the game on this PC has changed since the last extract, so ${st.refused.count === 1 ? "it" : "they"} may be newer than your extract. The hub did not store ${st.refused.count === 1 ? "it" : "them"}.`);
  const ig = st.refused?.ignored; if (ig?.count) parts.push(`${ig.count} other name${ig.count === 1 ? " was" : "s were"} set aside (${Object.entries(ig.by_class || {}).map(([k, v]) => `${v} ${k === "not-item" ? "not items" : k === "not-in-game" ? "not in the game" : k}`).join(", ")}).`);
  if (st.game?.extracted_at) parts.push(`Last extract: ${String(st.game.extracted_at).slice(0, 10)}${st.game.client_version ? ` (game version ${st.game.client_version})` : ""}.`);
  return { sig: `${update ? "u" : ""}${names.length}:${names.slice(0, 5).join("|")}`, text: parts.join(" "), list: names.slice(0, 12), more: Math.max(0, names.length - 12), extracting: !!st.extract?.running };
}

/** The review window: unmatched names 25 at a time with a search box; each row keeps its place when a decision is made (the buttons swap for "Undo" in the same spot). */
export async function reviewNames() {
  const d = document.createElement("dialog"); d.className = "ask ask--wide"; document.body.appendChild(d);
  const state = { q: "", page: 0, rows: [], decided: new Map(), pick: null, hits: [], hq: "", err: "" };
  const PAGE = 25, key = (n) => String(n).toLowerCase().replace(/[^a-z0-9]/g, "");
  const load = async () => {
    const [st, dec] = await Promise.all([hub("/api/game/status", { ttl: 0 }).catch(() => null), hub("/api/game/triage", { ttl: 0 }).catch(() => null)]);
    const pend = (st?.refused?.items || []).map((i) => ({ name: i.name }));
    const done = [...(dec?.ignored || []), ...(dec?.aliases || [])].filter((x) => x.by !== "auto" || x.class !== "not-in-game" || true);
    const seen = new Set(); state.rows = [];
    for (const r of [...pend, ...done]) { const k = key(r.name); if (seen.has(k)) continue; seen.add(k); state.rows.push({ name: r.name }); }
    state.decided = new Map(); for (const x of done) state.decided.set(key(x.name), x.item_id ? `spelling of ${x.game_name}` : x.class === "not-item" ? "not an item" : "not in the game");
  };
  const send = async (kind, name, extra = {}) => {
    state.err = ""; const r = await hubPost("/api/game/triage", { kind, name, ...extra }).catch((e) => ({ ok: false, error: e.message }));
    if (!r?.ok) { state.err = r?.error || "the hub said no"; toast(state.err, { tone: "bad" }); } else {
      const k = key(name);
      if (kind === "undo") state.decided.delete(k); else state.decided.set(k, kind === "alias" ? `spelling of ${extra.game_name}` : kind === "not_item" ? "not an item" : "not in the game");
      if (kind === "alias") state.pick = null;
    }
    paint();
  };
  const search = async (q) => { state.hq = q; if (q.length < 2) { state.hits = []; paint(); return; } const r = await hub(`/api/game/items?q=${encodeURIComponent(q)}&limit=8`, { ttl: 60000 }).catch(() => null); if (state.hq === q) { state.hits = (r?.items || []).slice(0, 8); paint(); } };
  const paint = () => {
    const q = key(state.q), list = state.rows.filter((r) => !q || key(r.name).includes(q)), pages = Math.max(1, Math.ceil(list.length / PAGE));
    state.page = Math.min(state.page, pages - 1); const rows = list.slice(state.page * PAGE, state.page * PAGE + PAGE);
    view.render(view.html`<div class="ask__form" ${view.sty("min-width:min(46rem,92vw)")}><h2>Unmatched names (${state.rows.length})</h2>
      <p>The hub already sorts these by itself. Only click when it got one wrong.</p>
      <input type="search" aria-label="Search the names" placeholder="Search names" .value=${state.q} @input=${(e) => { state.q = e.target.value; state.page = 0; paint(); const el = /** @type {HTMLInputElement | null} */ (d.querySelector("input[type=search]")); el?.focus(); }}>
      <div ${view.sty("height:26rem;overflow:auto")} role="list">${view.repeat(rows, (r) => key(r.name), (r) => { const k = key(r.name), dec = state.decided.get(k);
        return view.html`<div role="listitem" ${view.sty("display:flex;gap:.4rem;align-items:center;min-height:2.2rem;border-bottom:1px solid #8884")}><span ${view.sty("flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap")} title=${r.name}>${r.name}</span>
          ${dec ? view.html`<em>${dec}</em><button type="button" @click=${() => send("undo", r.name)}>Undo</button>` : view.html`
            <button type="button" @click=${() => send("ignore", r.name)}>Not in the game</button>
            <button type="button" @click=${() => { state.pick = r.name; state.hits = []; state.hq = ""; paint(); }}>Different spelling</button>
            <button type="button" @click=${() => send("not_item", r.name)}>Not an item</button>`}</div>`; })}</div>
      <div ${view.sty("display:flex;gap:.5rem;align-items:center;min-height:2.2rem")}><button type="button" ?disabled=${state.page === 0} @click=${() => { state.page--; paint(); }}>Back</button><span>Page ${state.page + 1} of ${pages}</span><button type="button" ?disabled=${state.page >= pages - 1} @click=${() => { state.page++; paint(); }}>Next</button><span ${view.sty("flex:1")}></span><button type="button" @click=${() => d.close()}>Close</button></div>
      <div ${view.sty("min-height:11rem")}>${state.pick ? view.html`<p>Which game item is "${state.pick}"?</p><input type="search" aria-label="Search the game items" placeholder="Search the game items" @input=${(e) => search(e.target.value.trim())}>
        <div role="list">${state.hits.map((h) => view.html`<div role="listitem"><button type="button" @click=${() => send("alias", state.pick, { item_id: Number(h.id), game_name: h.name })}>${h.name} (#${h.id})</button></div>`)}</div>
        <button type="button" @click=${() => { state.pick = null; paint(); }}>Cancel</button>` : view.nothing}</div></div>`, d);
  };
  await load(); paint(); d.addEventListener("close", () => d.remove()); d.showModal();
}

let busy = false;
async function check() {
  if (busy) return;
  const st = await hub("/api/game/status", { ttl: 0 }).catch(() => null), n = gameNotice(st);
  if (!n || n.extracting) return;
  const s = snoozed(); if (s && s.sig === n.sig && s.until > Date.now()) return;
  busy = true;
  try {
    const yes = await ask({ title: "The game files may be out of date", text: n.text, list: n.list, note: (n.more ? `…and ${n.more} more. ` : "") + "Extract the latest data from the installed game? It reads the game files only, takes a few minutes, and the hub then adds, updates and removes items to match.", ok: "Extract now", cancel: "Not now", html: view.html`<p><button type="button" @click=${() => reviewNames()}>Review the names</button> Mark one as not in the game, a different spelling, or not an item.</p>` });
    if (!yes) { snooze(n.sig); return; }
    const r = await hubPost("/api/game/extract", {}).catch((e) => ({ ok: false, error: e.message }));
    if (!r?.ok) { toast(`Could not start the extract: ${r?.error || "the hub said no"}`, { tone: "bad" }); return; }
    toast("Extracting the game files. This takes a few minutes; you can keep working.", { tone: "info" });
    for (let i = 0; i < 180; i++) {   // up to 30 minutes, checked every 10 s
      await new Promise((ok) => setTimeout(ok, 10000));
      const now = await hub("/api/game/status", { ttl: 0 }).catch(() => null);
      if (now && !now.extract?.running) {
        const c = now.changes?.counts, ok = now.extract?.exit === 0;
        toast(ok && c ? `Game files updated: ${c.added} new, ${c.changed} edited, ${c.removed} removed items.` : "The extract did not finish well; see the extract log.", { tone: ok ? "good" : "bad", timeout: 15000 });
        break;
      }
    }
  } finally { busy = false; }
}

/** Starts the watching: a first look soon after the page opens, then every ten minutes. */
export function watchGameStatus() { setTimeout(check, 6000); setInterval(check, 10 * 60000); }
