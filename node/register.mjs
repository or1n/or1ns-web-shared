// A register: a list of records with declared fields, one versioned JSON file per profile, checked on the server. Equipment, licences
// and yearly costs are registers. createRegister() keeps the data; registerHandler() is a whole app server around one (page + API).
//   fields: [{ id, type: "text" | "date" | "money" | "int" | "select", required, max, min, options }]
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { parseCents } from "../js/money.mjs";
import { serveAppFile } from "./asset-links.mjs";
import { shield } from "./guard.mjs";
import { guard, makeSend } from "./http.mjs";
import { instancePort } from "./instance.mjs";
import { createProfileStore, PROFILE_RE } from "./profile-store.mjs";
import { createRouteTable } from "./route-table.mjs";
import { s as sc } from "./schema.mjs";

export const DEMO = "jane-doe";
export const MAX_RECORDS = 2000;
const fail = (message, status = 400) => Object.assign(new Error(message), { status });
export const isDay = (v) => typeof v === "string" && /^20\d\d-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
export const today = () => new Date().toLocaleDateString("sv-SE");

/** What a person typed (strings) to a stored record; throws with the field's name when a value will not do. */
export function cleanRecord(fields, raw) {
  const out = {};
  for (const f of fields) {
    const v = String(raw?.[f.id] ?? "").trim();
    if (!v) {
      if (f.required) throw fail(`${f.id} is required`);
      out[f.id] = f.type === "money" || f.type === "int" ? null : "";
    } else if (f.type === "date") {
      if (!isDay(v)) throw fail(`${f.id}: a date as yyyy-mm-dd`);
      out[f.id] = v;
    } else if (f.type === "money") {
      const cents = parseCents(v);
      if (cents === undefined) throw fail(`${f.id}: an amount such as 12,50`);
      out[f.id] = cents;
    } else if (f.type === "int") {
      const n = Number(v);
      if (!Number.isInteger(n) || n < (f.min ?? 0) || n > (f.max ?? 1e9)) throw fail(`${f.id}: a whole number from ${f.min ?? 0} to ${f.max ?? 1e9}`);
      out[f.id] = n;
    } else if (f.type === "select") {
      if (!f.options.includes(v)) throw fail(`${f.id}: not a known value`);
      out[f.id] = v;
    } else {
      if (v.length > (f.max ?? 120)) throw fail(`${f.id}: at most ${f.max ?? 120} characters`);
      out[f.id] = v;
    }
  }
  return out;
}

/** @param {{ dir: string, name: string, fields: any[], demo?: () => any[] }} o */
export function createRegister({ dir, name, fields, demo = () => [] }) {
  const store = createProfileStore({ dir, name, empty: () => ({ records: [] }), example: DEMO });
  const seeded = (p) => p === DEMO && !store.hasData(p);
  const list = (p) => (seeded(p) ? demo().map((r, i) => ({ id: `demo-${i + 1}`, ...r })) : store.read(p).records);
  /** @returns {Promise<any>} */
  const change = (p, fn) => store.mutate(p, (d) => {
    if (seeded(p)) d.records = list(p);
    return fn(d);
  });
  return {
    fields, list, hasData: store.hasData, defaultProfile: store.defaultProfile,
    profiles: async () => [...new Set([...(await store.profiles()), DEMO])],
    async save(p, raw) {
      const record = cleanRecord(fields, raw), id = String(raw?.id || "");
      const out = await change(p, (d) => {
        const at = d.records.findIndex((r) => r.id === id);
        if (id && at < 0) return { error: "Not found" };
        if (at >= 0) d.records[at] = { id, ...record };
        else if (d.records.length >= MAX_RECORDS) return { error: "Too many records" };
        else d.records.push({ id: randomUUID(), ...record });
        return { ok: true };
      });
      if (out.error) throw fail(out.error, out.error === "Not found" ? 404 : 413);
      return out;
    },
    async remove(p, id) {
      const out = await change(p, (d) => {
        const at = d.records.findIndex((r) => r.id === id);
        if (at < 0) return { error: "Not found" };
        d.records.splice(at, 1);
        return { ok: true };
      });
      if (out.error) throw fail(out.error, 404);
      return out;
    },
  };
}

const SHARED = resolve(fileURLToPath(new URL("..", import.meta.url)));

/**
 * The server of a register app: its page (`page`, served as index.html), js/<page name>.mjs and the API. Answers this PC's own page only.
 * @param {{ header: string, root: string, page: string, register: ReturnType<typeof createRegister>, view: (records: any[], day: string) => { rows: any[], summary: any } }} o
 */
export function registerHandler({ header, root, page, register, view }) {
  const table = createRouteTable(), fallbackSend = makeSend();
  const profileOf = async (name) => {
    if (typeof name !== "string" || !PROFILE_RE.test(name) || !(await register.profiles()).includes(name)) throw fail("Bad profile");
    return name;
  };
  const post = (path, summary, fields, run) => table.add({
    method: "POST", path, summary, limit: 8 * 1024, body: sc.object({ profile: sc.string({ max: 31 }), ...fields }),
    handler: async (req, res, c) => {
      try { c.send(req, res, 200, await run(await profileOf(c.body.profile), c.body)); }
      catch (e) { c.send(req, res, e.status || 500, { error: e.status ? e.message : "Something went wrong" }); }
    },
  });
  table.add({ method: "GET", path: "/api/profiles", summary: "The profile names.", handler: async (req, res, c) => {
    const profiles = await register.profiles();
    c.send(req, res, 200, { profiles, default: register.defaultProfile(), demo: DEMO });
  } });
  post("/api/list", "The records and their totals.", {}, (p) => view(register.list(p), today()));
  post("/api/save", "Add or change one record ({ record }, with an id to change).", { record: sc.any() }, (p, b) => register.save(p, b.record));
  post("/api/delete", "Delete one record ({ id }).", { id: sc.string({ max: 64 }) }, (p, b) => register.remove(p, b.id));

  return async function handler(req, res) {
    if (shield(req, res)) return;
    const send = req.suite?.send ?? fallbackSend;
    try {
      const blocked = guard(req, { port: instancePort(), header });
      if (blocked) return send(req, res, 403, { error: blocked });
      const url = new URL(req.url, "http://x");
      if (url.pathname.startsWith("/api/")) {
        if (await table.dispatch(req, res, url.pathname, { send })) return;
        return send(req, res, 404, { error: "Not found" });
      }
      const rel = url.pathname.replace(/^\/+/, "") || "index.html";
      if (rel !== "index.html" && rel !== `js/${page}.mjs` && rel !== `js/i18n-${page}-strings.mjs`) return send(req, res, 404, "Not found", "text/plain; charset=utf-8");
      return await serveAppFile(req, res, root, rel === "index.html" ? `${page}.html` : rel, SHARED);
    } catch (e) {
      if (e?.code === "ENOENT") return send(req, res, 404, "Not found", "text/plain; charset=utf-8");
      return send(req, res, e?.status || 500, { error: e?.status ? e.message : "Something went wrong" });
    }
  };
}
