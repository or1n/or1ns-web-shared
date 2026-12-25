import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { linkedHtml } from "./asset-links.mjs";
import { cachedFile, fingerprint } from "./http.mjs";

const HERE = new URL(".", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const SHARED = join(HERE, "..");

function site() {
  const root = mkdtempSync(join(tmpdir(), "links-"));
  mkdirSync(join(root, "js"));
  writeFileSync(join(root, "app.css"), "a{}"); writeFileSync(join(root, "js", "main.mjs"), "export {}");
  writeFileSync(join(root, "index.html"), [
    '<link rel="stylesheet" href="/shared/design/ui.css?v=1">', '<link rel="stylesheet" href="app.css">',
    '<script type="module" src="js/main.mjs"></script>', '<script type="module" src="/shared/js/view.mjs"></script>',
    '<script src="https://x.example/a.js"></script>', '<link rel="icon" href="a.js">', '<script src="/other/a.js"></script>',
  ].join("\n"));
  return root;
}

test("links get the file's fingerprint; external, other-absolute, icons and shared modules stay as written", async () => {
  const root = site();
  const out = (await linkedHtml(join(root, "index.html"), root, SHARED)).body.toString();
  const ui = fingerprint(await cachedFile(join(SHARED, "design", "ui.css")));
  assert.ok(out.includes(`href="/shared/design/ui.css?v=${ui}"`));
  assert.ok(out.includes(`href="app.css?v=${fingerprint(await cachedFile(join(root, "app.css")))}"`));
  assert.ok(out.includes(`src="js/main.mjs?v=${fingerprint(await cachedFile(join(root, "js", "main.mjs")))}"`));
  assert.ok(out.includes('src="/shared/js/view.mjs"'));
  assert.ok(out.includes('src="https://x.example/a.js"') && out.includes('href="a.js"') && out.includes('src="/other/a.js"'));
});

test("an edited linked file changes the page and its fingerprint; unchanged returns the same remembered entry", async () => {
  const root = site(), page = join(root, "index.html");
  const a = await linkedHtml(page, root, SHARED), again = await linkedHtml(page, root, SHARED);
  assert.equal(a, again);
  writeFileSync(join(root, "app.css"), "a{color:red}");
  const t = new Date(Date.now() + 5000); utimesSync(join(root, "app.css"), t, t);
  const b = await linkedHtml(page, root, SHARED);
  assert.notEqual(a.tag, b.tag);
  assert.notEqual(a.body.toString(), b.body.toString());
});

import { createSuite } from "./suite-server.mjs";
import { makeSend } from "./http.mjs";
import { fileCacheControl } from "./asset-links.mjs";

test("served page: ETag 304, linked file immutable only with its current fingerprint, a shared module is one address", async () => {
  const root = site(), dir = mkdtempSync(join(tmpdir(), "suite-"));
  const send = makeSend();
  const app = { prefix: "t", handler: async (req, res) => {
    const u = new URL(req.url, "http://x"), file = join(root, u.pathname);
    if (file.endsWith(".html")) { const p = await linkedHtml(file, root, SHARED); res.setHeader("Cache-Control", "no-cache"); return send(req, res, 200, p.body, "text/html; charset=utf-8", p); }
    const e = await cachedFile(file); res.setHeader("Cache-Control", fileCacheControl(file, u.searchParams.get("v"), e)); return send(req, res, 200, e.body, "text/css", e);
  } };
  const suite = createSuite({ name: "l", port: 18897, logDir: dir, apps: [app] });
  await suite.listen();
  const B = "http://127.0.0.1:18897";
  try {
    const r = await fetch(B + "/t/index.html"), html = await r.text();
    assert.equal((await fetch(B + "/t/index.html", { headers: { "If-None-Match": r.headers.get("etag") } })).status, 304);
    const href = /href="(app\.css\?v=[\w-]+)"/.exec(html)[1];
    assert.match((await fetch(B + "/t/" + href)).headers.get("cache-control"), /immutable/);
    assert.equal((await fetch(B + "/t/app.css?v=old")).headers.get("cache-control"), "no-cache");
    // the shared module is addressed one way only (no ?v anywhere), so importing it from two places loads it once
    assert.ok(!/view\.mjs\?v=/.test(html));
  } finally { suite.server.close(); }
});

import { serveAppFile } from "./asset-links.mjs";

test("serveAppFile (Personal and Monoframe apps): page fingerprinted, 304, js/css immutable only with the current ?v, other types and escapes as before", async () => {
  const root = site(), dir = mkdtempSync(join(tmpdir(), "suite-"));
  writeFileSync(join(root, "logo.svg"), "<svg xmlns='http://www.w3.org/2000/svg'/>");
  const app = { prefix: "p", handler: async (req, res) => {
    try { return await serveAppFile(req, res, root, new URL(req.url, "http://x").pathname.replace(/^\//, "") || "index.html", SHARED); }
    catch { return req.suite.send(req, res, 404, "Not found", "text/plain; charset=utf-8"); }
  } };
  const suite = createSuite({ name: "sa", port: 18895, logDir: dir, apps: [app] });
  await suite.listen();
  const B = "http://127.0.0.1:18895/p";
  try {
    const page = await fetch(`${B}/index.html`);
    const html = await page.text(), fp = fingerprint(await cachedFile(join(root, "js", "main.mjs")));
    assert.equal(page.headers.get("cache-control"), "no-cache");
    assert.ok(html.includes(`src="js/main.mjs?v=${fp}"`));
    assert.equal((await fetch(`${B}/index.html`, { headers: { "if-none-match": page.headers.get("etag") } })).status, 304);
    assert.match((await fetch(`${B}/js/main.mjs?v=${fp}`)).headers.get("cache-control"), /immutable/);
    assert.equal((await fetch(`${B}/js/main.mjs?v=old`)).headers.get("cache-control"), "no-cache");
    assert.equal((await fetch(`${B}/js/main.mjs`)).headers.get("cache-control"), "no-cache");
    assert.equal((await fetch(`${B}/logo.svg`)).status, 200);
    assert.equal((await fetch(`${B}/missing.html`)).status, 404);
    assert.equal((await fetch(`${B}/..%2f..%2fsecret.js`)).status, 404);
  } finally { suite.server.close(); suite.server.closeAllConnections?.(); }
});

test("a module page gets modulepreload links for its static imports (app-local relative, shared absolute), not for entries or dynamic imports", async () => {
  const root = mkdtempSync(join(tmpdir(), "mp-"));
  mkdirSync(join(root, "js"));
  writeFileSync(join(root, "js", "main.mjs"), 'import "./dep.mjs"; import { x } from "/shared/js/view.mjs"; await import("./lazy.mjs");');
  writeFileSync(join(root, "js", "dep.mjs"), "export {}"); writeFileSync(join(root, "js", "lazy.mjs"), "export {}");
  writeFileSync(join(root, "index.html"), '<head><script type="module" src="js/main.mjs"></script></head>');
  const out = (await linkedHtml(join(root, "index.html"), root, SHARED)).body.toString();
  assert.ok(out.includes('<link rel="modulepreload" href="js/dep.mjs">'));
  assert.ok(out.includes('<link rel="modulepreload" href="/shared/js/view.mjs">'));
  assert.ok(!out.includes("lazy.mjs") && !/modulepreload" href="js\/main/.test(out));
});

test("a page preloads the style sheets its sheet imports, at any depth, once", async () => {
  const dir = mkdtempSync(join(tmpdir(), "css-")), shared = join(dir, "shared"), app = join(dir, "app");
  mkdirSync(join(shared, "design", "themes"), { recursive: true }); mkdirSync(app);
  writeFileSync(join(shared, "design", "ui.css"), '@import url("a.css");\n@import url("themes/t.css");');
  writeFileSync(join(shared, "design", "a.css"), "a{}");
  writeFileSync(join(shared, "design", "themes", "t.css"), '@import url("../a.css");\n@import "../b.css";\n@import url("/data/x.css");');
  writeFileSync(join(shared, "design", "b.css"), "b{}");
  writeFileSync(join(app, "index.html"), '<head><link rel="stylesheet" href="/shared/design/ui.css"></head>');
  const out = (await linkedHtml(join(app, "index.html"), app, shared)).body.toString();
  const got = [...out.matchAll(/rel="preload" as="style" href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(got.sort(), ["/shared/design/a.css", "/shared/design/b.css", "/shared/design/themes/t.css"]);
});
