// C11 (ASVS 5.0 L2 self-assessment): checks on a live suite server with a temp log folder. Cited by docs/security-review-web-apps.md.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import http from "node:http";
import net from "node:net";
import { createSuite } from "./suite-server.mjs";
import { createRouteTable } from "./route-table.mjs";
import { servable } from "./http.mjs";

const table = createRouteTable()
  .add({ method: "POST", path: "/api/echo", summary: "echo", limit: 64, handler: (req, res, c) => c.send(req, res, 200, { got: c.body }) });

/** Raw request, so the Host header and odd paths are sent exactly as given. */
const raw = (port, { method = "GET", path = "/", headers = {}, body = "" }) => new Promise((ok, fail) => {
  const r = http.request({ host: "127.0.0.1", port, method, path, headers: { "User-Agent": "test", ...headers } }, (res) => {
    let t = ""; res.on("data", (d) => { t += d; }); res.on("end", () => ok({ status: res.statusCode, headers: res.headers, text: t }));
  });
  r.on("error", fail); r.end(body);
});

/** A free port, asked from the system, so two checks running at once cannot clash. */
const freePort = () => new Promise((ok, fail) => { const s = net.createServer(); s.on("error", fail); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => ok(p)); }); });

async function withSuite(fn) {
  const port = await freePort();
  const dir = mkdtempSync(join(tmpdir(), "sec-"));
  const fallback = async (req, res) => {
    if (req.url === "/boom") throw new Error("secret detail C:\\Users\\someone\\private.db");
    if (await table.dispatch(req, res, req.url.split("?")[0], { send: req.suite.send })) return;
    req.suite.send(req, res, 404, { error: "not found" });
  };
  const suite = createSuite({ name: "sec", port, logDir: dir, fallback });
  await suite.listen();
  try { await fn(port); } finally { suite.server.close(); }
}

test("V3/V13 headers: every kind of answer carries the security headers", async () => withSuite(async (port) => {
  for (const path of ["/__health", "/missing", "/boom", "/shared/js/view.mjs", "/shared/node/http.mjs", "/robots.txt"]) {
    const r = await raw(port, { path });
    const h = r.headers;
    assert.equal(h["x-content-type-options"], "nosniff", path);
    assert.equal(h["x-frame-options"], "SAMEORIGIN", path);
    assert.equal(h["referrer-policy"], "same-origin", path);
    assert.match(h["content-security-policy"], /default-src 'self'.*object-src 'none'.*frame-ancestors 'self'.*require-trusted-types-for 'script'/, path);
    assert.match(h["permissions-policy"], /camera=\(\)/, path);
    assert.equal(h["cross-origin-opener-policy"], "same-origin", path);
    assert.ok(h["x-robots-tag"], path);
    assert.equal(h["x-powered-by"], undefined, path);
    assert.equal(h.server, undefined, path);
  }
}));

test("V16 errors: a crash answers without stack, file path or the message, and carries a request id", async () => withSuite(async (port) => {
  const r = await raw(port, { path: "/boom" });
  assert.equal(r.status, 500);
  assert.doesNotMatch(r.text, /private\.db|C:\\|\bat \w|\.mjs|stack/i);
  assert.match(r.headers["content-type"], /problem\+json/);
  assert.ok(r.headers["x-request-id"]);
}));

test("V2 validation: bodies are capped, must be JSON objects, and bad addresses are refused", async () => withSuite(async (port) => {
  const post = (body) => raw(port, { method: "POST", path: "/api/echo", headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(body) }, body });
  assert.equal((await post('{"a":1}')).status, 200);
  // over the cap the server answers 413 or drops the connection (readBody destroys the request on purpose); it never reads on
  assert.ok(await post("x".repeat(500)).then((r) => r.status === 413, (e) => e.code === "ECONNRESET"));
  assert.equal((await post("{nope")).status, 400);
  for (const bad of ["null", "5", '"text"', "true"]) assert.equal((await post(bad)).status, 400, bad);
  assert.equal((await raw(port, { path: "/%zz" })).status, 400);
  assert.equal((await raw(port, { path: "/a%00b" })).status, 400);
}));

test("V5 files: traversal and private files are never served", async () => withSuite(async (port) => {
  for (const path of ["/shared/../node/http.mjs", "/shared/%2e%2e/node/http.mjs", "/shared/js/../../security.json", "/shared/node/guard.mjs", "/shared/security.json"]) {
    const r = await raw(port, { path });
    assert.ok([400, 403, 404].includes(r.status), `${path} -> ${r.status}`);
    assert.doesNotMatch(r.text, /trustProxy|export function|import /, path);
  }
  for (const rel of ["data/msclassic.db", "x/.env", "server.mjs", "routes-api.mjs", "a.test.mjs", "package.json", "logs/a.jsonl", "backups/x.json", "x.sqlite", "tray/a.cs"]) assert.equal(servable(rel), false, rel);
}));

test("V8/V3 access: a browser on another site cannot write, and another host name is refused", async () => withSuite(async (port) => {
  const w = (headers) => raw(port, { method: "POST", path: "/api/echo", headers: { "Content-Type": "application/json", ...headers }, body: "{}" });
  assert.equal((await w({ Origin: "https://evil.example" })).status, 403);
  assert.equal((await w({ Origin: "null" })).status, 403);
  assert.equal((await w({ "Sec-Fetch-Site": "cross-site" })).status, 403);
  assert.equal((await raw(port, { path: "/__health", headers: { Host: "rebind.evil.example" } })).status, 421);
}));

test("V12 transport: HSTS only over HTTPS (direct, or via a trusted proxy)", async () => {
  const { shield, config } = await import("./guard.mjs");
  const mk = (remote, proto, encrypted = false) => ({ req: { url: "/", method: "GET", headers: { host: "127.0.0.1", "x-forwarded-proto": proto, "user-agent": "t" }, socket: { remoteAddress: remote, encrypted } }, set: {} });
  const run = (o) => { const res = { setHeader: (k, v) => { o.set[k] = v; }, removeHeader() {}, writeHead() {}, end() {} }; shield(o.req, res); return o.set["Strict-Transport-Security"]; };
  assert.equal(run(mk("127.0.0.1", "https")), undefined, "an untrusted peer cannot claim https");
  assert.ok(run(mk("127.0.0.1", "", true)));
  const was = config.trustProxy; config.trustProxy = ["127.0.0.1"];
  try { assert.match(run(mk("127.0.0.1", "https")), /max-age=31536000/); assert.equal(run(mk("127.0.0.1", "http")), undefined); } finally { config.trustProxy = was; }
});
