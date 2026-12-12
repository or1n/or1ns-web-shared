// Checks what a page sends before the server uses it. No dependencies; every suite uses this one file.
//
//   import { readJson, check, s } from "../shared/node/schema.mjs";
//   const body = await readJson(req);                                  // safe parse: size, depth, no __proto__ tricks
//   const r = check(s.object({ name: s.string({ max: 80 }), qty: s.int({ min: 0, max: 9999 }), note: s.optional(s.string({ max: 500 })) }), body);
//   if (!r.ok) return send(req, res, 400, { error: r.error });       // r.value holds only the listed fields
//
// pick(row, fields) sends back only chosen fields (never whole stored rows).
import { readBody } from "./http.mjs";

const BAD_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** JSON.parse with limits: refuses prototype keys, very deep nesting and huge arrays. */
// Limits are wide on purpose (the extension sends whole market pages); the body size limit is the real cap.
export function parseJsonSafe(text, { maxDepth = 32, maxItems = 2_000_000 } = {}) {
  let items = 0;
  const value = JSON.parse(text, (k, v) => {
    if (BAD_KEYS.has(k)) return undefined;
    if (++items > maxItems) throw new Error("too many values");
    return v;
  });
  const depth = (v, d) => {
    if (d > maxDepth) throw new Error("nested too deep");
    if (v && typeof v === "object") for (const x of Object.values(v)) depth(x, d + 1);
  };
  depth(value, 0);
  return value;
}

/** Reads a JSON body with a size limit (default 1 MB). Throws an Error with .status = 400 when it is not valid. */
export async function readJson(req, { limit = 1024 * 1024, ...opts } = {}) {
  const text = await readBody(req, limit);
  try { return parseJsonSafe(text || "{}", opts); }
  catch (e) { const err = new Error(`bad JSON: ${e instanceof Error ? e.message : e}`); /** @type {any} */ (err).status = 400; throw err; }
}

/** @typedef {(v: unknown, path: string) => { ok: true, value: any } | { ok: false, error: string }} Rule */
/** @param {any} value @returns {{ ok: true, value: any }} */
const ok = (value) => ({ ok: true, value });
/** @param {string} path @param {string} what @returns {{ ok: false, error: string }} */
const no = (path, what) => ({ ok: false, error: `${path || "body"}: ${what}` });

export const s = {
  /** @param {{min?: number, max?: number, pattern?: RegExp, oneOf?: string[], trim?: boolean}} [o] @returns {Rule} */
  string: ({ min = 0, max = 1000, pattern, oneOf, trim = true } = {}) => (v, p) => {
    if (typeof v !== "string") return no(p, "must be text");
    const t = trim ? v.trim() : v;
    if (t.length < min) return no(p, `at least ${min} characters`);
    if (t.length > max) return no(p, `at most ${max} characters`);
    if (pattern && !pattern.test(t)) return no(p, "has the wrong form");
    if (oneOf && !oneOf.includes(t)) return no(p, `must be one of ${oneOf.join(", ")}`);
    return ok(t);
  },
  /** @param {{min?: number, max?: number}} [o] @returns {Rule} */
  number: ({ min = -Number.MAX_SAFE_INTEGER, max = Number.MAX_SAFE_INTEGER } = {}) => (v, p) => {
    const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
    if (typeof n !== "number" || !Number.isFinite(n)) return no(p, "must be a number");
    if (n < min || n > max) return no(p, `must be between ${min} and ${max}`);
    return ok(n);
  },
  /** @param {{min?: number, max?: number}} [o] @returns {Rule} */
  int: (o = {}) => (v, p) => { const r = s.number(o)(v, p); return r.ok && !Number.isInteger(r.value) ? no(p, "must be a whole number") : r; },
  /** @returns {Rule} */
  bool: () => (v, p) => (typeof v === "boolean" ? ok(v) : v === "true" || v === "1" ? ok(true) : v === "false" || v === "0" ? ok(false) : no(p, "must be true or false")),
  /** @param {Rule} rule @param {{min?: number, max?: number}} [o] @returns {Rule} */
  array: (rule, { min = 0, max = 1000 } = {}) => (v, p) => {
    if (!Array.isArray(v)) return no(p, "must be a list");
    if (v.length < min || v.length > max) return no(p, `list of ${min} to ${max}`);
    const out = [];
    for (let i = 0; i < v.length; i++) { const r = rule(v[i], `${p}[${i}]`); if (!r.ok) return r; out.push(r.value); }
    return ok(out);
  },
  /** Only the listed fields are kept; others are dropped. @param {Record<string, Rule>} shape @returns {Rule} */
  object: (shape) => (v, p) => {
    if (!v || typeof v !== "object" || Array.isArray(v)) return no(p, "must be an object");
    const out = {};
    for (const [k, rule] of Object.entries(shape)) {
      const r = rule(/** @type {any} */ (v)[k], p ? `${p}.${k}` : k);
      if (!r.ok) return r;
      if (r.value !== undefined) out[k] = r.value;
    }
    return ok(out);
  },
  /** A free-form map with checked values (settings, flags). @param {Rule} rule @param {{maxKeys?: number, key?: RegExp}} [o] @returns {Rule} */
  record: (rule, { maxKeys = 500, key = /^[\w.:-]{1,120}$/ } = {}) => (v, p) => {
    if (!v || typeof v !== "object" || Array.isArray(v)) return no(p, "must be an object");
    const ks = Object.keys(v);
    if (ks.length > maxKeys) return no(p, `at most ${maxKeys} keys`);
    const out = {};
    for (const k of ks) {
      if (!key.test(k)) return no(p, `bad key "${k.slice(0, 40)}"`);
      const r = rule(/** @type {any} */ (v)[k], `${p}.${k}`); if (!r.ok) return r; out[k] = r.value;
    }
    return ok(out);
  },
  /** @param {Rule} rule @returns {Rule} */
  optional: (rule) => (v, p) => (v === undefined || v === null ? ok(undefined) : rule(v, p)),
  /** Any JSON value (already limited by parseJsonSafe). @returns {Rule} */
  any: () => (v) => ok(v),
};

/** @param {Rule} rule @param {unknown} value */
export const check = (rule, value) => rule(value, "");

/** Only the chosen fields of a row (or of each row in a list). */
export function pick(row, fields) {
  if (Array.isArray(row)) return row.map((r) => pick(r, fields));
  if (!row || typeof row !== "object") return row;
  const out = {};
  for (const f of fields) if (f in row) out[f] = row[f];
  return out;
}
