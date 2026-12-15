import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createSuite, cleanBrowserEntries } from "./suite-server.mjs";

test("browser log entries are cut to plain fields", () => {
  const e = cleanBrowserEntries([{ level: "evil", msg: "x".repeat(5000), app: "a", extra: { big: 1 } }, null, { msg: "" }]);
  assert.equal(e.length, 1); assert.equal(e[0].level, "info"); assert.equal(e[0].msg.length, 2000); assert.equal(e[0].extra, undefined);
});

test("a suite routes by prefix and by referer, serves shared files, logs and refuses foreign writes", async () => {
  const dir = mkdtempSync(join(tmpdir(), "suite-"));
  const app = { prefix: "demo", refererApi: true, handler: (req, res) => { res.writeHead(200, { "Content-Type": "text/plain" }); res.end("demo:" + req.url); } };
  const suite = createSuite({ name: "t", port: 18899, logDir: dir, apps: [app], fallback: (req, res) => { if (req.url === "/boom") throw new Error("boom"); res.writeHead(200); res.end("hub"); } });
  await suite.listen();
  const B = "http://127.0.0.1:18899";
  try {
    assert.equal(await (await fetch(B + "/demo/x?y=1")).text(), "demo:/x?y=1");
    assert.equal(await (await fetch(B + "/api/z", { headers: { Referer: B + "/demo/" } })).text(), "demo:/api/z");
    assert.equal(await (await fetch(B + "/other")).text(), "hub");
    assert.equal((await fetch(B + "/shared/js/view.mjs")).status, 200);
    assert.equal((await fetch(B + "/shared/node/http.mjs")).status, 403);
    assert.equal((await fetch(B + "/boom")).status, 500);
    { const m = await (await fetch(B + "/metrics")).text(); assert.match(m, /msc_http_requests_total\{suite="t",code="5xx"\} 1/); assert.match(m, /msc_process_uptime_seconds/); assert.match(m, /msc_event_loop_delay_seconds\{suite="t",quantile="0.99"\} [\d.]+/); }
    assert.equal((await fetch(B + "/api/log", { method: "POST", headers: { Origin: "https://evil.example", "Content-Type": "text/plain" }, body: "{}" })).status, 403);
    assert.equal((await fetch(B + "/api/log", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ level: "error", msg: "page broke", app: "demo" }) })).status, 204);
    const lines = (await (await fetch(B + "/api/log?level=error")).json()).lines;
    assert.ok(lines.some((l) => l.msg === "page broke" && l.src === "browser"));
    assert.ok(lines.some((l) => /boom/.test(JSON.stringify(l))));
  } finally { suite.server.close(); }
});
