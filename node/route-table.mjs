// G12: a route table. Each route is DATA (method, path, what it does, its size limit, the shape of its JSON body) plus a handler, instead of
// one more `if (path === ...)` in a long chain. The table checks the body for you (size, JSON, shape), and the same list generates
// the API documentation (docs/openapi.json, docs/api-route-table-web-apps.md) by scripts/gen-api.mjs, so the docs cannot drift from the code.
// Migrated so far: the shared kernel routes and the small hub read routes; older routes stay as `if` checks until they are moved here.
import { readBody } from "./http.mjs";

/** @typedef {{ method: string, path: string, summary: string, limit?: number, body?: (v: unknown, p: string) => any, handler: (req: any, res: any, ctx: any) => any }} Route */

/** "/api/x/:id" or "/api/x/:id(\d+|by)" (a part with its own pattern). */
const compile = (path) => {
  const names = [], esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  let re = "", last = 0;
  for (const m of path.matchAll(/:(\w+)(\([^)]*\))?/g)) { re += esc(path.slice(last, m.index)) + (m[2] || "([^/]+)"); names.push(m[1]); last = m.index + m[0].length; }
  return { re: new RegExp("^" + re + esc(path.slice(last)) + "$"), names };
};

// A server may read the body once before routing (the hub shape-checks what the extension posts and keeps it in req.bodyPromise); the table then
// uses that copy, because a request stream cannot be read twice. Without it, the route reads the stream with its own size limit.
export function createRouteTable() {
  /** @type {Array<Route & { re: RegExp, names: string[], limit: number }>} */
  const routes = [];
  return {
    /** @param {Route} r */
    add(r) { routes.push({ limit: 64 * 1024, ...r, ...compile(r.path) }); return this; },
    list: () => routes.map(({ method, path, summary, limit, body }) => ({ method, path, summary, limit, hasBody: !!body })),
    /**
     * Run the route that matches, or return false. ctx must hold `send(req, res, status, body)`; it is passed on to the handler
     * together with `params` (from :name parts) and `body` (parsed JSON for writes). A body that is too big is 413, bad JSON or a wrong shape is 400.
     */
    async dispatch(req, res, path, ctx) {
      for (const r of routes) {
        if (r.method !== req.method) continue;
        const m = r.re.exec(path);
        if (!m) continue;
        const params = Object.fromEntries(r.names.map((n, i) => [n, decodeURIComponent(m[i + 1])]));
        let body;
        if (!["GET", "HEAD", "OPTIONS"].includes(r.method)) {
          let raw;
          try { raw = await (req.bodyPromise ?? readBody(req, r.limit)); } catch (e) { ctx.send(req, res, /** @type {any} */ (e)?.status === 413 ? 413 : 400, { error: "body too large" }); return true; }
          try { body = raw.trim() ? JSON.parse(raw) : {}; } catch { ctx.send(req, res, 400, { error: "bad JSON" }); return true; }
          // C11: a body that is null or a bare number/string/boolean is never a valid request here (handlers read fields from it); arrays stay allowed (/api/log)
          if (body === null || typeof body !== "object") { ctx.send(req, res, 400, { error: "body must be a JSON object" }); return true; }
          if (r.body) { const v = r.body(body, ""); if (v.ok !== true) { ctx.send(req, res, 400, { error: /** @type {any} */ (v).error }); return true; } }
        }
        await r.handler(req, res, { ...ctx, params, body });
        return true;
      }
      return false;
    },
  };
}

/** An OpenAPI 3.1 document for the routes of one or more tables. @param {{ title: string, version: string }} info @param {Array<ReturnType<typeof createRouteTable>>} tables */
export function openApi(info, tables) {
  const paths = {};
  for (const t of tables) for (const r of t.list()) {
    const key = r.path.replace(/:(\w+)/g, "{$1}");
    const params = [...r.path.matchAll(/:(\w+)/g)].map((m) => ({ name: m[1], in: "path", required: true, schema: { type: "string" } }));
    (paths[key] ??= {})[r.method.toLowerCase()] = {
      summary: r.summary, ...(params.length ? { parameters: params } : {}),
      ...(r.hasBody ? { requestBody: { required: true, content: { "application/json": { schema: { type: "object" } } } } } : {}),
      ...(r.method !== "GET" ? { "x-max-body-bytes": r.limit } : {}),
      responses: { 200: { description: "OK" }, 400: { description: "Bad request (problem+json)" }, 413: { description: "Body too large" } },
    };
  }
  return { openapi: "3.1.0", info, paths };
}
