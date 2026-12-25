import { test } from "node:test";
import assert from "node:assert/strict";
import { noteDenied, deniedSummary, resetDenied, watchDenials, clientAddress, forwardedProto, take, agentBlocked, isHost, hostAllowed, privacyHeaders, config } from "./guard.mjs";

assert.ok(isHost("127.0.0.1") && isHost("::1") && isHost("::ffff:127.0.0.1"));
assert.ok(!isHost("192.168.1.20"));
assert.ok(agentBlocked("python-requests/2.31") && agentBlocked("Mozilla/5.0 HeadlessChrome") && agentBlocked(""));
assert.ok(!agentBlocked("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126 Safari/537.36"));

// a human burst passes, a flood is refused, and waiting refills
const t0 = 1_000_000;
let ok = 0; for (let i = 0; i < config.api.burst; i++) if (!take("10.0.0.1", "api", t0)) ok++;
assert.equal(ok, config.api.burst);
assert.ok(take("10.0.0.1", "api", t0) > 0, "the next request in the same instant waits");
assert.equal(take("10.0.0.1", "api", t0 + 60000), 0, "a minute later it is allowed again");
// other addresses are not affected
assert.equal(take("10.0.0.2", "api", t0), 0);
// repeated offences block for a while
let wait = 0; for (let i = 0; i < 60; i++) wait = take("10.0.0.3", "writeApi", t0) || wait;
assert.ok(wait >= 1);
for (let i = 0; i < 30; i++) take("10.0.0.3", "writeApi", t0);
assert.ok(take("10.0.0.3", "page", t0 + 1000) > 0, "blocked address is refused on every kind of request");
assert.ok(privacyHeaders()["X-Robots-Tag"].includes("noindex"));
// DNS rebinding: a loopback client must name a loopback host
assert.ok(hostAllowed("127.0.0.1:8770") && hostAllowed("localhost:8780") && hostAllowed("[::1]:8790") && hostAllowed("app.localhost"));
assert.ok(!hostAllowed("evil.example") && !hostAllowed("evil.example:8770") && !hostAllowed("") && !hostAllowed(undefined) && !hostAllowed("127.0.0.1.evil.example"));
// X-Forwarded-For is read from the right, skipping trusted proxies; the leftmost (client-supplied) entry is never trusted
{ const req = (remote, h) => ({ socket: { remoteAddress: remote }, headers: h });
  assert.equal(clientAddress(req("203.0.113.9", { "x-forwarded-for": "6.6.6.6" })), "203.0.113.9", "no trusted proxy: header ignored");
  config.trustProxy = ["10.0.0.1", "10.0.0.2"];
  assert.equal(clientAddress(req("10.0.0.1", { "x-forwarded-for": "6.6.6.6, 198.51.100.7" })), "198.51.100.7", "spoofed leftmost entry is ignored");
  assert.equal(clientAddress(req("10.0.0.1", { "x-forwarded-for": "6.6.6.6, 198.51.100.7, 10.0.0.2" })), "198.51.100.7", "trusted hops on the right are skipped");
  assert.equal(clientAddress(req("10.0.0.1", {})), "10.0.0.1");
  assert.equal(forwardedProto(req("10.0.0.1", { "x-forwarded-proto": "https, http" })), "http", "last value wins");
  assert.equal(forwardedProto(req("10.0.0.1", { "x-forwarded-proto": "http, https" })), "https");
  assert.equal(forwardedProto(req("203.0.113.9", { "x-forwarded-proto": "https" })), "", "untrusted peer: ignored");
  config.trustProxy = [];
}
{ const { localOrigin, writeRefusal } = await import("./http.mjs");
  assert.equal(localOrigin("https://hub.example"), null, "default: no public origins");
  assert.ok(localOrigin("http://localhost:8770"));
  config.publicOrigins = ["https://hub.example"];
  assert.equal(localOrigin("https://hub.example"), "https://hub.example");
  assert.equal(localOrigin("https://evil.example"), null);
  assert.equal(writeRefusal({ method: "POST", headers: { origin: "https://hub.example" } }), "");
  assert.ok(writeRefusal({ method: "POST", headers: { origin: "https://evil.example" } }));
  config.publicOrigins = [];
}
// G-10: repeated 401/403 from one client raise one alert per crossing and show a counter
{ resetDenied();
  const t = 5_000_000, max = config.denials.max; let crossed = 0;
  for (let i = 0; i < max + 5; i++) crossed += noteDenied("198.51.100.1", i % 2 ? 401 : 403, t + i) ? 1 : 0;
  assert.equal(crossed, 1, "one alert when the limit is crossed, not one per request");
  assert.equal(noteDenied("198.51.100.2", 200, t), 0, "only 401 and 403 count");
  assert.equal(noteDenied("198.51.100.2", 404, t), 0);
  for (let i = 0; i < max; i++) assert.equal(noteDenied("198.51.100.3", 403, t + i * 1000), 0, "at the limit is still fine");
  assert.equal(noteDenied("198.51.100.4", 403, t), 0, "another client starts at zero");
  let late = 0; for (let i = 0; i < max + 1; i++) late += noteDenied("198.51.100.5", 403, t + i * 60_000) ? 1 : 0;
  assert.equal(late, 0, "denials spread over more than the window never alert");
  const s = deniedSummary(); assert.equal(s.alerts, 1); assert.ok(s.denied > max); assert.equal(s.last.client, "198.51.100.1");
  // watchDenials logs a warning on the crossing
  const warns = []; const handlers = {}; const res = { statusCode: 403, on: (e, f) => { handlers[e] = f; } };
  watchDenials({ socket: { remoteAddress: "198.51.100.9" }, headers: {}, url: "/api/x?a=1" }, res, { warn: (m, d) => warns.push([m, d]) });
  for (let i = 0; i < max + 1; i++) handlers.finish();
  assert.equal(warns.length, 1); assert.match(warns[0][0], /repeated denials/); assert.equal(warns[0][1].path, "/api/x");
  resetDenied(); assert.equal(deniedSummary().alerts, 0);
}
console.log("guard tests passed");

