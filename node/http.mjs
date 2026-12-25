// Shared HTTP helpers for every local web app in this repository (Node built-ins only).
// - send:          JSON or text with security headers
// - readBody/Json: bounded request bodies
// - serveFile:     static files that can never leave their folder
// - guard:         refuses requests from other sites and other host names, so a web page elsewhere cannot use the API
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { STATUS_CODES } from "node:http";
import { gzipSync, brotliCompressSync, constants } from "node:zlib";
import { config } from "./guard.mjs";

export const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png",
  ".ico": "image/x-icon", ".woff2": "font/woff2", ".ttf": "font/ttf", ".txt": "text/plain; charset=utf-8",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif",
  ".webmanifest": "application/manifest+json", ".specrules": "application/speculationrules+json", ".ics": "text/calendar; charset=utf-8",
};

export const SECURITY_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Content-Security-Policy": config.csp,   // one source: shared/node/guard.mjs (settings in shared/security.json)
};

const SPEC_RULES = '"/shared/design/speculation.specrules"';
export function send(res, status, body, type = "application/json; charset=utf-8") {
  const h = { "Content-Type": type, ...SECURITY_HEADERS };
  if (status === 200 && /^text\/html/i.test(type)) h["Speculation-Rules"] = SPEC_RULES;   // same header as sendFast: every HTML page, whichever path serves it
  res.writeHead(status, h);
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

export function readBody(req, limit = 20 * 1024 * 1024) {
  return new Promise((ok, fail) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      // over the limit: answer 413 at once and throw the rest away, so the answer arrives and the connection stays usable;
      // only a sender far past the limit is cut off
      if (size > limit) { chunks.length = 0; fail(Object.assign(new Error("Request body too large"), { status: 413 })); if (size > limit * 4 + 1024 * 1024) req.destroy(); return; }
      chunks.push(c);
    });
    req.on("end", () => ok(Buffer.concat(chunks).toString("utf8")));
    req.on("error", fail);
  });
}

export async function readJson(req, limit) {
  const text = await readBody(req, limit);
  if (!text.trim()) return {};
  try { return JSON.parse(text); } catch { throw Object.assign(new Error("Body is not valid JSON"), { status: 400 }); }
}

/** File types a page may load (A7). Anything else (databases, logs, notes, scripts, configs) is never served. */
export const SERVABLE = new Set([".html", ".css", ".js", ".mjs", ".json", ".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp", ".ico",
  ".woff2", ".ttf", ".webmanifest", ".txt", ".ics", ".specrules"]);
const HIDDEN_PART = /(^|[/\\])(\.[^/\\]*|node_modules|logs|backups|scripts|tray)([/\\]|$)/i;
const HIDDEN_NAME = /(^|[/\\])(server\.mjs|routes-[\w-]+\.mjs|[\w.-]+\.test\.mjs|package(-lock)?\.json|tsconfig\.json|jsconfig\.json|apps\.json|security\.json)$/i;

/** True when a page may be given this file (relative path inside a served folder). */
export const servable = (rel) => SERVABLE.has(extname(String(rel)).toLowerCase()) && !HIDDEN_PART.test(rel) && !HIDDEN_NAME.test(rel);

export async function serveFile(res, base, rel) {
  const file = normalize(join(base, rel));
  if (file !== base && !file.startsWith(base + sep)) return send(res, 403, "Forbidden", "text/plain; charset=utf-8");
  if (!servable(file.slice(base.length))) return send(res, 404, "Not found", "text/plain; charset=utf-8");
  const s = await stat(file);
  if (!s.isFile()) return send(res, 404, "Not found", "text/plain; charset=utf-8");
  return send(res, 200, await readFile(file), TYPES[extname(file).toLowerCase()] || "application/octet-stream");
}

/**
 * Local-only guard. The Host must be this machine (blocks DNS-rebinding), and a request that changes something
 * must come from this app's own page: same Origin and the app's request header (blocks other sites in the browser).
 * Returns an error message, or "" when the request may continue.
 */
