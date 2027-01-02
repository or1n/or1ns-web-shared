// The one web server every suite uses (MSClassic hub, the personal suite, Monoframe). Change a rule here and every suite has it.
//
//   const suite = createSuite({ name: "personal", port: 8780, logDir, apps: [{ prefix: "planner", handler }], fallback, home: "/planner/" });
//   await suite.listen();
//
// Every request, in this order:
//   1. guard (shield): privacy headers, script policy, robots, scraper refusal, rate limit for anyone but this PC
//   2. write check: a change (POST, PUT, DELETE) from another website is refused
//   3. /__health, /api/log (pages send their errors and notes here; GET reads the log back), /shared/<design|js|assets|vendor>/...
//   4. an app by its path prefix (/planner/...); with { refererApi: true } also an /api call by the app page it came from (Referer).
//      Prefer relative calls ("api/x" from /planner/ is /planner/api/x): they need no guessing.
//   5. fallback (the hub's own routes), else 404
//   Every request is logged (method, path, status, time) and an error becomes a logged 500, never a crash.
import { profileState, setProfile } from "./active-profile.mjs";
import { dataRoot } from "./instance.mjs";
import { createServer } from "node:http";
import { monitorEventLoopDelay } from "node:perf_hooks";
import { readFile } from "node:fs/promises";
import { join, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { shield, watchDenials, deniedSummary, isHost, config as guardConfig } from "./guard.mjs";
import { authFromConfig } from "./auth/index.mjs";
import { s } from "./schema.mjs";
import { createRouteTable } from "./route-table.mjs";
import { makeSend, localOrigin, readBody, writeRefusal, isSharedAsset, TYPES, requestId, cachedFile, sharedCacheControl, fingerprint } from "./http.mjs";
import { sharedPortFile } from "./suites.mjs";
import { createLog, errorData } from "./log.mjs";
import { startLoopReport } from "./loop-report.mjs";
import { tokenRefusal } from "./write-token.mjs";
import { createBuildToken } from "./build-token.mjs";

const SHARED = join(dirname(fileURLToPath(import.meta.url)), "..");

/** Shape of a /api/log body: one entry, a list of entries (at most 200) or { entries: [...] }. @type {(v: unknown, p: string) => any} */
const logBody = (v, p) => {
  const plain = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
  if (Array.isArray(v)) return v.length <= 200 && v.every(plain) ? { ok: true, value: v } : { ok: false, error: (p || "body") + ": a list of at most 200 entries" };
  if (!plain(v)) return { ok: false, error: (p || "body") + ": must be an entry or a list" };
  const e = /** @type {any} */ (v).entries;
  return e === undefined || (Array.isArray(e) && e.length <= 200 && e.every(plain)) ? { ok: true, value: v } : { ok: false, error: (p || "body") + ".entries: a list of at most 200 entries" };
};

/** Reads what a page sends to /api/log: one entry or a list. Only plain text fields are kept, each cut short. */
export function cleanBrowserEntries(body) {
  const list = Array.isArray(body) ? body : Array.isArray(body?.entries) ? body.entries : [body];
  return list.slice(0, 50).filter((e) => e && typeof e === "object").map((e) => ({
    level: ["debug", "info", "warn", "error"].includes(e.level) ? e.level : "info",
    msg: String(e.msg ?? e.message ?? "").slice(0, 2000),
    app: String(e.app ?? "").slice(0, 40), page: String(e.page ?? "").slice(0, 300), version: String(e.version ?? "").slice(0, 30),
    stack: e.stack ? String(e.stack).slice(0, 3000) : undefined, kind: String(e.kind ?? "").slice(0, 30) || undefined,
  })).filter((e) => e.msg);
}

// Headers a reverse proxy adds. A request that carries one was passed on for someone else, even when the proxy runs on this PC.
const FORWARDED = ["forwarded", "x-forwarded-for", "x-forwarded-host", "x-forwarded-proto", "x-real-ip", "x-client-ip", "true-client-ip", "cf-connecting-ip", "via"];
/**
 * Is the client on this PC? A loopback socket, a loopback Host name and no forwarded header. A proxy on this PC that rewrites Host
 * to 127.0.0.1 and adds no forwarded header cannot be told apart: a public proxy must send X-Forwarded-For.
 * @param {any} req
 */
export function isLocalClient(req) {
  if (!isHost(req.socket?.remoteAddress) || FORWARDED.some((h) => req.headers[h] !== undefined)) return false;
  const name = String(req.headers.host || "").toLowerCase().replace(/:\d+$/, "");
  return name === "localhost" || name === "[::1]" || /^127\.\d+\.\d+\.\d+$/.test(name) || name.endsWith(".localhost");
}

// The log and the metrics are never for another web page, whatever the CORS allow-list says: a cross-origin read carries an Origin.
const ownSend = makeSend();   // no Access-Control-Allow-Origin
const foreignOrigin = (req) => { const o = req.headers.origin; return o !== undefined && o !== `http://${req.headers.host}` && o !== `https://${req.headers.host}`; };
/** Answers and returns true when this read is refused. */
const privateRead = (req, res) => {
  if (!isLocalClient(req)) ownSend(req, res, 404, "Not found", "text/plain; charset=utf-8");
  else if (foreignOrigin(req)) ownSend(req, res, 403, { error: "not readable from another site" });
  else return false;
  return true;
};

/** The routes every suite server answers itself (G12). Exported so scripts/gen-api.mjs can list them. @param {{ name: string, log: any, metrics: any, browserLog?: boolean, build?: string[] | null }} o */
// B10: how late the event loop runs its timers (a blocked loop makes every request wait); sampled every 20 ms, read by /metrics
const loopDelay = monitorEventLoopDelay({ resolution: 20 }); loopDelay.enable();

export function kernelRoutes({ name, log, metrics, browserLog = true, build = null }) {
  const absent = (req, res, c) => c.send(req, res, 404, "Not found", "text/plain; charset=utf-8");   // what only this PC may see
  const table = createRouteTable();
  if (build) {
    const token = createBuildToken(build);
    table.add({ method: "GET", path: "/__build", summary: "Build token: pages refresh themselves when code changes (this PC only).", handler: async (req, res, c) => (isLocalClient(req) ? c.send(req, res, 200, { token: await token() }) : absent(req, res, c)) });
  }
  return table
    .add({ method: "GET", path: "/__health", summary: "Is this suite up (ok; pid and uptime only for this PC).", handler: (req, res, c) => c.send(req, res, 200, { ok: true, suite: name, ...(isLocalClient(req) ? { pid: process.pid, uptime: Math.round(process.uptime()) } : {}) }) })
    .add({ method: "GET", path: "/metrics", summary: "Prometheus text: request counts by class, duration, uptime, memory (this PC only).", handler: (req, res, c) => {
      if (privateRead(req, res)) return;
      const lines = ["# TYPE msc_http_requests_total counter", ...Object.entries(metrics.classes).map(([k, n]) => `msc_http_requests_total{suite="${name}",code="${k}"} ${n}`),
        "# TYPE msc_http_request_duration_seconds summary", `msc_http_request_duration_seconds_sum{suite="${name}"} ${metrics.seconds.toFixed(4)}`, `msc_http_request_duration_seconds_count{suite="${name}"} ${metrics.count}`,
        "# TYPE msc_denial_alerts_total counter", `msc_denial_alerts_total{suite="${name}"} ${deniedSummary().alerts}`,
        "# TYPE msc_process_uptime_seconds gauge", `msc_process_uptime_seconds{suite="${name}"} ${Math.round(process.uptime())}`,
        "# TYPE msc_http_response_bytes_total counter", `msc_http_response_bytes_total{suite="${name}"} ${metrics.bytes}`, `msc_http_response_bytes_max{suite="${name}"} ${metrics.biggest}`,
        "# TYPE msc_event_loop_delay_seconds gauge", `msc_event_loop_delay_seconds{suite="${name}",quantile="0.99"} ${(loopDelay.percentile(99) / 1e9).toFixed(4)}`, `msc_event_loop_delay_seconds{suite="${name}",quantile="max"} ${(loopDelay.max / 1e9).toFixed(4)}`,
        "# TYPE msc_process_resident_memory_bytes gauge", `msc_process_resident_memory_bytes{suite="${name}"} ${process.memoryUsage().rss}`];
      return ownSend(req, res, 200, lines.join("\n") + "\n", "text/plain; version=0.0.4; charset=utf-8");
    } })
    .add({ method: "POST", path: "/api/log", body: logBody, summary: "Page errors and notes from the browser go to the server log (cut to plain fields).", limit: 256 * 1024, handler: (req, res, c) => {
      if (!browserLog) return absent(req, res, c);
      for (const { level, msg, ...rest } of cleanBrowserEntries(c.body)) log[level](msg, { ...rest, src: "browser" });
      return c.send(req, res, 204, "");
    } })
    .add({ method: "GET", path: "/api/active-profile", summary: "The profile every app of this suite opens with (your own or the example).", handler: (req, res, c) => c.send(req, res, 200, profileState(dataRoot())) })
    .add({ method: "POST", path: "/api/active-profile", summary: "Choose that profile { name }: your own or jane-doe.", limit: 1024, body: s.object({ name: s.string({ min: 1, max: 40 }) }), handler: (req, res, c) =>
      (setProfile(dataRoot(), c.body.name) ? c.send(req, res, 200, profileState(dataRoot())) : c.send(req, res, 400, { error: "No such profile" })) })
    .add({ method: "GET", path: "/api/log", summary: "The newest log lines (n, level, src, q); this PC only.", handler: (req, res, c) => {
      if (privateRead(req, res)) return;
      const q = c.url.searchParams;
      return ownSend(req, res, 200, { file: log.file(), lines: log.tail({ n: Number(q.get("n")) || 200, level: q.get("level") || "debug", src: q.get("src"), q: q.get("q") }) });
    } });
}

/** One mounted app, loaded on its own: an app that does not load answers 503 and the others keep running (H3).
 * @param {string} prefix @param {() => Promise<any>} load for example () => import("../planner/server.mjs") */
export async function loadApp(prefix, load) {
  try {
    const { handler } = await load();
    if (typeof handler !== "function") throw new Error("no handler export");
    return { prefix, handler };
  } catch (error) {
    return { prefix, error, handler: (req, res) => req.suite.send(req, res, 503, { error: `${prefix} failed to start` }) };
  }
}

// indexable: search engines may list this suite (default no). sharedFiles(rel): the only /shared/ files this suite gives out
// (default: every page asset and apps.json). build: folders whose newest file time, with the server start, answers GET /__build so
// open pages refresh themselves (shared/js/live-reload.mjs).
export function createSuite({ name, port, host = "127.0.0.1", logDir, apps = [], fallback = null, home = null, allowOrigin = localOrigin, onListen = null, browserLog = true, indexable = false, sharedFiles = null, build = null, auth = authFromConfig(guardConfig, { suite: name }) }) {
  const log = createLog({ dir: logDir, name, catchProcess: true });
  startLoopReport({ histogram: loopDelay, log, dir: logDir, name });   // B10: p99 event-loop delay in the log and a baseline file
  const send = makeSend({ allowOrigin });
  const metrics = { classes: { "2xx": 0, "3xx": 0, "4xx": 0, "5xx": 0 }, seconds: 0, count: 0, bytes: 0, biggest: 0 };   // H7: counters for /metrics (Prometheus text format)
  const kernel = kernelRoutes({ name, log, metrics, browserLog, build });
  const byPrefix = new Map(apps.map((a) => [a.prefix, a]));
  for (const a of apps) if (a.error) log.error(`${a.prefix} failed to start`, { app: a.prefix, err: a.error });

  function appOf(req, path) {
    const first = path.split("/")[1];
    if (byPrefix.has(first)) return { app: byPrefix.get(first), strip: true };
    if (path.startsWith("/api/") || path === "/__build") {
      try { const r = new URL(req.headers.referer || "").pathname.split("/")[1]; if (byPrefix.get(r)?.refererApi) return { app: byPrefix.get(r), strip: false }; } catch { /* no referer */ }
    }
    return null;
  }

  async function handle(req, res) {
    const t0 = performance.now(), w0 = req.socket?.bytesWritten || 0;
    requestId(req, res);   // every answer carries X-Request-Id, and its log line the same id
    res.on("finish", () => { const ms = Math.round(performance.now() - t0); const sent = Math.max(0, (req.socket?.bytesWritten || 0) - w0); metrics.bytes += sent; if (sent > metrics.biggest) metrics.biggest = sent; if (sent > 8 * 1024 * 1024) log.warn(`big response: ${req.method} ${String(req.url).split("?")[0]} ${(sent / 1048576).toFixed(1)} MiB (page it: B3)`, { src: "http", route: String(req.url).split("?")[0], bytes: sent }); metrics.count++; metrics.seconds += (performance.now() - t0) / 1000; metrics.classes[`${Math.floor(res.statusCode / 100)}xx`] = (metrics.classes[`${Math.floor(res.statusCode / 100)}xx`] || 0) + 1; if (res.statusCode >= 400 || ms > 3000 || process.env.LOG_REQUESTS === "1") log[res.statusCode >= 500 ? "error" : res.statusCode >= 400 || ms > 3000 ? "warn" : "info"](`${req.method} ${req.url} ${res.statusCode} ${ms} ms`, { src: "http", request_id: req.requestId, method: req.method, route: String(req.url || "").split("?")[0], status: res.statusCode, duration_ms: ms }); });
    watchDenials(req, res, log);   // G-10
    if (shield(req, res, { indexable })) return;
    const refused = writeRefusal(req, allowOrigin);
    if (refused) { log.warn("write refused", { src: "http", path: req.url, why: refused }); return send(req, res, 403, { error: refused }); }
    // "//x" is a path here, not another host name (new URL("//", base) throws)
    let url; try { url = new URL(req.url.startsWith("/") ? `http://${host}:${port}${req.url}` : req.url, `http://${host}:${port}`); } catch { return send(req, res, 400, { error: "bad address" }); }
    let path; try { path = decodeURIComponent(url.pathname); } catch { return send(req, res, 400, { error: "bad address" }); }
    if (path.includes("\0")) return send(req, res, 400, { error: "bad address" });
    const needToken = tokenRefusal(req, path);
    if (auth && await auth.handle(req, res, path)) return;   // C1: login mode only (shared/security.json auth.mode), otherwise null
    if (needToken) { log.warn("write refused", { src: "http", path, why: needToken }); return send(req, res, 403, { error: needToken }); }

    if (await kernel.dispatch(req, res, path, { send: (...x) => send(...x), url })) return;   // G12: /__health, /metrics, /api/log
    if (path.startsWith("/shared/")) {
      const rel = path.slice("/shared/".length);
      if (rel === "__v") {   // GET /shared/__v?p=js/a.mjs,design/b.css  ->  { "js/a.mjs": "<fingerprint>" }: what to put after ?v= (max 100 files)
        const out = {};
        for (const p of String(url.searchParams.get("p") || "").split(",").slice(0, 100)) if (isSharedAsset(p) && (sharedFiles?.(p) ?? true)) { try { out[p] = fingerprint(await cachedFile(join(SHARED, p))); } catch { /* missing file: left out */ } }
        res.setHeader("Cache-Control", "no-cache");
        return send(req, res, 200, out);
      }
      if (sharedFiles ? !sharedFiles(rel) : !isSharedAsset(rel) && rel !== "apps.json") return send(req, res, 403, "Forbidden", "text/plain; charset=utf-8");
      const ported = sharedPortFile(rel);   // the owner's own ports, never cached
      if (ported) { res.setHeader("Cache-Control", "no-store"); return send(req, res, 200, Buffer.from(ported), TYPES[extname(rel).toLowerCase()]); }
      try { const e = await cachedFile(join(SHARED, rel)); res.setHeader("Cache-Control", sharedCacheControl(rel, url.searchParams.get("v"), e)); return send(req, res, 200, e.body, TYPES[extname(rel).toLowerCase()] || "application/octet-stream", e); }
      catch { return send(req, res, 404, "Not found", "text/plain; charset=utf-8"); }
    }
    if ((path === "/" || path === "/index.html") && home) { res.writeHead(302, { Location: home }); return res.end(); }
    const hit = appOf(req, path);
    if (hit) {
      if (hit.strip) {
        const rest = url.pathname.slice(hit.app.prefix.length + 1);
        if (!rest) { res.writeHead(301, { Location: `/${hit.app.prefix}/${url.search}` }); return res.end(); }
        req.url = rest + url.search;
      }
      req.suite = { name, log, send, prefix: hit.app.prefix };
      return hit.app.handler(req, res);
    }
    if (fallback) { req.suite = { name, log, send }; return fallback(req, res); }
    return send(req, res, 404, "Not found", "text/plain; charset=utf-8");
  }

  const server = createServer(async (req, res) => {
    try { await handle(req, res); }
    catch (e) {
      // what the page sent was wrong (bad JSON, too big, failed a schema): say so, no stack, not a server error
      const status = /** @type {any} */ (e)?.status;
      if ((e instanceof SyntaxError || status === 400 || status === 413) && !res.headersSent) {
        log.warn(`${req.method} ${req.url} refused: ${e.message}`, { src: "http" });
        return send(req, res, status === 413 ? 413 : 400, { error: status === 413 ? "too large" : "bad request: the data sent was not valid" });
      }
      log.error(`${req.method} ${req.url} failed`, { src: "http", err: errorData(e) });
      if (!res.headersSent) send(req, res, 500, { error: "Something went wrong on the server; it is in the log." });
      else try { res.end(); } catch { /* closed */ }
    }
  });
  return {
    server, log, send,
    listen: () => new Promise((ok, fail) => {
      server.once("error", (e) => { log.error(`port ${port} not available`, { err: e }); fail(e); });
      server.listen(port, host, () => { log.info(`${name} listening on http://${host}:${port}/`, { apps: apps.map((a) => a.prefix) }); onListen?.(); ok(server); });
    }),
  };
}
