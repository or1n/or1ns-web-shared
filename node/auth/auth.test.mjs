import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createSign, generateKeyPairSync } from "node:crypto";
import { createSessionStore, csrfRefusal, createLimiter, createOidc, createAuth } from "./index.mjs";
import { createSuite } from "../suite-server.mjs";

test("sessions: rotate on login, idle and absolute timeouts, revoke by token and by user", () => {
  let t = 0; const s = createSessionStore({ idleMs: 100, absoluteMs: 1000, now: () => t });
  const a = s.create({ id: "u1" });
  assert.ok(s.get(a.token) && !s.get("nope") && !s.get(""));
  const b = s.create({ id: "u1" }, a.token);
  assert.equal(s.get(a.token), null, "the old token ends when a new login rotates it");
  t = 90; assert.ok(s.get(b.token)); t = 180; assert.ok(s.get(b.token), "activity keeps it alive");
  t = 400; assert.equal(s.get(b.token), null, "idle timeout");
  const c = s.create({ id: "u2" }); t = 450; assert.ok(s.get(c.token)); for (let i = 0; i < 9; i++) { t += 90; s.get(c.token); } t = 1500; assert.equal(s.get(c.token), null, "absolute timeout");
  const d = s.create({ id: "u3" }); assert.equal(s.revoke(d.token), true); assert.equal(s.get(d.token), null);
  const e = s.create({ id: "u4" }), f = s.create({ id: "u4" }); assert.equal(s.revokeUser({ id: "u4" }), 2); assert.equal(s.get(e.token) || s.get(f.token), null);
});

test("csrf: writes need the token, same origin and no cross-site mark", () => {
  const sess = { csrf: "tok" };
  const r = (method, headers = {}) => ({ method, headers: { host: "app.localhost:8770", ...headers } });
  assert.equal(csrfRefusal(r("GET"), sess), "");
  assert.ok(csrfRefusal(r("POST"), sess), "missing token");
  assert.ok(csrfRefusal(r("POST", { "x-csrf-token": "wrong" }), sess));
  assert.equal(csrfRefusal(r("POST", { "x-csrf-token": "tok", origin: "http://app.localhost:8770", "sec-fetch-site": "same-origin" }), sess), "");
  assert.ok(csrfRefusal(r("POST", { "x-csrf-token": "tok", origin: "http://evil.example" }), sess));
  assert.ok(csrfRefusal(r("POST", { "x-csrf-token": "tok", "sec-fetch-site": "cross-site" }), sess));
});

test("limiter: blocks after max in the window, then recovers", () => {
  let t = 0; const l = createLimiter({ max: 2, windowMs: 1000, now: () => t });
  assert.ok(l.hit("a").ok && l.hit("a").ok); const x = l.hit("a"); assert.ok(!x.ok && x.retryAfterS > 0);
  assert.ok(l.hit("b").ok); t = 1500; assert.ok(l.hit("a").ok);
});

// a fake OpenID provider: discovery, keys, token endpoint with an RS256 id_token
async function fakeProvider(opts = {}) {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: "jwk" }), kid: "k1", use: "sig", alg: "RS256" };
  let issuer = "", nonceSeen = "", claimsOverride = opts.claims || {};
  const sign = (claims) => { const h = Buffer.from(JSON.stringify({ alg: "RS256", kid: "k1" })).toString("base64url"), p = Buffer.from(JSON.stringify(claims)).toString("base64url"); return `${h}.${p}.${createSign("RSA-SHA256").update(`${h}.${p}`).sign(privateKey).toString("base64url")}`; };
  const srv = createServer((req, res) => {
    const j = (o) => { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
    if (req.url === "/.well-known/openid-configuration") return j({ issuer, authorization_endpoint: issuer + "/authorize", token_endpoint: issuer + "/token", jwks_uri: issuer + "/jwks" });
    if (req.url === "/jwks") return j({ keys: [jwk] });
    if (req.url === "/token") { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => { const f = new URLSearchParams(b); if (!f.get("code_verifier") || f.get("grant_type") !== "authorization_code") { res.writeHead(400); return res.end("{}"); } j({ id_token: sign({ iss: issuer, aud: "app", sub: "sub-1", email: "ann@example.org", name: "Ann", exp: Math.floor(Date.now() / 1000) + 300, nonce: nonceSeen, ...claimsOverride }) }); }); return; }
    res.writeHead(404); res.end();
  });
  await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
  issuer = `http://127.0.0.1:${srv.address().port}`;
  return { issuer, setNonce: (n) => (nonceSeen = n), override: (c) => (claimsOverride = c), close: () => srv.close() };
}

