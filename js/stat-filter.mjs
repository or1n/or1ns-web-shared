// Multi-stat filter (D1): the maths behind "LUK at least 3 AND W.ATK at least 20, cheapest per W.ATK point first". No DOM, so the same code filters items in
// Sin Builder, the Market app and the extension panel. A rule is { stat, op, value }; a filter is { join: "all" | "any", rules }.
// A row is anything with numeric stats under `stats` (a number, or an object { value }) and an optional `price`.

export const OPS = [[">=", "at least"], ["<=", "at most"], ["=", "exactly"], [">", "more than"], ["<", "less than"], ["!=", "not"]];
/** Stats worth filtering gear by: [key, label]. Keys are the ones the hub stores for listings and items. */
/** @type {Array<[string, string]>} */
export const STATS = [["watk", "W.ATK"], ["matk", "M.ATK"], ["str", "STR"], ["dex", "DEX"], ["int", "INT"], ["luk", "LUK"], ["critRate", "Crit rate"], ["critDamage", "Crit damage"],
  ["wdef", "W.DEF"], ["mdef", "M.DEF"], ["acc", "Accuracy"], ["avoid", "Avoid"], ["speed", "Speed"], ["jump", "Jump"], ["hp", "HP"], ["mp", "MP"], ["slots", "Slots"], ["level", "Level"]];
const OP_KEYS = new Set(OPS.map(([k]) => k)), STAT_KEYS = new Set(STATS.map(([k]) => k));
export const EMPTY_FILTER = Object.freeze({ join: "all", rules: [] });

/** A stat of a row as a number, or null when the row does not have it. */
export function statOf(row, stat) {
  const raw = stat === "level" ? (row?.level ?? row?.stats?.level) : row?.stats?.[stat];
  const v = raw && typeof raw === "object" ? raw.value : raw;
  return Number.isFinite(Number(v)) && v !== null && v !== "" ? Number(v) : null;
}

/** Cleans anything (saved text, junk) into a valid filter: unknown stats and operators are dropped, values are numbers. */
export function normalizeFilter(raw) {
  const i = raw && typeof raw === "object" ? raw : {};
  const rules = (Array.isArray(i.rules) ? i.rules : []).filter((r) => r && STAT_KEYS.has(r.stat) && OP_KEYS.has(r.op) && Number.isFinite(Number(r.value)) && r.value !== "")
    .slice(0, 12).map((r) => ({ stat: r.stat, op: r.op, value: Number(r.value) }));
  return { join: i.join === "any" ? "any" : "all", rules };
}

const test = { ">=": (a, b) => a >= b, "<=": (a, b) => a <= b, "=": (a, b) => a === b, ">": (a, b) => a > b, "<": (a, b) => a < b, "!=": (a, b) => a !== b };

/**
 * The filter as the hub's rule text: `stats=luk>=5,dex<=3` and `match=all|any` (GET /api/hunt, /api/hunt-stats). The hub runs the rules on the stored listing stats
 * (lib/hunt-stats.mjs), so every app and the extension ask the one engine with the one format.
 * @param {any} filter @returns {{ stats: string, match: "all" | "any" }}
 */
export function toHubRules(filter) {
  const f = normalizeFilter(filter);
  return { stats: f.rules.map((r) => `${r.stat}${r.op}${r.value}`).join(","), match: f.join === "any" ? "any" : "all" };
}

/** True when the row passes the filter. A row that lacks a stat fails a rule on it (except "not", which a missing stat satisfies). An empty filter passes everything. */
export function matches(row, filter) {
  const f = normalizeFilter(filter);
  if (!f.rules.length) return true;
  const one = (r) => { const v = statOf(row, r.stat); return v === null ? r.op === "!=" : test[r.op](v, r.value); };
  return f.join === "any" ? f.rules.some(one) : f.rules.every(one);
}

/** Price divided by one stat: what each point costs. null when the price or the stat is missing or not above zero. */
export function pricePerPoint(row, stat) {
  const p = Number(row?.price), v = statOf(row, stat);
  return Number.isFinite(p) && p > 0 && v !== null && v > 0 ? p / v : null;
}

/** Filter, then order. sort: "name" | "price" | "stat:<key>" | "perPoint:<key>"; dir 1 up, -1 down. Rows without the sorted value go last. */
export function filterRows(rows, filter, { sort = "", dir = 1 } = {}) {
  const out = rows.filter((r) => matches(r, filter));
  const key = (r) => (sort === "name" ? String(r.name ?? "").toLowerCase() : sort === "price" ? (Number.isFinite(Number(r.price)) && r.price != null ? Number(r.price) : null)
    : sort.startsWith("stat:") ? statOf(r, sort.slice(5)) : sort.startsWith("perPoint:") ? pricePerPoint(r, sort.slice(9)) : null);
  if (!sort) return out;
  return out.map((r, n) => ({ r, n, k: key(r) })).sort((a, b) => Number(a.k === null) - Number(b.k === null) || (a.k === null ? 0 : (a.k < b.k ? -1 : a.k > b.k ? 1 : 0) * dir) || a.n - b.n).map((x) => x.r);
}

/** "LUK at least 3 and W.ATK at least 20" */
export function describe(filter) {
  const f = normalizeFilter(filter);
  const lab = Object.fromEntries(STATS), op = Object.fromEntries(OPS);
  return f.rules.length ? f.rules.map((r) => `${lab[r.stat]} ${op[r.op]} ${r.value}`).join(f.join === "any" ? " or " : " and ") : "no filter";
}

/** Saved filters: a list of { name, filter }. These return a new list. */
export const savedFilters = {
  normalize: (raw) => (Array.isArray(raw) ? raw : []).filter((s) => s && typeof s.name === "string" && s.name.trim()).slice(0, 50).map((s) => ({ name: s.name.trim().slice(0, 60), filter: normalizeFilter(s.filter) })),
  add: (list, name, filter) => { const n = String(name || "").trim().slice(0, 60); if (!n) return list; return [...list.filter((s) => s.name !== n), { name: n, filter: normalizeFilter(filter) }].slice(-50); },
  remove: (list, name) => list.filter((s) => s.name !== name),
};