export function guard(req, { port, header = "x-local-app" }) {
  const allowedHosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`, `[::1]:${port}`]);
  if (!allowedHosts.has(String(req.headers.host || "").toLowerCase())) return "This server only answers on this PC.";
  if (req.method === "GET" || req.method === "HEAD") return "";
  const origin = req.headers.origin;
  if (origin && !allowedHosts.has(origin.replace(/^https?:\/\//i, "").toLowerCase())) return "Requests from other sites are refused.";
  if (req.headers[header] !== "1") return "Missing the app's request header.";
  return "";
}

/**
 * One send() for a server whose API other pages on this PC (or the extension) may call.
 *   const send = makeSend({ allowOrigin });     send(req, res, 200, { ok: true })
 * Keeps a Content-Security-Policy that the guard (shield) already set, and adds CORS only for allowed origins.
 */
/** This request's id (made once), also sent as X-Request-Id so a page can quote it in a bug report. */
export function requestId(req, res) {
  if (!req.requestId) req.requestId = randomUUID();
  try { if (!res.headersSent) res.setHeader("X-Request-Id", req.requestId); } catch { /* sent */ }
  return req.requestId;
}

/**
 * G14: a static file read once, with its ETag and gzip made once, and re-read only when its change time or size changes.
 * Without this every page load re-read, re-hashed and re-compressed each shared script. Memory is capped (64 MiB, then the cache restarts).
 * @returns {Promise<{ stamp: string, body: Buffer, tag: string, gz: Buffer | null }>}
 */
const FILE_CACHE = new Map(); let fileCacheBytes = 0;
export async function cachedFile(file) {
  const s = await stat(file), stamp = `${s.mtimeMs}|${s.size}`;
  const hit = FILE_CACHE.get(file);
  if (hit && hit.stamp === stamp) return hit;
  const body = await readFile(file);
  if (fileCacheBytes + body.length > 64 * 1024 * 1024) { FILE_CACHE.clear(); fileCacheBytes = 0; }
  if (hit) fileCacheBytes -= hit.body.length;
  const e = { stamp, body, tag: `"${createHash("sha1").update(body).digest("base64url")}"`, gz: null };
  FILE_CACHE.set(file, e); fileCacheBytes += body.length;
  return e;
}

/**
 * A picture, font or data file: small ones are kept in memory and carry an ETag, so a repeat load is a 304 with no bytes.
 * A Cache-Control already set on the answer wins.
 */
export async function sendStatic(req, res, file, size, send) {
  const type = TYPES[extname(file).toLowerCase()] || "application/octet-stream";
  if (size > 1024 * 1024) return send(req, res, 200, await readFile(file), type);
  const e = await cachedFile(file);
  if (!res.getHeader("Cache-Control")) res.setHeader("Cache-Control", "no-cache");
  return send(req, res, 200, e.body, type, e);
}

/**
 * An error answer as RFC 9457 problem+json (A9): title, status, detail and request_id, never a stack or a file path.
 * `error` stays as well, so pages that read it keep working.
 */
export function problem(req, res, status, body, type) {
  if (!/json/.test(String(type))) return { body, type };
  const extra = body && typeof body === "object" && !Buffer.isBuffer(body) ? body : {};
  const detail = typeof body === "string" ? body : String(extra.error ?? extra.detail ?? "");
  return {
    type: "application/problem+json; charset=utf-8",
    body: { ...extra, type: "about:blank", title: STATUS_CODES[status] || "Error", status, detail, error: detail, request_id: requestId(req, res) },
  };
}

/** Sends an RFC 9457 problem answer. */
export function sendProblem(req, res, status, detail) {
  const p = problem(req, res, status, { error: detail }, "application/json");
  sendFast(req, res, status, { "Content-Type": p.type, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }, p.body);
}

/** @param {{ allowOrigin?: (origin: string | undefined) => string | null }} [options] */
export function makeSend({ allowOrigin = () => null } = {}) {
  return function sendTo(req, res, status, body, type = "application/json; charset=utf-8", pre = null) {
    if (status >= 400) ({ body, type } = problem(req, res, status, body, type));
    // a route that chose its own caching (res.setHeader("Cache-Control", ...)) keeps it; everything else is never cached
    const headers = { "Content-Type": type, "Cache-Control": String(res.getHeader("Cache-Control") || "no-store"), "X-Content-Type-Options": "nosniff", "Referrer-Policy": "same-origin" };
    if (!res.hasHeader("Content-Security-Policy")) headers["Content-Security-Policy"] = SECURITY_HEADERS["Content-Security-Policy"];
    const origin = allowOrigin(req.headers.origin);
    if (origin) Object.assign(headers, { "Access-Control-Allow-Origin": origin, Vary: "Origin", "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, X-Local-App, X-Hub-Token, Idempotency-Key", "Access-Control-Allow-Private-Network": "true" });
    sendFast(req, res, status, headers, body, pre);
  };
}

/**
 * Writes the answer the quick way: a GET answer gets an ETag, so the browser keeps it and only asks "still the same?"
 * (304, no body) instead of downloading it again; anything over 2 KB of text is sent gzip-compressed when the browser accepts it.
 * Data stays private to this PC: "no-cache" means "check first", never "use an old copy unasked".
 */
export function sendFast(req, res, status, headers, body, pre = null) {
  let buf = typeof body === "string" || Buffer.isBuffer(body) ? Buffer.from(body) : Buffer.from(JSON.stringify(body));
  const text = /json|text|javascript|svg|xml/i.test(String(headers["Content-Type"] || ""));
  if (req.method === "GET" && status === 200 && (text || (pre?.tag && headers["Cache-Control"] !== "no-store"))) {   // a kept picture gets an ETag too: 304 instead of the bytes
    const tag = pre?.tag ?? `"${createHash("sha1").update(buf).digest("base64url")}"`;
    headers.ETag = tag;
    if (headers["Cache-Control"] === "no-store") headers["Cache-Control"] = "private, no-cache";
    if (req.headers["if-none-match"] === tag) { delete headers["Content-Type"]; res.writeHead(304, headers); res.end(); return; }
  }
  // an answer that is kept (pre) is compressed once with brotli when the browser takes it: about 15-25 % smaller than gzip, and the cost is paid once
  if (pre && text && buf.length > 2048 && /\bbr\b/.test(String(req.headers["accept-encoding"] || ""))) {
    buf = (pre.br ??= brotliCompressSync(buf, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }));
    headers["Content-Encoding"] = "br"; headers.Vary = headers.Vary ? headers.Vary + ", Accept-Encoding" : "Accept-Encoding";
  } else
  if (text && buf.length > 2048 && /\bgzip\b/.test(String(req.headers["accept-encoding"] || ""))) {
    buf = pre ? (pre.gz ??= gzipSync(buf, { level: 5 })) : gzipSync(buf, { level: 5 });   // a cached file is compressed once, not per request
    headers["Content-Encoding"] = "gzip"; headers.Vary = headers.Vary ? headers.Vary + ", Accept-Encoding" : "Accept-Encoding";
  }
  // speculation rules: hovering a same-site link prefetches the next page's HTML (rules file is external, so the CSP stays as is)
  if (status === 200 && /^text\/html/i.test(String(headers["Content-Type"] || ""))) headers["Speculation-Rules"] = SPEC_RULES;
  headers["Content-Length"] = buf.length;
  res.writeHead(status, headers);
  res.end(req.method === "HEAD" ? undefined : buf);
}

/** Origins on this PC: any port of 127.0.0.1 / localhost. */
export const localOrigin = (o) => {
  if (!o) return null;
  if (/^http:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(o)) return o;
  return (config.publicOrigins || []).includes(o) ? o : null;   // https://name when a suite is served behind a proxy (default: none)
};

/**
 * Cross-site request forgery check for anything that changes data. A browser on another site can send a POST to this PC
 * (CORS only stops it reading the answer), so a write must come from an allowed origin, or from no browser page at all
 * (scripts and the extension's service worker send no cross-site markers). Returns "" when allowed, else the reason.
 */
export function writeRefusal(req, allowOrigin = localOrigin) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return "";
  const origin = req.headers.origin;
  if (origin && origin !== "null") return allowOrigin(origin) ? "" : `writes from ${origin} are refused`;
  if (origin === "null") return "writes from sandboxed pages are refused";
  if (req.headers["sec-fetch-site"] === "cross-site") return "cross-site writes are refused";
  return "";
}

/** The shared folders a page may load (design, scripts, icons, vendored libraries); everything else in shared stays private. */
/**
 * Cache rule for a /shared file (the one place; apps and tests use it too).
 *  - a request with ?v=<fingerprint> where the fingerprint is this file's current one: kept for a year, never re-asked (immutable);
 *    a wrong or old fingerprint is not trusted: it revalidates, so a dev edit shows at once.
 *  - icons, cursor sheet and other pictures: a day, and a week more of stale-while-revalidate (the ETag settles it in the background).
 *  - design/fonts/*: a year, immutable (the file name carries the version); other fonts: a week. Everything else (HTML, CSS, JS modules): ETag revalidation (no-cache), 304 when unchanged.
 * @param {string} rel path under /shared/ @param {string | null} v the ?v value @param {{ tag: string }} entry from cachedFile
 */
export function sharedCacheControl(rel, v, entry) {
  if (rel.startsWith("vendor/")) return "public, max-age=3600";
  if (rel.startsWith("design/fonts/")) return "public, max-age=31536000, immutable";   // version is in the file name
  if (v && v === fingerprint(entry)) return "public, max-age=31536000, immutable";
  if (/\.(png|webp|gif|jpe?g|svg|ico)$/i.test(rel)) return "public, max-age=86400, stale-while-revalidate=604800";
  if (/\.(woff2?|ttf|otf)$/i.test(rel)) return "public, max-age=604800";
  return "no-cache";
}
/** The short fingerprint of a cached file (what ?v= must be): the first 10 characters of its content hash. */
export const fingerprint = (entry) => String(entry.tag).replace(/"/g, "").slice(0, 10);

export const isSharedAsset = (rel) => /^(design|js|assets|vendor)\/[\w./-]+$/.test(String(rel)) && !String(rel).includes("..");
