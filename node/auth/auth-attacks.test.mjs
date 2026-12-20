// G-4 and the in-house review of login mode (ROADMAP C11/C14): the whole login runs over HTTP against a mock identity provider that checks PKCE
// like a real one (mock-idp.mjs), then each attack on auth, sessions, CSRF and the guard is tried and must fail.
import { test } from "node:test";
import assert from "node:assert/strict";
import { request } from "node:http";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createAuth, createLimiter, createOidc } from "./index.mjs";
import { startMockIdp } from "./mock-idp.mjs";
import { createSuite } from "../suite-server.mjs";

let nextPort = 19300 + Math.floor(Math.random() * 500);

/** a suite in login mode with one demo app, behind the mock provider */
async function rig({ secureCookie = false, accountMax = 5, addressMax = 20 } = {}) {
  const idp = await startMockIdp();
  const port = nextPort++;
  const redirectUri = `http://127.0.0.1:${port}/auth/callback`;
  const allow = new Set(["ann@example.org", "bob@example.org"]);
  const auth = createAuth({
    oidc: createOidc({ issuer: idp.issuer, clientId: idp.clientId, redirectUri }), secureCookie,
    accountLimit: createLimiter({ max: accountMax }), addressLimit: createLimiter({ max: addressMax }),
    isAllowed: (c) => (allow.has(c.email) ? { id: c.sub, email: c.email } : null),
  });
  const writes = [];
  const app = { prefix: "demo", handler: (req, res) => { if (req.method !== "GET") writes.push(req.url); res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify({ user: req.user?.email || null })); } };
  const suite = createSuite({ name: "attack", port, logDir: mkdtempSync(join(tmpdir(), "atk-")), apps: [app], auth });
  await suite.listen();
  const B = `http://127.0.0.1:${port}`;
  /** the full browser dance: our /auth/login -> provider authorize -> back to /auth/callback */
  const login = async (cookie = "") => {
    const a = await fetch(B + "/auth/login", { redirect: "manual", headers: cookie ? { cookie } : {} });
    if (a.status !== 302) return a;
    const z = await fetch(a.headers.get("location"), { redirect: "manual" });
    if (z.status !== 302) return z;
    return fetch(z.headers.get("location"), { redirect: "manual", headers: cookie ? { cookie } : {} });
  };
  const cookieOf = (r) => (r.headers.get("set-cookie") || "").split(";")[0];
  const close = () => { suite.server.closeAllConnections?.(); suite.server.close(); idp.close(); };
  return { B, idp, login, cookieOf, close, writes, allow, port };
}

test("login over HTTP against a provider that checks PKCE: works, and the session is usable", async () => {
  const r = await rig();
  try {
    const ok = await r.login(); assert.equal(ok.status, 302);
    const cookie = r.cookieOf(ok), me = await (await fetch(r.B + "/auth/me", { headers: { cookie } })).json();
    assert.equal(me.user.email, "ann@example.org");
    assert.equal(r.idp.state.tokenCalls, 1);
  } finally { r.close(); }
});

for (const mode of ["bad-sig", "alg-none", "hs256", "wrong-aud", "wrong-iss", "expired", "wrong-nonce", "unknown-kid"]) {
  test(`forged or wrong id_token (${mode}) never gives a session`, async () => {
    const r = await rig();
    try {
      r.idp.setMode(mode);
      const res = await r.login(); assert.equal(res.status, 400, "login failed");
      assert.equal(res.headers.get("set-cookie"), null, "no cookie is set");
      assert.deepEqual(r.writes, []);
    } finally { r.close(); }
  });
}

test("state is single use and bound to this server: replaying a callback or inventing a state fails", async () => {
  const r = await rig();
  try {
    const a = await fetch(r.B + "/auth/login", { redirect: "manual" });
    const z = await fetch(a.headers.get("location"), { redirect: "manual" });
    const cb = z.headers.get("location");
    assert.equal((await fetch(cb, { redirect: "manual" })).status, 302);
    assert.equal((await fetch(cb, { redirect: "manual" })).status, 400, "the same callback again is refused");
    const url = new URL(cb); url.searchParams.set("state", "invented");
    assert.equal((await fetch(url, { redirect: "manual" })).status, 400, "a state we never issued");
    assert.equal((await fetch(r.B + "/auth/callback", { redirect: "manual" })).status, 400, "no code, no state");
  } finally { r.close(); }
});

