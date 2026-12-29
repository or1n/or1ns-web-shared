// Small text helpers every module shares, with no imports and no page access (servers may use them too).
//   esc(value)        text safe inside HTML markup
//   ageText(iso)      "just now" / "5 min ago" / "3 h ago" / "4 days ago"; null for no date
//   shortAge(iso)     "5 min" / "3 h" / "4 d" for narrow table cells; "never" for no date

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ENTITIES[c]);

export function ageText(iso, now = Date.now()) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  const m = Math.max(0, Math.round((now - t) / 60000));
  if (m < 2) return "just now";
  if (m < 90) return `${m} min ago`;
  if (m < 2880) return `${Math.round(m / 60)} h ago`;
  return `${Math.round(m / 1440)} days ago`;
}

export function shortAge(iso, now = Date.now()) {
  const h = (now - Date.parse(iso)) / 36e5;
  if (!Number.isFinite(h)) return "never";
  return h < 1 ? `${Math.round(h * 60)} min` : h < 48 ? `${Math.round(h)} h` : `${Math.round(h / 24)} d`;
}

/** Text as searching compares it: no case, no accents. */
export const foldText = (s) => String(s ?? "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
/** The words of a search box, at most six. */
export const searchWords = (q) => foldText(q).split(/\s+/).filter(Boolean).slice(0, 6);
/**
 * The entries that hold every word, newest first: how many, and the first `limit`. `hay` is searched and not returned.
 * @param {Array<{ hay: unknown[], date?: string, [k: string]: unknown }>} list
 */
export function searchList(list, words, limit) {
  const found = words.length ? list.filter((e) => { const all = foldText(e.hay.join(" ")); return words.every((w) => all.includes(w)); }) : [];
  found.sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")));
  return { total: found.length, items: found.slice(0, limit).map(({ hay, ...e }) => e) };
}