test("oidc: authorization code with PKCE, id_token checked, state works once", async () => {
  const p = await fakeProvider();
  try {
    const oidc = createOidc({ issuer: p.issuer, clientId: "app", redirectUri: "http://x/auth/callback" });
    const url = new URL(await oidc.begin());
    assert.equal(url.searchParams.get("code_challenge_method"), "S256"); assert.ok(url.searchParams.get("code_challenge")); assert.equal(url.searchParams.get("response_type"), "code");
    p.setNonce(url.searchParams.get("nonce"));
    const claims = await oidc.complete({ code: "c", state: url.searchParams.get("state") });
    assert.equal(claims.email, "ann@example.org");
    await assert.rejects(oidc.complete({ code: "c", state: url.searchParams.get("state") }), /unknown or expired/);
    const u2 = new URL(await oidc.begin()); p.setNonce("some-other-nonce");
    await assert.rejects(oidc.complete({ code: "c", state: u2.searchParams.get("state") }), /nonce/);
    const u3 = new URL(await oidc.begin()); p.setNonce(u3.searchParams.get("nonce")); p.override({ aud: "someone-else" });
    await assert.rejects(oidc.complete({ code: "c", state: u3.searchParams.get("state") }), /audience/);
    p.override({ exp: 1 }); const u4 = new URL(await oidc.begin()); p.setNonce(u4.searchParams.get("nonce"));
    await assert.rejects(oidc.complete({ code: "c", state: u4.searchParams.get("state") }), /expired/);
  } finally { p.close(); }
});

test("a suite in login mode: anonymous, unknown account, login, wrong CSRF, CSRF ok, logout, revoked", async () => {
  const p = await fakeProvider();
  const dir = mkdtempSync(join(tmpdir(), "auth-"));
  const oidc = createOidc({ issuer: p.issuer, clientId: "app", redirectUri: "http://127.0.0.1:18898/auth/callback" });
  const allow = new Set(["ann@example.org"]);
  const auth = createAuth({ oidc, secureCookie: false, adminMail: "admin@example.org", isAllowed: (c) => (allow.has(c.email) ? { id: c.sub, email: c.email } : null) });
  const app = { prefix: "demo", handler: (req, res) => { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify({ user: req.user?.email, method: req.method })); } };
  const suite = createSuite({ name: "a", port: 18898, logDir: dir, apps: [app], auth });
  await suite.listen();
  const B = "http://127.0.0.1:18898";
  const login = async () => {
    const r = await fetch(B + "/auth/login", { redirect: "manual" }); assert.equal(r.status, 302);
    const u = new URL(r.headers.get("location")); p.setNonce(u.searchParams.get("nonce"));
    return fetch(`${B}/auth/callback?code=c&state=${u.searchParams.get("state")}`, { redirect: "manual" });
  };
  try {
    const anon = await fetch(B + "/demo/x", { redirect: "manual" }); assert.equal(anon.status, 302); assert.equal(anon.headers.get("location"), "/auth/login");
    assert.equal((await fetch(B + "/api/anything")).status, 401);
    assert.equal((await fetch(B + "/demo/x", { method: "POST" })).status, 401);
    assert.equal((await fetch(B + "/__health")).status, 200, "health stays public");
    assert.equal((await fetch(B + "/demo/x", { headers: { cookie: "msc_session=forged" }, redirect: "manual" })).status, 302, "a forged cookie is no session");

    allow.clear(); const nope = await login(); assert.equal(nope.status, 403); assert.match((await nope.json()).hint, /admin@example.org/);
    allow.add("ann@example.org");
    const ok = await login(); assert.equal(ok.status, 302);
    const cookie = ok.headers.get("set-cookie").split(";")[0];
    assert.match(ok.headers.get("set-cookie"), /HttpOnly/); assert.match(ok.headers.get("set-cookie"), /SameSite=Lax/);
    const me = await (await fetch(B + "/auth/me", { headers: { cookie } })).json(); assert.equal(me.user.email, "ann@example.org");
    assert.equal((await (await fetch(B + "/demo/x", { headers: { cookie } })).json()).user, "ann@example.org");
    assert.equal((await fetch(B + "/demo/x", { method: "POST", headers: { cookie } })).status, 403, "write without CSRF");
    assert.equal((await fetch(B + "/demo/x", { method: "POST", headers: { cookie, "x-csrf-token": "wrong" } })).status, 403);
    assert.equal((await fetch(B + "/demo/x", { method: "POST", headers: { cookie, "x-csrf-token": me.csrf } })).status, 200, "write with CSRF");
    assert.equal((await fetch(B + "/auth/logout", { method: "POST", headers: { cookie } })).status, 403, "logout needs CSRF too");
    assert.equal((await fetch(B + "/auth/logout", { method: "POST", headers: { cookie, "x-csrf-token": me.csrf } })).status, 200);
    assert.equal((await fetch(B + "/auth/me", { headers: { cookie } })).status, 401, "revoked session is dead");
  } finally { suite.server.closeAllConnections?.(); suite.server.close(); p.close(); }
});
