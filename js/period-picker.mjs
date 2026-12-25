// Picks a period by clicking: segmented buttons for the unit (month, quarter, year, rolling, own dates, all), arrows to step, two date
// boxes only for own dates. Styles: design/ui-controls.css. Pure helpers are exported for pages and tests.
//   import { periodPicker, periodRange, defaultPeriod } from "/shared/js/period-picker.mjs";
//   periodPicker({ value, newest: "2026-03-31", locale: "en", labels, modes: ["month", "year", "all"], onChange: (v) => {} })
// value: { mode: "month"|"quarter"|"year"|"last3"|"last12"|"range"|"all", at?: "2026-03"|"2026-Q1"|"2026", from?, to? }
import { html, live, nothing } from "./view.mjs";

export const PERIOD_MODES = ["month", "quarter", "year", "last3", "last12", "range", "all"];
const iso = (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
const today = () => new Date().toISOString().slice(0, 10);

/** The value for a mode, anchored at the newest date of the data. Keeps the dates of `before` when switching to own dates. Pure. */
export function defaultPeriod(mode, newest, before) {
  const end = newest || today(), y = end.slice(0, 4), m = Number(end.slice(5, 7));
  if (mode === "month") return { mode, at: end.slice(0, 7) };
  if (mode === "quarter") return { mode, at: `${y}-Q${Math.ceil(m / 3)}` };
  if (mode === "year") return { mode, at: y };
  if (mode === "range") {
    const r = before ? periodRange(before, newest) : {};
    return { mode, from: r.from || iso(Number(y), m - 3, 1), to: r.to || end };
  }
  return { mode };
}

/** { from, to } (ISO dates, both included) for a value; {} for everything. Pure. */
export function periodRange(value, newest) {
  const end = newest || today(), y = Number(end.slice(0, 4)), m = Number(end.slice(5, 7));
  const v = value || { mode: "all" };
  if (v.mode === "month" && /^\d{4}-\d{2}$/.test(v.at)) { const a = Number(v.at.slice(0, 4)), b = Number(v.at.slice(5)); return { from: iso(a, b - 1, 1), to: iso(a, b, 0) }; }
  if (v.mode === "quarter" && /^\d{4}-Q[1-4]$/.test(v.at)) { const a = Number(v.at.slice(0, 4)), q = Number(v.at.slice(6)); return { from: iso(a, (q - 1) * 3, 1), to: iso(a, q * 3, 0) }; }
  if (v.mode === "year" && /^\d{4}$/.test(v.at)) return { from: `${v.at}-01-01`, to: `${v.at}-12-31` };
  if (v.mode === "last3" || v.mode === "last12") return { from: iso(y, m - (v.mode === "last3" ? 3 : 12), 1), to: end };
  if (v.mode === "range") return { ...(v.from ? { from: v.from } : {}), ...(v.to ? { to: v.to } : {}) };
  return {};
}

/** One step back (-1) or forward (+1) for month, quarter and year; other modes stay. Pure. */
export function stepPeriod(value, step) {
  if (value.mode === "month") { const [y, m] = value.at.split("-").map(Number); return { mode: "month", at: iso(y, m - 1 + step, 1).slice(0, 7) }; }
  if (value.mode === "quarter") { const y = Number(value.at.slice(0, 4)), q = Number(value.at.slice(6)) - 1 + step; return { mode: "quarter", at: `${y + Math.floor(q / 4)}-Q${((q % 4) + 4) % 4 + 1}` }; }
  if (value.mode === "year") return { mode: "year", at: String(Number(value.at) + step) };
  return value;
}

/** The text of the chosen period ("March 2026", "Q1 2026", "2026", "1 Jan 2026 - 31 Mar 2026"). Pure. */
export function periodLabel(value, locale = "en", newest) {
  if (value.mode === "month") return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(value.at + "-01T00:00:00Z"));
  if (value.mode === "quarter") return `Q${value.at.slice(6)} ${value.at.slice(0, 4)}`;
  if (value.mode === "year") return value.at;
  const r = periodRange(value, newest), show = (d) => (d ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(d + "T00:00:00Z")) : "...");
  return r.from || r.to ? `${show(r.from)} - ${show(r.to)}` : "";
}

/**
 * @param {{ value: any, onChange: (v: any) => void, newest?: string, locale?: string, modes?: string[],
 *   labels: { group: string, previous: string, next: string, from: string, to: string, modes: Record<string, string> } }} o
 */
export function periodPicker({ value, onChange, newest, locale = "en", modes = PERIOD_MODES, labels }) {
  const steps = ["month", "quarter", "year"].includes(value.mode);
  const set = (patch) => onChange({ ...value, ...patch });
  return html`<div class="ui-period" role="group" aria-label=${labels.group}>
    <div class="seg">${modes.map((m) => html`<button type="button" class="seg__btn" aria-pressed=${String(m === value.mode)}
      @click=${() => m !== value.mode && onChange(defaultPeriod(m, newest, value))}>${labels.modes[m]}</button>`)}</div>
    ${steps ? html`<div class="ui-period__step">
      <button type="button" class="btn btn--sm" aria-label=${labels.previous} title=${labels.previous} @click=${() => onChange(stepPeriod(value, -1))}>‹</button>
      <strong class="ui-period__now" aria-live="polite">${periodLabel(value, locale)}</strong>
      <button type="button" class="btn btn--sm" aria-label=${labels.next} title=${labels.next} ?disabled=${!!newest && (periodRange(stepPeriod(value, 1)).from ?? "") > newest} @click=${() => onChange(stepPeriod(value, 1))}>›</button>
    </div>` : nothing}
    ${value.mode === "range" ? html`<div class="ui-period__step">
      <label class="field"><span class="field__label">${labels.from}</span><input type="date" .value=${live(value.from || "")} @change=${(e) => set({ from: e.target.value })}></label>
      <label class="field"><span class="field__label">${labels.to}</span><input type="date" .value=${live(value.to || "")} @change=${(e) => set({ to: e.target.value })}></label>
    </div>` : nothing}
    ${!steps && value.mode !== "range" && value.mode !== "all" ? html`<span class="ui-period__note">${periodLabel(value, locale, newest)}</span>` : nothing}
  </div>`;
}
