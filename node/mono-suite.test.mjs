import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { request } from "node:http";
import { createServer } from "node:net";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SERVER = join(ROOT, "mono-backoffice", "tray", "server.mjs");
const freePort = () => new Promise((ok) => { const s = createServer().listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => ok(port)); }); });
const get = (port, path, headers = {}) => new Promise((ok, fail) => {
  request({ host: "127.0.0.1", port, path, headers: { "user-agent": "test", ...headers } }, (res) => { let body = ""; res.on("data", (d) => (body += d)); res.on("end", () => ok({ status: res.statusCode, body })); }).on("error", fail).end();
});

test("the MONO suite shows only its own apps, keeps its own folder and answers only this PC", { skip: !existsSync(SERVER) }, async () => {
  const root = mkdtempSync(join(tmpdir(), "mono-")), port = await freePort();
  const child = spawn(process.execPath, [SERVER], { cwd: join(ROOT, "mono-backoffice", "tray"), env: { ...process.env, PORT: String(port), MSC_DATA_ROOT: root, LOCALAPPDATA: join(root, "local") }, stdio: "ignore" });
  try {
    for (let i = 0; i < 100; i++) { try { await get(port, "/__health"); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
    const reg = JSON.parse((await get(port, "/shared/apps.json")).body);
    assert.deepEqual(reg.apps.map((a) => [a.id, a.suite, a.port]), ["hub", "planner", "finance", "documents", "invoices", "bookkeeping", "home-inventory", "app-inventory", "resume"].map((id) => [id, "mono", port]));
    for (const app of reg.apps) {
      assert.equal((await get(port, `/${app.id}/`)).status, 200, app.id);
      assert.equal((await get(port, `/${app.id}/`, { "x-forwarded-for": "203.0.113.7" })).status, 404, `${app.id} through a proxy`);
      assert.ok([404, 421].includes((await get(port, `/${app.id}/`, { host: "example.test" })).status), `${app.id} under another name`);
    }
    assert.equal((await get(port, "/splitter/")).status, 404);
    assert.equal(existsSync(join(root, "Monoframe", "planner")), true);
    assert.equal(existsSync(join(root, "PersonalSuite")), false);
  } finally { child.kill(); await new Promise((r) => child.once("exit", r)); rmSync(root, { recursive: true, force: true, maxRetries: 5 }); }
});

test("the public site never names the private suite", { skip: !existsSync(join(ROOT, "monoframe", "server.mjs")) }, async () => {
  const { readdirSync, readFileSync, statSync } = await import("node:fs");
  const walk = (dir) => readdirSync(dir).filter((f) => ![".git", "docs", "node_modules"].includes(f)).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
  for (const file of walk(join(ROOT, "monoframe")).filter((f) => /\.(m?js|html|css|json)$/.test(f)))
    assert.doesNotMatch(readFileSync(file, "utf8"), /mono\/(tray|invoices|bookkeeping)|\/(invoices|bookkeeping|finance|documents|planner)\/|:8791/, file);
});
