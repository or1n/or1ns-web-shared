// Tells the user when the game files may be out of date, and offers to extract them again.
// Two things raise it: the game on this PC changed since the last extract, or the sites showed items the game files do not have
// (the hub refuses those: the game files are the truth). Asks once per situation (a "Not now" is remembered for six hours).
import { hub, hubPost } from "./hub.mjs";
import { ask } from "./dialog.mjs";
import { toast } from "./feedback.mjs";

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
  if (names.length) parts.push(`The sites listed ${st.refused.count} item${st.refused.count === 1 ? "" : "s"} that the game files do not have, so the hub did not store them.`);
  return { sig: `${update ? "u" : ""}${names.length}:${names.slice(0, 5).join("|")}`, text: parts.join(" "), list: names.slice(0, 12), more: Math.max(0, names.length - 12), extracting: !!st.extract?.running };
}

let busy = false;
async function check() {
  if (busy) return;
  const st = await hub("/api/game/status", { ttl: 0 }).catch(() => null), n = gameNotice(st);
  if (!n || n.extracting) return;
  const s = snoozed(); if (s && s.sig === n.sig && s.until > Date.now()) return;
  busy = true;
  try {
    const yes = await ask({ title: "The game files may be out of date", text: n.text, list: n.list, note: (n.more ? `…and ${n.more} more. ` : "") + "Extract the latest data from the installed game? It reads the game files only, takes a few minutes, and the hub then adds, updates and removes items to match.", ok: "Extract now", cancel: "Not now" });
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
