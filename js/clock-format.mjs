// Writes a time the way a setting asks for it: 12 or 24 hour, seconds on or off, with date or weekday, or an own pattern. Pure, English names.
// MWatch has the same rules (Aura/Core/ClockFormat.cs); both run the same vectors.
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const two = (n) => String(n).padStart(2, "0");
const TOKENS = /yyyy|yy|MMMM|MMM|MM|M|dddd|ddd|dd|d|HH|H|hh|h|mm|m|ss|s|tt/g;

/** The parts of a Date, local or UTC. */
export const timeParts = (date, utc = false) => (utc
  ? { y: date.getUTCFullYear(), mo: date.getUTCMonth() + 1, d: date.getUTCDate(), wd: date.getUTCDay(), h: date.getUTCHours(), mi: date.getUTCMinutes(), s: date.getUTCSeconds() }
  : { y: date.getFullYear(), mo: date.getMonth() + 1, d: date.getDate(), wd: date.getDay(), h: date.getHours(), mi: date.getMinutes(), s: date.getSeconds() });

/** The pattern a format stands for. opts: { format: "time" | "date" | "weekday" | "custom", pattern, hour12, seconds } */
export function patternOf({ format = "time", pattern = "HH:mm", hour12 = false, seconds = false } = {}) {
  if (format === "custom") return pattern || "HH:mm";
  const time = (hour12 ? "h:mm" : "HH:mm") + (seconds ? ":ss" : "") + (hour12 ? " tt" : "");
  return format === "date" ? "yyyy-MM-dd " + time : format === "weekday" ? "ddd " + time : time;
}

/** p: timeParts(). */
export function formatClock(p, opts) {
  const h12 = p.h % 12 || 12;
  const value = { yyyy: String(p.y), yy: two(p.y % 100), MMMM: MONTHS[p.mo - 1], MMM: MONTHS[p.mo - 1].slice(0, 3), MM: two(p.mo), M: String(p.mo), dddd: DAYS[p.wd], ddd: DAYS[p.wd].slice(0, 3), dd: two(p.d), d: String(p.d),
    HH: two(p.h), H: String(p.h), hh: two(h12), h: String(h12), mm: two(p.mi), m: String(p.mi), ss: two(p.s), s: String(p.s), tt: p.h < 12 ? "AM" : "PM" };
  return patternOf(opts).replace(TOKENS, (t) => value[t]);
}

/** A running session as h:mm:ss. */
export function formatElapsed(ms, seconds = true) {
  const s = Math.max(0, Math.floor((ms || 0) / 1000)), base = `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}`;
  return seconds ? `${base}:${two(s % 60)}` : base;
}
