// Shared, dependency-free SVG line chart (shared/design/components.css .chart). Colour a series with a class that sets --c; add "is-dashed" for a dashed line.
// One or more series over time, with dated ticks, a legend and a tooltip per point.
import { esc } from "./kit.mjs";
const day = (t) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });
export const COLORS = ["#4cc38a", "#f2b01e", "#5aa9ff", "#ff7a7a", "#b48cff", "#35d0c7", "#ff9f43", "#e66fbd", "#a3d65c", "#8aa0b8"];
const when = (t) => new Date(t).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** A distinct colour for series number i (golden-angle hues): use it when there are more series than COLORS has. */
export const seriesColor = (i) => `hsl(${Math.round((i * 137.508) % 360)} 70% 58%)`;

/**
 * The price points of one series as a table under a chart (newest first): { name, color, points: [{ t, y, note }] }.
 * opts: { format(y) -> text, dateHeader, valueHeader, noteHeader }.
 */
export function pointsTable(s, { format = (y) => String(y), dateHeader = "Date", valueHeader = "Price", noteHeader = "Note" } = {}) {
  const rows = [...s.points].reverse().map((p) => `<tr><td>${esc(new Date(p.t).toLocaleDateString())}</td><td class="num">${esc(format(p.y))}</td><td>${esc(p.note || "")}</td></tr>`).join("");
  return `<div class="data-table"><h3 class="small"><span style="color:${esc(s.color || "var(--accent)")}">●</span> ${esc(s.name)}: ${s.points.length} points</h3><table class="sort-table"><thead><tr><th>${esc(dateHeader)}</th><th class="num">${esc(valueHeader)}</th><th>${esc(noteHeader)}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

/** Nice round tick values between lo and hi. */
function ticks(lo, hi, n = 4) {
  const span = hi - lo || Math.abs(hi) || 1;
  const raw = span / n;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) || raw;
  const out = [];
  for (let v = Math.floor(lo / step) * step; v <= hi + step * 0.001; v += step) out.push(+v.toFixed(6));
  return out;
}

const DAY = 864e5;
/** Date ticks every 1h .. 90d at local midnights/hours, spaced so each label keeps 25% padding to the next. */
function dateTicks(x0, x1, plotW, hourLabels) {
  const span = x1 - x0, steps = [1, 2, 3, 6, 12].map((h) => h * 3600e3).concat([1, 2, 3, 7, 14, 30, 60, 90].map((d) => d * DAY));
  const labelW = (hourLabels ? 11 : 6) * 6.8, minGap = labelW * 1.25;
  const step = steps.find((st) => (st / span) * plotW >= minGap) || steps[steps.length - 1];
  const d = new Date(x0); if (step >= DAY) d.setHours(0, 0, 0, 0); else d.setMinutes(0, 0, 0);
  const out = [];
  for (let t = d.getTime(); t <= x1; ) { if (t >= x0) out.push(t); if (step >= DAY) { const n = new Date(t); t = new Date(n.getFullYear(), n.getMonth(), n.getDate() + Math.round(step / DAY)).getTime(); } else t += step; }
  return { out, hours: step < DAY };
}

/**
 * series: [{ key, name, cls, points: [{ t, y, note }] }]; opts: { unit, digits, empty }
 * Series keep their colour by cls (an app class that sets --c).
 * Options: dense (a date line and label as often as they fit, with 25% padding, and more value lines), thin (hairline lines),
 * xLabel(t) (your own x-axis text, e.g. "day 5" when x is not a date), off (Set of series keys drawn at 10% opacity), focus (a series key: the others drawn at 10%), onSeriesClick(key) (legend entries and dots become clickable).
 */
export function renderSeriesChart(el, series, opts = {}) {
  const { unit = "", digits = 2, empty = "No history yet. Import a CSV to start a price history." } = opts;
  const all = series.flatMap((s) => s.points);
  if (!all.length) { el.innerHTML = `<p class="empty">${esc(empty)}</p>`; return; }
  const W = 1200, H = opts.dense ? 460 : 320, pad = { t: 14, r: 24, b: 30, l: 78 };
  const ts = all.map((p) => p.t);
  let x0 = Number.isFinite(opts.xMin) ? Math.min(opts.xMin, Math.min(...ts)) : Math.min(...ts), x1 = Math.max(...ts, Number.isFinite(opts.xMax) ? opts.xMax : -Infinity);
  if (x0 === x1) { x0 -= 12 * 3600e3; x1 += 12 * 3600e3; }
  const ys = all.map((p) => p.y);
  let lo = Math.min(...ys), hi = Math.max(...ys);
  if (lo === hi) { lo *= 0.9; hi *= 1.1; }
  lo = Math.max(0, lo - (hi - lo) * 0.1);
  hi += (hi - lo) * 0.1;
  const yt = ticks(lo, hi, opts.dense ? Math.floor((H - 14 - 30) / 17.5) : 6);
  lo = Math.min(lo, yt[0]); hi = Math.max(hi, yt[yt.length - 1]);
  const sx = (t) => pad.l + ((t - x0) / (x1 - x0)) * (W - pad.l - pad.r);
  const sy = (y) => pad.t + (1 - (y - lo) / (hi - lo || 1)) * (H - pad.t - pad.b);
  const fmt = (y) => y.toLocaleString("en-US", { maximumFractionDigits: digits });
  // axis labels are short (850K, 1.2M, 1.15B) so every step has room
  const ax = (y) => (unit !== "meso" ? fmt(y) : Math.abs(y) >= 1e9 ? +(y / 1e9).toFixed(2) + "B" : Math.abs(y) >= 1e6 ? +(y / 1e6).toFixed(2) + "M" : Math.abs(y) >= 1e3 ? +(y / 1e3).toFixed(1) + "K" : String(Math.round(y)));
  const xTicks = [...new Set([...ts, ...(Number.isFinite(opts.xMin) ? [x0] : [])])].sort((a, b) => a - b);
  let xShown = xTicks.length <= 6 ? xTicks : xTicks.filter((_, i) => i % Math.ceil(xTicks.length / 6) === 0), hourLabels = false;
  if (opts.dense) { const dt = dateTicks(x0, x1, W - pad.l - pad.r, (x1 - x0) < 4 * DAY); xShown = dt.out; hourLabels = dt.hours; }
  const label = opts.xLabel || ((t) => (hourLabels ? when(t) : day(t)));

  const grid = yt.map((v) => `<line x1="${pad.l}" x2="${W - pad.r}" y1="${sy(v).toFixed(1)}" y2="${sy(v).toFixed(1)}" class="grid"/>
    <text x="${pad.l - 8}" y="${(sy(v) + 4).toFixed(1)}" class="tick" text-anchor="end">${ax(v)}</text>`).join("");
  const xs = xShown.map((t) => `<text x="${sx(t).toFixed(1)}" y="${H - 8}" class="tick" text-anchor="middle">${esc(label(t))}</text>`).join("");
  const vgrid = opts.dense ? xShown.map((t) => `<line x1="${sx(t).toFixed(1)}" x2="${sx(t).toFixed(1)}" y1="${pad.t}" y2="${(H - pad.b).toFixed(1)}" class="grid"/>`).join("") : "";
  const clickable = typeof opts.onSeriesClick === "function";
  const dim = (s) => (opts.off && opts.off.has(String(s.key))) || (opts.focus != null && String(opts.focus) !== String(s.key));
  const lines = series.map((s) => {
    const d = s.points.map((p, i) => `${i ? "L" : "M"}${sx(p.t).toFixed(1)},${sy(p.y).toFixed(1)}`).join(" ");
    const dots = (opts.dots === false || (opts.dots !== true && s.points.length > 80)) ? "" : s.points.map((p) => `<circle data-series="${esc(String(s.key))}" cx="${sx(p.t).toFixed(1)}" cy="${sy(p.y).toFixed(1)}" r="4"><title>${esc(s.name)} · ${esc(when(p.t))}: ${fmt(p.y)} ${esc(unit)}${p.note ? ` (${esc(p.note)})` : ""}</title></circle>`).join("");
    return `<g class="series ${esc(s.cls || "")}${dim(s) ? " is-dim" : ""}"${s.color ? ` style="--c:${esc(s.color)}"` : ""}><path d="${d}" class="line"/><g class="dots">${dots}</g></g>`;
  }).join("");
  const legend = series.length > 1
    ? `<ul class="chart-legend">${series.map((s) => `<li class="${esc(s.cls || "")}${dim(s) ? " is-off" : ""}"${s.color ? ` style="--c:${esc(s.color)}"` : ""}>${clickable ? `<button type="button" data-series="${esc(String(s.key))}" aria-pressed="${!dim(s)}">` : ""}<span class="swatch" aria-hidden="true"></span>${esc(s.name)}${clickable ? "</button>" : ""}</li>`).join("")}</ul>`
    : "";
  const note = xTicks.length === 1 ? `<p class="small muted">One import so far. Import again later to see a trend.</p>` : "";
  el.innerHTML = `${legend}
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Price history in ${esc(unit)}" class="chart${opts.thin ? " chart--thin" : ""}">
      ${grid}${vgrid}<line x1="${pad.l}" x2="${W - pad.r}" y1="${sy(lo).toFixed(1)}" y2="${sy(lo).toFixed(1)}" class="axis"/>${xs}${lines}
    </svg>${note}`;
  if (clickable) el.onclick = (e) => { const b = e.target.closest("[data-series]"); if (b && el.contains(b)) opts.onSeriesClick(b.dataset.series); };
}
