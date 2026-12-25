// One guard for every app server: privacy headers, robots, bot refusal and a human-pace rate limit for anyone who is not the host.
// Use at the top of a request handler:   if (shield(req, res)) return;     (true = the request was answered)
// Settings live in shared/security.json (edit and restart) or the env var MSC_SECURITY (JSON), so they can change when this moves to a NAS.
//
// The host (this PC, a loopback address) is never limited. Anyone else gets: a robots.txt that disallows everything, "noindex" headers
// (a suite made to be found passes { indexable: true }: only the public Monoframe site does),
// no known scraper or script user agents, and a token bucket per address (a human browsing makes a few requests a second in bursts,
// a scraper makes hundreds). Going over earns a 429 with Retry-After, and repeated offences a timed block.
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const DEFAULTS = {
  enabled: true,
  // the host may be a reverse proxy later: list its address here and the real client comes from X-Forwarded-For
  trustProxy: [],
  // extra Host names a loopback client may use (a reverse proxy on this PC, a NAS name); localhost and 127.x are always allowed
  allowedHosts: [],
  // https origins a suite may be served at (https://name, no path) when a reverse proxy fronts it; empty = only loopback http origins
  publicOrigins: [],
  // human pace: a page load fires 20-40 requests at once (scripts, styles, data), then little. Tune per kind of request.
  page: { burst: 80, perMinute: 240 },     // everything that is not /api
  api: { burst: 40, perMinute: 90 },       // /api/* from a non-host address
  writeApi: { burst: 10, perMinute: 20 },  // POST / PUT / DELETE
  // G-10: more than max 401/403 answers to one client within windowSeconds is logged as a warning and counted on /ready
  denials: { max: 10, windowSeconds: 300 },
  strikesToBlock: 5, blockMinutes: 30,
  blockAgents: ["curl", "wget", "python-requests", "python-urllib", "scrapy", "httpx", "aiohttp", "go-http-client", "okhttp", "java/", "libwww", "node-fetch", "axios", "headlesschrome", "phantomjs", "puppeteer", "playwright", "selenium", "httrack", "semrush", "ahrefs", "mj12bot", "dotbot", "petalbot", "bytespider", "gptbot", "ccbot", "claudebot", "anthropic-ai", "perplexitybot", "amazonbot",
    "google-extended", "applebot-extended", "meta-externalagent", "oai-searchbot", "chatgpt-user", "cohere-ai", "diffbot", "imagesiftbot", "omgili", "youbot"],
  allowEmptyAgent: false,
  // images: own files plus the game-art and market hosts the pages show; scripts, connections, fonts, frames and workers: own origin only (CORS blocks other sites anyway)
  csp: "default-src 'self'; img-src 'self' data: blob: https://maplestory.io https://cdn.meowdb.com https://meowdb.com https://cozy.markets https://meso.watch https://msclassicfashion.com https://g.nexonstatic.com; style-src 'self'; font-src 'self'; connect-src 'self' https://maplestory.io; script-src 'self'; object-src 'none'; frame-src 'self'; worker-src 'self' blob:; manifest-src 'self'; frame-ancestors 'self'; base-uri 'self'; form-action 'self'; require-trusted-types-for 'script'; trusted-types lit-html app-worker",
};

function loadConfig() {
  let c = { ...DEFAULTS };
  for (const f of [join(HERE, "..", "security.json")]) if (existsSync(f)) { try { c = { ...c, ...JSON.parse(readFileSync(f, "utf8")) }; } catch { /* keep defaults */ } }
  if (process.env.MSC_SECURITY) { try { c = { ...c, ...JSON.parse(process.env.MSC_SECURITY) }; } catch { /* ignore */ } }
  return c;
}
export const config = loadConfig();

const ROBOTS = "User-agent: *\nDisallow: /\n\n# no crawling, no indexing, no archiving\n";
const ROBOTS_OPEN = "User-agent: *\nAllow: /\n";   // a public site that wants to be found
const buckets = new Map();      // address -> { tokens, at, strikes, blockedUntil }
const LOOPBACK = /^(::1|127\.\d+\.\d+\.\d+|::ffff:127\.\d+\.\d+\.\d+)$/;

export const isHost = (addr) => LOOPBACK.test(addr || "");

