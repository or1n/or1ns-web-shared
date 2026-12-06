// Shared HTTP helpers for every local web app in this repository (Node built-ins only).
// - send:          JSON or text with security headers
// - readBody/Json: bounded request bodies
// - serveFile:     static files that can never leave their folder
// - guard:         refuses requests from other sites and other host names, so a web page elsewhere cannot use the API
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";

export const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png",
  ".ico": "image/x-icon", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif",
  ".webmanifest": "application/manifest+json", ".ics": "text/calendar; charset=utf-8",
};

export const SECURITY_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Content-Security-Policy": "default-src 'self'; img-src 'self' data: http://127.0.0.1:8770 https://maplestory.io; style-src 'self' 'unsafe-inline'; script-src 'self' http://127.0.0.1:8770; connect-src 'self' http://127.0.0.1:8770 https://maplestory.io; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
};

export function send(res, status, body, type = "application/json; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type, ...SECURITY_HEADERS });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

export function readBody(req, limit = 20 * 1024 * 1024) {
  return new Promise((ok, fail) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > limit) { fail(Object.assign(new Error("Request body too large"), { status: 413 })); req.destroy(); return; }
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

export async function serveFile(res, base, rel) {
  const file = normalize(join(base, rel));
  if (file !== base && !file.startsWith(base + sep)) return send(res, 403, "Forbidden", "text/plain; charset=utf-8");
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
