// The auth core for every suite (C1). Off by default: modes are
//   "none-loopback"  nothing changes: this PC is trusted (today's behaviour)
//   "login"          every page and API call needs a session from an OIDC login; writes also need the CSRF token
// Turned on with shared/security.json  { "auth": { "mode": "login", "oidc": { issuer, clientId, clientSecret?, redirectUri }, "allow": ["name@example.org"] } }
// or the env var MSC_SECURITY. "allow" is the list of people the admin created: anyone else is told how to ask, and never becomes an admin.
import { createSessionStore } from "./sessions.mjs";
import { csrfRefusal } from "./csrf.mjs";
import { createLimiter } from "./limiter.mjs";
import { createOidc } from "./oidc.mjs";

export { createSessionStore, csrfRefusal, createLimiter, createOidc };

const PUBLIC = ["/auth/", "/__health", "/robots.txt", "/shared/"];
const cookieOf = (req, name) => { for (const part of String(req.headers.cookie || "").split(";")) { const i = part.indexOf("="); if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim(); } return ""; };

/**
 * @param {{ sessions?: ReturnType<typeof createSessionStore>, oidc: ReturnType<typeof createOidc>, isAllowed: (claims: any) => any, secureCookie?: boolean,
 *   accountLimit?: ReturnType<typeof createLimiter>, addressLimit?: ReturnType<typeof createLimiter>, adminMail?: string }} o
 */
export function createAuth({ sessions = createSessionStore(), oidc, isAllowed, secureCookie = true, accountLimit = createLimiter(), addressLimit = createLimiter({ max: 20 }), adminMail = "" }) {
  const name = secureCookie ? "__Host-msc" : "msc_session";
  const cookie = (v, maxAgeS) => `${name}=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeS}${secureCookie ? "; Secure" : ""}`;
  const json = (res, status, body, extra = {}) => { res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra }); res.end(JSON.stringify(body)); return true; };
  const redirect = (res, to, extra = {}) => { res.writeHead(302, { Location: to, "Cache-Control": "no-store", ...extra }); res.end(); return true; };
  const sessionOf = (req) => sessions.get(cookieOf(req, name));

  /** Answers /auth/* and guards everything else. Returns true when the request has been answered. */
  async function handle(req, res, path) {
    const addr = req.socket?.remoteAddress || "";
    if (path === "/auth/login" && req.method === "GET") {
      const lim = addressLimit.hit(addr);
      if (!lim.ok) return json(res, 429, { error: "too many login attempts" }, { "Retry-After": String(lim.retryAfterS) });
      try { return redirect(res, await oidc.begin()); } catch { return json(res, 502, { error: "login provider unavailable" }); }
    }
    if (path === "/auth/callback" && req.method === "GET") {
      const q = new URL(req.url, "http://x").searchParams;
      const lim = addressLimit.hit(addr);
      if (!lim.ok) return json(res, 429, { error: "too many login attempts" }, { "Retry-After": String(lim.retryAfterS) });
      let claims;
      try { claims = await oidc.complete({ code: q.get("code"), state: q.get("state") }); } catch { return json(res, 400, { error: "login failed" }); }
      const key = String(claims.email || claims.sub).toLowerCase();
      const acc = accountLimit.hit(key);
      if (!acc.ok) return json(res, 429, { error: "too many login attempts for this account" }, { "Retry-After": String(acc.retryAfterS) });
      const user = isAllowed(claims);
      if (!user) return json(res, 403, { error: "unknown account", hint: adminMail ? `Ask ${adminMail} to add you.` : "Ask the administrator to add you." });
      accountLimit.reset(key);
      const s = sessions.create(user, cookieOf(req, name));
      return redirect(res, "/", { "Set-Cookie": cookie(s.token, s.maxAgeS) });
    }
    const session = sessionOf(req);
    if (path === "/auth/me" && req.method === "GET") return session ? json(res, 200, { user: session.user, csrf: session.csrf }) : json(res, 401, { error: "not logged in" });
    if (path === "/auth/logout" && req.method === "POST") {
      if (!session) return json(res, 401, { error: "not logged in" });
      const why = csrfRefusal(req, session);
      if (why) return json(res, 403, { error: why });
      sessions.revoke(cookieOf(req, name));
      return json(res, 200, { ok: true }, { "Set-Cookie": cookie("", 0) });
    }
    if (PUBLIC.some((p) => path === p || path.startsWith(p.endsWith("/") ? p : p + "/"))) return false;
    if (!session) return req.method === "GET" && !path.startsWith("/api/") ? redirect(res, "/auth/login") : json(res, 401, { error: "login required" });
    const why = csrfRefusal(req, session);
    if (why) return json(res, 403, { error: why });
    req.user = session.user;
    return false;
  }
  return { handle, sessions };
}

/**
 * The auth mode of a suite (T12): <SUITE>_AUTH_MODE, else AUTH_MODE, else shared/security.json auth.mode, else "none-loopback" (off).
 * Only "none-loopback" (also written "none" or "off") and "login" exist; any other word stops the server at start (fail closed, never silently open).
 * @param {any} cfg @param {string} [suite] @param {Record<string, string | undefined>} [env]
 */
export function authMode(cfg, suite = "", env = process.env) {
  const raw = String((suite && env[suite.toUpperCase().replace(/[^A-Z0-9]/g, "_") + "_AUTH_MODE"]) || env.AUTH_MODE || cfg?.auth?.mode || "none-loopback").trim().toLowerCase();
  if (raw === "none-loopback" || raw === "none" || raw === "off") return "none-loopback";
  if (raw === "login") return "login";
  throw new Error(`unknown AUTH_MODE "${raw}": use none-loopback or login`);
}

/** Builds the auth core from the security config (and AUTH_MODE), or null when the mode is not "login". opts.suite names the suite for <SUITE>_AUTH_MODE. */
export function authFromConfig(cfg, { suite = "", env = process.env, ...opts } = /** @type {{ suite?: string, env?: any, sessions?: any }} */ ({})) {
  const a = cfg?.auth;
  if (authMode(cfg, suite, env) !== "login") return null;
  if (!a) throw new Error("AUTH_MODE is login but shared/security.json has no auth section (oidc issuer, clientId, redirectUri)");
  if (!opts.sessions && (a.sessionFile || env.AUTH_SESSION_FILE)) opts.sessions = createSessionStore({ file: String(env.AUTH_SESSION_FILE || a.sessionFile) });
  if (!a.oidc?.issuer || !a.oidc?.clientId || !a.oidc?.redirectUri) throw new Error("login mode but auth.oidc needs issuer, clientId and redirectUri");
  const allow = new Set((a.allow || []).map((s) => String(s).toLowerCase()));
  const oidc = createOidc({ ...a.oidc, clientSecret: a.oidc.clientSecret || process.env.MSC_OIDC_SECRET || "" });
  return createAuth({ oidc, isAllowed: (c) => (allow.has(String(c.email || "").toLowerCase()) || allow.has(String(c.sub))) ? { id: String(c.sub), email: c.email || null, name: c.name || c.preferred_username || null } : null, secureCookie: a.secureCookie !== false, adminMail: a.adminMail || "", ...opts });
}
