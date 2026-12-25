import { test } from "node:test";
import assert from "node:assert/strict";
import { request } from "node:http";
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createSuite, isLocalClient } from "./suite-server.mjs";
import { config } from "./guard.mjs";
import { createLog } from "./log.mjs";

const PORT = 18893;
const call = (path, { method = "GET", headers = {}, body } = {}) => new Promise((ok, no) => {
  const q = request({ host: "127.0.0.1", port: PORT, path, method, headers: { "User-Agent": "Mozilla/5.0", ...headers } }, (res) => { let text = ""; res.on("data", (c) => { text += c; }); res.on("end", () => ok({ status: res.statusCode, text, headers: res.headers })); });
  q.on("error", no); q.end(body);
});

test("this PC means a loopback socket, a loopback Host and no forwarded header", () => {
  const req = (address, headers) => ({ socket: { remoteAddress: address }, headers });
  assert.equal(isLocalClient(req("127.0.0.1", { host: "127.0.0.1:8790" })), true);
  assert.equal(isLocalClient(req("::1", { host: "[::1]:8790" })), true);
  assert.equal(isLocalClient(req("192.168.1.5", { host: "127.0.0.1" })), false);
  assert.equal(isLocalClient(req("127.0.0.1", { host: "monoframe.example" })), false);
  for (const h of ["x-forwarded-for", "x-real-ip", "forwarded", "x-forwarded-proto", "via"]) assert.equal(isLocalClient(req("127.0.0.1", { host: "localhost", [h]: "x" })), false, h);
});

test("/metrics, the log and health details are for this PC only, also behind a proxy on this PC", async () => {
  const dir = mkdtempSync(join(tmpdir(), "suite-"));
  const before = { trustProxy: config.trustProxy, allowedHosts: config.allowedHosts };
  Object.assign(config, { trustProxy: ["127.0.0.1"], allowedHosts: ["monoframe.example"] });
  const suite = createSuite({ name: "p", port: PORT, logDir: dir, browserLog: false });
  await suite.listen();
  try {
    for (const path of ["/metrics", "/api/log?n=5"]) assert.equal((await call(path)).status, 200, path);
    assert.match((await call("/__health")).text, /"pid"/);
    for (const headers of [{ "X-Forwarded-For": "203.0.113.7" }, { Host: "monoframe.example", "X-Forwarded-For": "203.0.113.7" }, { Host: "monoframe.example" }]) {
      for (const path of ["/metrics", "/api/log?n=5"]) assert.equal((await call(path, { headers })).status, 404, path);
      const health = await call("/__health", { headers });
      assert.deepEqual(JSON.parse(health.text), { ok: true, suite: "p" });
    }
    assert.equal((await call("/api/log", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ msg: "fill the disk" }) })).status, 404);
    assert.ok(!readFileSync(suite.log.file(), "utf8").includes("fill the disk"));
    assert.equal((await call("//")).status, 404);
  } finally { Object.assign(config, before); suite.server.close(); }
});

test("a day file stops at the cap and says so once", () => {
  const dir = mkdtempSync(join(tmpdir(), "log-"));
  try {
    const log = createLog({ dir, name: "cap", console: false, maxDayBytes: 2000 });
    for (let i = 0; i < 100; i++) log.error("x".repeat(200));
    assert.ok(statSync(log.file()).size < 2200);
    assert.equal(readFileSync(log.file(), "utf8").split("log full").length, 2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("another web page can never read the log or the metrics, allow-listed or not; writing stays", async () => {
  const dir = mkdtempSync(join(tmpdir(), "suite-"));
  const site = "https://allowed.example";
  const suite = createSuite({ name: "o", port: PORT, logDir: dir, allowOrigin: (o) => (o === site || o === "http://127.0.0.1:9999" ? o : null) });
  await suite.listen();
  try {
    for (const path of ["/api/log?n=5", "/metrics"]) {
      for (const Origin of [site, "http://127.0.0.1:9999", "null"]) {
        const r = await call(path, { headers: { Origin } });
        assert.equal(r.status, 403, path + " " + Origin);
        assert.equal(r.headers["access-control-allow-origin"], undefined);
      }
      for (const headers of [{}, { Origin: "http://127.0.0.1:" + PORT }]) {
        const r = await call(path, { headers });
        assert.equal(r.status, 200, path);
        assert.equal(r.headers["access-control-allow-origin"], undefined);
      }
    }
    assert.equal((await call("/api/log", { method: "POST", headers: { Origin: site, "Content-Type": "application/json" }, body: JSON.stringify({ msg: "from the allowed site" }) })).status, 204);
  } finally { suite.server.close(); }
});