/**
 * DNS-rebinding defence: a page on another site can point its own name at 127.0.0.1 and then read local data as "same origin".
 * Its requests still carry that other name in Host, so a loopback client must use a loopback name (or one listed in config.allowedHosts).
 */
export function hostAllowed(hostHeader) {
  const h = String(hostHeader || "").toLowerCase().replace(/:\d+$/, "").replace(/^\[|\]$/g, "");
  if (!h) return false;
  return h === "localhost" || h === "::1" || /^127\.\d+\.\d+\.\d+$/.test(h) || h.endsWith(".localhost") || (config.allowedHosts || []).includes(h);
}
/**
 * The real client. Without a trusted proxy it is the socket address. Behind one, X-Forwarded-For is read from the RIGHT:
 * each proxy appends the address it saw, so the entries to the right of the first untrusted one are ours and everything to the left is
 * client-supplied (never trusted). The first address from the right that is not a trusted proxy is the client.
 */
export function clientAddress(req) {
  const a = req.socket?.remoteAddress || "";
  if (!config.trustProxy.includes(a)) return a;
  const hops = String(req.headers["x-forwarded-for"] || "").split(",").map((s) => s.trim()).filter(Boolean);
  for (let i = hops.length - 1; i >= 0; i--) if (!config.trustProxy.includes(hops[i])) return hops[i];
  return hops.length ? hops[0] : a;   // every hop is a trusted proxy: the outermost one is the best we know
}
/** X-Forwarded-Proto as the nearest trusted proxy set it: the LAST value (earlier ones are client-supplied). */
export function forwardedProto(req) {
  if (!config.trustProxy.includes(req.socket?.remoteAddress || "")) return "";
  const v = String(req.headers["x-forwarded-proto"] || "").split(",").map((s) => s.trim()).filter(Boolean);
  return v.length ? v[v.length - 1].toLowerCase() : "";
}

/** Take one token from the address's bucket for this kind of request. Returns seconds to wait, or 0 when allowed. */
export function take(addr, kind, now = Date.now()) {
  const rule = config[kind] || config.page;
  let b = buckets.get(addr);
  if (!b) buckets.set(addr, b = { tokens: {}, at: {}, strikes: 0, blockedUntil: 0 });
  if (b.blockedUntil > now) return Math.ceil((b.blockedUntil - now) / 1000);
  const rate = rule.perMinute / 60000;
  const had = b.tokens[kind] ?? rule.burst, last = b.at[kind] ?? now;
  const tokens = Math.min(rule.burst, had + (now - last) * rate);
  b.at[kind] = now;
  if (tokens < 1) {
    b.tokens[kind] = tokens; b.strikes++;
    if (b.strikes >= config.strikesToBlock) { b.blockedUntil = now + config.blockMinutes * 60000; b.strikes = 0; return config.blockMinutes * 60; }
    return Math.ceil((1 - tokens) / rate / 1000) || 1;
  }
  b.tokens[kind] = tokens - 1; if (b.strikes > 0 && tokens > rule.burst / 2) b.strikes--;
  return 0;
}
setInterval(() => { const cut = Date.now() - 3600e3; for (const [k, b] of buckets) if (!(b.blockedUntil > Date.now()) && Math.max(0, ...Object.values(b.at)) < cut) buckets.delete(k); }, 600e3).unref();

// ---- G-10: repeated denials ----
const denied = new Map();   // client key -> timestamps (ms) of recent 401/403 answers
const counters = { alerts: 0, denied: 0, last: /** @type {{ at: string, client: string, count: number } | null} */ (null) };
/**
 * Record one 401/403 answer for a client. Returns the count in the window when this one crosses the limit (so the caller logs it once
 * per crossing), else 0. The key is only kept in memory and is shown to the host as the address, never to other clients.
 */