// Trusted Types: only these policies may exist. "app-worker" is shared/js/worker-url.mjs (same-origin .js workers).
assert.match(config.csp, /trusted-types lit-html app-worker/);

// CSP: no remote scripts, connections or fonts; no plugins; images only from named hosts (no blanket https:)
{ const { test } = await import("node:test"); const assert = (await import("node:assert/strict")).default; const { config } = await import("./guard.mjs");
  test("CSP is tight", () => {
    const d = Object.fromEntries(config.csp.split(";").map((x) => x.trim().split(/\s+/)).filter((x) => x[0]).map(([k, ...v]) => [k, v]));
    assert.deepEqual(d["connect-src"], ["'self'", "https://maplestory.io"]); assert.deepEqual(d["font-src"], ["'self'"]); assert.deepEqual(d["script-src"], ["'self'"]);
    assert.deepEqual(d["object-src"], ["'none'"]); assert.deepEqual(d["frame-src"], ["'self'"]);
    assert.ok(!d["img-src"].includes("https:"), "no blanket https: images"); assert.ok(!config.csp.includes("googleapis"), "no Google Fonts host");
    assert.ok(d["require-trusted-types-for"]);
  });
}

test("only a suite that asks for it may be indexed", async () => {
  const { shield } = await import("./guard.mjs");
  const call = (url, options) => {
    const out = { headers: {}, body: "" };
    const res = { setHeader: (k, v) => { out.headers[k] = v; }, removeHeader() {}, writeHead() {}, end: (b) => { out.body = b; } };
    shield({ url, method: "GET", headers: { host: "127.0.0.1", "user-agent": "Mozilla/5.0" }, socket: { remoteAddress: "127.0.0.1" } }, res, options);
    return out;
  };
  assert.match(call("/robots.txt").body, /^Disallow: \/$/m);
  assert.match(call("/").headers["X-Robots-Tag"], /noindex/);
  const open = call("/robots.txt", { indexable: true });
  assert.match(open.body, /^Allow: \/$/m);
  assert.ok(!open.body.includes("Disallow"));
  assert.equal(open.headers["X-Robots-Tag"], undefined);
  assert.ok(open.headers["Content-Security-Policy"], "the other headers stay");
});
