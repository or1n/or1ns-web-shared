import assert from "node:assert/strict";
import { take, agentBlocked, isHost, hostAllowed, privacyHeaders, config } from "./guard.mjs";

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