export function noteDenied(client, status, now = Date.now()) {
  if (status !== 401 && status !== 403) return 0;
  const { max, windowSeconds } = config.denials || DEFAULTS.denials;
  const cut = now - windowSeconds * 1000, list = (denied.get(client) || []).filter((t) => t > cut);
  list.push(now); denied.set(client, list); counters.denied++;
  if (denied.size > 5000) for (const [k, v] of denied) if (!v.some((t) => t > cut)) denied.delete(k);
  if (list.length === max + 1) { counters.alerts++; counters.last = { at: new Date(now).toISOString(), client, count: list.length }; return list.length; }
  return 0;
}
/** What /ready shows the host: alerts raised, denials counted, the latest alert. */
export const deniedSummary = () => ({ alerts: counters.alerts, denied: counters.denied, last: counters.last });
/** Attach to a request: when its answer is 401/403 it is counted, and a warning is logged when the client crosses the limit. @param {{ warn: Function }} log */
export function watchDenials(req, res, log) {
  res.on("finish", () => {
    const n = noteDenied(clientAddress(req), res.statusCode);
    if (n) log.warn(`repeated denials: ${n} refusals from one client within ${(config.denials || DEFAULTS.denials).windowSeconds} s`, { src: "guard", client: clientAddress(req), count: n, path: String(req.url || "").split("?")[0] });
  });
}
export function resetDenied() { denied.clear(); counters.alerts = 0; counters.denied = 0; counters.last = null; }

export const agentBlocked = (ua) => { const u = String(ua || "").toLowerCase(); return u ? config.blockAgents.some((x) => u.includes(x)) : !config.allowEmptyAgent; };

/** Every powerful browser feature off (A6). */
export const PERMISSIONS_OFF = ["accelerometer", "autoplay", "bluetooth", "camera", "encrypted-media",
  "fullscreen", "geolocation", "gyroscope", "hid", "idle-detection", "magnetometer", "microphone", "midi", "payment",
  "picture-in-picture", "publickey-credentials-get", "screen-wake-lock", "serial", "usb", "xr-spatial-tracking"].map((f) => `${f}=()`).concat("display-capture=(self)").join(", ");   // screen share: bug reports, buff timers, NX capture

/** Headers every response should carry. `indexable`: leave out the "do not index" header. */
export const privacyHeaders = ({ indexable = false } = {}) => ({
  ...(indexable ? {} : { "X-Robots-Tag": "noindex, nofollow, noarchive, nosnippet, noimageindex" }),
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
  "Referrer-Policy": "same-origin",   // the page names itself only to its own server (suite routing); other sites get nothing
  "Permissions-Policy": PERMISSIONS_OFF,
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-site",
  "Content-Security-Policy": config.csp,
});

/**
 * Call first in a request handler. Sets the privacy headers on the response (so later writeHead calls keep them), answers /robots.txt,
 * and for a non-host address refuses scraper agents and over-fast clients. Returns true when it has answered.
 */
export function shield(req, res, { indexable = false } = {}) {
  if (!config.enabled || req.__shielded) return false;   // once per request: a suite server and the app inside it both call it
  req.__shielded = true;
  for (const [k, v] of Object.entries(privacyHeaders({ indexable }))) { try { res.setHeader(k, v); } catch { /* already sent */ } }
  try {
    res.removeHeader("Server"); res.removeHeader("X-Powered-By");
    // HTTPS directly, or through a proxy we trust that says the browser used https (C11)
    const viaProxy = forwardedProto(req) === "https";
    if (req.socket?.encrypted || viaProxy) res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");   // HSTS only over HTTPS
  } catch { /* already sent */ }
  const url = req.url || "/", path = url.split("?")[0];
  if (path === "/robots.txt") { res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" }); res.end(indexable ? ROBOTS_OPEN : ROBOTS); return true; }
  const addr = clientAddress(req);
  if (isHost(addr)) {
    if (!hostAllowed(req.headers.host)) { res.writeHead(421, { "Content-Type": "text/plain; charset=utf-8" }); res.end("Unknown host name.\n"); return true; }
    return false;
  }
  if (agentBlocked(req.headers["user-agent"])) { res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" }); res.end("Automated access is not allowed.\n"); return true; }
  const kind = req.method !== "GET" && req.method !== "HEAD" ? "writeApi" : path.startsWith("/api/") ? "api" : "page";
  const wait = take(addr, kind);
  if (wait) { res.writeHead(429, { "Content-Type": "text/plain; charset=utf-8", "Retry-After": String(wait) }); res.end("Too many requests. Slow down.\n"); return true; }
  return false;
}
