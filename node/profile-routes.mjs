// C12: the profile + state API that the personal apps (invoices, resume, splitter) share, on a route table.
//   GET /api/profiles, POST /api/profiles { name }, GET /api/state?profile=, POST /api/state?profile=
// The personal servers' send(res, status, body) differs from ctx.send(req, res, status, body): the adapter below bridges them, so the
// answers and status codes stay what each app had before. The apps give their own storage functions.
import { createRouteTable } from "./route-table.mjs";
import { s } from "./schema.mjs";

/**
 * @param {{ send: (res: any, status: number, body: any, type?: string) => void,
 *   listProfiles: () => Promise<string[]>, defaultProfile: () => string, profileOf: (url: URL) => string,
 *   readData: (profile: string) => Promise<any>, writeData: (body: any, profile: string) => Promise<any>, emptyProfile: () => any,
 *   stateShape: any, nothingToSave?: (body: any) => boolean, stateLimit?: number, notFound?: string, stateErrorStatus?: number }} o
 */
export function profileRoutes(o) {
  const nameRule = s.object({ name: s.optional(s.any()) });
  const table = createRouteTable()
    .add({ method: "GET", path: "/api/profiles", summary: "The profile names and the default one.", handler: async (req, res) => o.send(res, 200, { profiles: await o.listProfiles(), default: o.defaultProfile() }) })
    .add({ method: "POST", path: "/api/profiles", body: nameRule, summary: "Create an empty profile { name }.", handler: async (req, res, c) => {
      const name = String(c.body?.name ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 31);
      if (!/^[a-z0-9][a-z0-9-]{0,30}$/.test(name)) return o.send(res, 400, { error: "Give the profile a name with letters or digits" });
      if ((await o.listProfiles()).includes(name)) return o.send(res, 409, { error: "That profile exists" });
      await o.writeData(o.emptyProfile(), name);
      return o.send(res, 200, { ok: true, name });
    } })
    .add({ method: "GET", path: "/api/state", summary: "A profile's data (?profile=, default: your own when it exists, else the example).", handler: async (req, res, c) => o.send(res, 200, await o.readData(o.profileOf(c.url))) })
    .add({ method: "POST", path: "/api/state", limit: o.stateLimit ?? 8 * 1024 * 1024, body: o.stateShape, summary: "Save a profile's data (refused with 409 when it changed in another tab).", handler: async (req, res, c) => {
      if (o.nothingToSave?.(c.body)) return o.send(res, 400, { error: "Nothing to save" });
      if (o.stateErrorStatus) { try { return o.send(res, 200, await o.writeData(c.body, o.profileOf(c.url))); } catch (e) { return o.send(res, /** @type {any} */ (e).status || o.stateErrorStatus, { error: /** @type {any} */ (e).message }); } }
      return o.send(res, 200, await o.writeData(c.body, o.profileOf(c.url)));
    } });
  /** Answers the request when a route matches (true), else 404 with the app's own text (also true). */
  const api = async (/** @type {any} */ req, /** @type {any} */ res, /** @type {URL} */ url) => {
    if (await table.dispatch(req, res, url.pathname, { send: (/** @type {any} */ _q, /** @type {any} */ r, /** @type {number} */ st, /** @type {any} */ b) => o.send(r, st, b), url })) return true;
    o.send(res, 404, { error: o.notFound ?? "Not found" });
    return true;
  };
  return { table, api };
}
