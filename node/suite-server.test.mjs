import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createSuite, cleanBrowserEntries, loadApp } from "./suite-server.mjs";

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

test("/shared caching: fingerprinted links are immutable, wrong ones and modules revalidate, pictures keep a day, 304 on ETag", async () => {
  const dir = mkdtempSync(join(tmpdir(), "suite-"));
  const suite = createSuite({ name: "c", port: 18896, logDir: dir });
  await suite.listen();
  const B = "http://127.0.0.1:18896";
  try {
    const fp = (await (await fetch(B + "/shared/__v?p=js/view.mjs,design/cursors/maplestory/sheet.png,../x")).json());
    assert.match(fp["js/view.mjs"], /^[\w-]{10}$/); assert.equal(fp["../x"], undefined);
    const ok = await fetch(B + "/shared/js/view.mjs?v=" + fp["js/view.mjs"]);
    assert.match(ok.headers.get("cache-control"), /max-age=31536000, immutable/);
    assert.equal((await fetch(B + "/shared/js/view.mjs?v=stale")).headers.get("cache-control"), "no-cache");
    const plain = await fetch(B + "/shared/js/view.mjs");
    assert.equal(plain.headers.get("cache-control"), "no-cache");
    const again = await fetch(B + "/shared/js/view.mjs", { headers: { "If-None-Match": plain.headers.get("etag") } });
    assert.equal(again.status, 304);
    const png = await fetch(B + "/shared/design/cursors/maplestory/sheet.png");
    assert.match(png.headers.get("cache-control"), /max-age=86400, stale-while-revalidate=604800/);
    assert.ok(png.headers.get("etag"));
    assert.equal((await fetch(B + "/shared/design/cursors/maplestory/sheet.png", { headers: { "If-None-Match": png.headers.get("etag") } })).status, 304);
  } finally { suite.server.close(); }
});

test("an app that does not load answers 503, the loader keeps the good ones", async () => {
  const good = await loadApp("a", async () => ({ handler: () => {} }));
  assert.equal(good.error, undefined);
  const bad = await loadApp("b", async () => { throw new SyntaxError("boom"); });
  let got;
  bad.handler({ suite: { send: (_req, _res, status, body) => { got = [status, body.error]; } } }, {});
  assert.deepEqual(got, [503, "b failed to start"]);
});
