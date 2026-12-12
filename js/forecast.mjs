// The hub's look-alike forecast (/api/forecast) as one table cell, the same in every app.
// Top line: the 30-day call (buy / hold / sell) and the price in 30 days; second line: the bad to extreme range and growth a day.
import { html } from "./view.mjs";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const short = (v) => { if (v == null || !Number.isFinite(v)) return "—"; const a = Math.abs(v); return a >= 1e9 ? (v / 1e9).toFixed(2) + "B" : a >= 1e6 ? (v / 1e6).toFixed(a >= 1e8 ? 0 : 1) + "M" : a >= 1e3 ? Math.round(v / 1e3) + "K" : String(Math.round(v)); };
const pct = (v, d = 0) => (v == null || !Number.isFinite(v) ? "" : (v > 0 ? "+" : "") + (v * 100).toFixed(d) + "%");
const TONE = { buy: "good", hold: "info", sell: "bad" };

/** Map key -> forecast. Ask by ids (numbers) and/or names; keys are the id and the lower-case name. */
export async function loadForecast({ ids = [], names = [], all = false } = {}, base = "") {
  const q = new URLSearchParams(); if (all) q.set("all", "1");
  if (ids.length) q.set("ids", ids.join(","));
  if (names.length) q.set("names", names.join("|"));
  const out = new Map();
  try {
    const r = await fetch(`${base}/api/forecast?${q}`); if (!r.ok) return out;
    for (const f of (await r.json()).items || []) { out.set(f.id, f); out.set(String(f.name).toLowerCase(), f); }
  } catch { /* hub off: no forecast column values */ }
  return out;
}

export const forecastSortValue = (f) => (f?.gain30Pct ?? null);
export const FORECAST_TITLE = "What items that looked like this one did over the next 30 days (hub, all past sales): the call, the median price in 30 days, below it the bad to extreme case and the growth a day.";

/** The same cell as a lit template (for tables drawn with tableView). */
export function forecastView(f) {
  if (!f || !f.call) return html`<small class="muted">no forecast</small>`;
  return html`<span class=${`chip chip--${TONE[f.call] || "muted"}`} title=${f.why || ""}>${f.call}</span> ${short(f.f30)}${f.gain30Pct != null ? html` <small class=${f.gain30Pct >= 0 ? "pos" : "neg"}>${pct(f.gain30Pct)}</small>` : ""}<br><small class="muted">${short(f.lo)} – ${short(f.hi)}${f.perDay != null ? ` · ${pct(f.perDay, 2)}/day` : ""}${f.up != null ? ` · ${Math.round(f.up * 100)}% rose` : ""}</small>`;
}

export function forecastCell(f) {
  if (!f || !f.call) return `<small class="muted">no forecast</small>`;
  const t = TONE[f.call] || "muted";
  return `<span class="chip chip--${t}" title="${esc(f.why || "")}">${esc(f.call)}</span> ${short(f.f30)}${f.gain30Pct != null ? ` <small class="${f.gain30Pct >= 0 ? "pos" : "neg"}">${pct(f.gain30Pct)}</small>` : ""}`
    + `<br><small class="muted">${short(f.lo)} – ${short(f.hi)}${f.perDay != null ? ` · ${pct(f.perDay, 2)}/day` : ""}${f.up != null ? ` · ${Math.round(f.up * 100)}% rose` : ""}</small>`;
}