test("an authorization code stolen without the PKCE verifier is useless at the provider", async () => {
  const r = await rig();
  try {
    const a = await fetch(r.B + "/auth/login", { redirect: "manual" });
    const z = await fetch(a.headers.get("location"), { redirect: "manual" });
    const code = new URL(z.headers.get("location")).searchParams.get("code");
    const bad = await fetch(r.idp.issuer + "/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: `http://127.0.0.1:${r.port}/auth/callback`, client_id: "app", code_verifier: "guess" }) });
    assert.equal(bad.status, 400);
  } finally { r.close(); }
});

test("session fixation: a cookie planted before login is never kept, the login hands out a new one", async () => {
  const r = await rig();
  try {
    const planted = "msc_session=attacker-chosen-token";
    assert.equal((await fetch(r.B + "/demo/x", { headers: { cookie: planted }, redirect: "manual" })).status, 302, "the planted value is no session");
    const ok = await r.login(planted); assert.equal(ok.status, 302);
    const fresh = r.cookieOf(ok); assert.ok(fresh && !fresh.includes("attacker-chosen-token"));
    assert.equal((await fetch(r.B + "/demo/x", { headers: { cookie: planted }, redirect: "manual" })).status, 302, "still no session with the planted value");
  } finally { r.close(); }
});

test("lockout over HTTP: an account and an address are stopped after too many attempts, with Retry-After", async () => {
  const r = await rig({ accountMax: 2, addressMax: 50 });
  try {
    r.idp.setEmail("mallory@example.org");   // failed logins count; a good login resets the account's counter
    assert.equal((await r.login()).status, 403); assert.equal((await r.login()).status, 403);
    const third = await r.login(); assert.equal(third.status, 429); assert.ok(Number(third.headers.get("retry-after")) > 0);
    assert.equal(third.headers.get("set-cookie"), null);
  } finally { r.close(); }
  const r2 = await rig({ accountMax: 50, addressMax: 3 });
  try {
    for (let i = 0; i < 3; i++) assert.equal((await fetch(r2.B + "/auth/login", { redirect: "manual" })).status, 302);
    const over = await fetch(r2.B + "/auth/login", { redirect: "manual" }); assert.equal(over.status, 429);
  } finally { r2.close(); }
});

test("an account that is not on the allow list never gets a session, and the failure says nothing about other accounts", async () => {
  const r = await rig();
  try {
    r.idp.setEmail("mallory@example.org");
    const res = await r.login(); assert.equal(res.status, 403); assert.equal(res.headers.get("set-cookie"), null);
    const body = JSON.stringify(await res.json()); assert.ok(!/ann@|bob@/.test(body));
  } finally { r.close(); }
});

test("cookie in TLS mode: __Host- prefix, Secure, HttpOnly, SameSite, Path=/, no Domain", async () => {
  const r = await rig({ secureCookie: true });
  try {
    const ok = await r.login(); const c = ok.headers.get("set-cookie");
    assert.match(c, /^__Host-msc=/); for (const flag of ["HttpOnly", "Secure", "SameSite=Lax", "Path=/", "Max-Age="]) assert.ok(c.includes(flag), flag);
    assert.ok(!/Domain=/i.test(c), "a __Host- cookie has no Domain");
  } finally { r.close(); }
});

test("CSRF: a token from another session, in the query string, or none never lets a write through; reads are not writes", async () => {
  const r = await rig();
  try {
    const a = r.cookieOf(await r.login()); r.idp.setEmail("bob@example.org"); const b = r.cookieOf(await r.login());
    const meA = await (await fetch(r.B + "/auth/me", { headers: { cookie: a } })).json(), meB = await (await fetch(r.B + "/auth/me", { headers: { cookie: b } })).json();
    assert.notEqual(meA.csrf, meB.csrf);
    const w = (cookie, headers = {}, q = "") => fetch(r.B + "/demo/x" + q, { method: "POST", headers: { cookie, ...headers } });
    assert.equal((await w(a, { "x-csrf-token": meB.csrf })).status, 403, "B's token on A's session");
    assert.equal((await w(a, {}, `?csrf=${meA.csrf}`)).status, 403, "token in the query string is ignored");
    assert.equal((await w(a, { "x-csrf-token": meA.csrf, origin: "http://evil.example" })).status, 403, "right token, wrong origin");
    assert.equal((await w(a, { "x-csrf-token": meA.csrf, "sec-fetch-site": "cross-site" })).status, 403);
    assert.equal((await w(a, { "x-csrf-token": meA.csrf, origin: "null" })).status, 403, "sandboxed page");
    assert.equal((await w(a, { "x-csrf-token": meA.csrf })).status, 200);
    for (const method of ["PUT", "DELETE", "PATCH"]) assert.equal((await fetch(r.B + "/demo/x", { method, headers: { cookie: a } })).status, 403, method + " needs the token too");
    assert.equal(r.writes.length, 1, "only the one valid write reached the app");
  } finally { r.close(); }
});

test("a revoked session cannot be replayed, even with a valid CSRF token", async () => {
  const r = await rig();
  try {
    const c = r.cookieOf(await r.login()); const me = await (await fetch(r.B + "/auth/me", { headers: { cookie: c } })).json();
    assert.equal((await fetch(r.B + "/auth/logout", { method: "POST", headers: { cookie: c, "x-csrf-token": me.csrf } })).status, 200);
    assert.equal((await fetch(r.B + "/demo/x", { method: "POST", headers: { cookie: c, "x-csrf-token": me.csrf } })).status, 401);
    assert.equal((await fetch(r.B + "/auth/logout", { method: "POST", headers: { cookie: c, "x-csrf-token": me.csrf } })).status, 401, "logging out twice");
  } finally { r.close(); }
});

test("anonymous requests: pages redirect, APIs and writes are 401, nothing reaches the app", async () => {
  const r = await rig();
  try {
    for (const path of ["/demo/", "/demo/api/x", "/api/anything", "/demo/%2e%2e/secret", "/demo/..%2f..%2fetc"]) {
      const res = await fetch(r.B + path, { redirect: "manual" }); assert.ok([302, 401].includes(res.status), `${path} -> ${res.status}`);
    }
    for (const method of ["POST", "PUT", "DELETE"]) assert.equal((await fetch(r.B + "/demo/x", { method })).status, 401);
    assert.deepEqual(r.writes, []);
  } finally { r.close(); }
});

test("host header: another name is refused even with a valid session", async () => {
  const r = await rig();
  try {
    const c = r.cookieOf(await r.login());
    const status = await new Promise((ok, no) => {
      const q = request({ host: "127.0.0.1", port: r.port, path: "/demo/x", headers: { host: "evil.example", cookie: c } }, (res) => { res.resume(); ok(res.statusCode); });
      q.on("error", no); q.end();
    });
    assert.equal(status, 421);
  } finally { r.close(); }
});
