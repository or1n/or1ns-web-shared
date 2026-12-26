// The parts that need a real page (loader, shell, table view, ui helpers, suite bar, dialog, footer) in a headless Chrome or Edge,
// and every shared module imported once, so a module that no longer loads fails here. Skipped when there is no browser
// (E2E_BROWSER) or no DevTools driver (../../scripts/lib/cdp.mjs, only in the web-apps checkout).
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SHARED = resolve(fileURLToPath(new URL("..", import.meta.url)));
const CDP = new URL("../../scripts/lib/cdp.mjs", import.meta.url);
const BROWSER = [process.env.E2E_BROWSER, ...["C:/Program Files", "C:/Program Files (x86)"].flatMap((d) => [`${d}/Google/Chrome/Application/chrome.exe`, `${d}/Google/Chrome Beta/Application/chrome.exe`, `${d}/Microsoft/Edge/Application/msedge.exe`]), "/usr/bin/chromium", "/usr/bin/google-chrome"].find((p) => p && existsSync(p));
const skip = !BROWSER ? "no Chrome or Edge" : !existsSync(CDP) ? "no scripts/lib/cdp.mjs" : false;
const TYPES = { ".mjs": "text/javascript", ".js": "text/javascript", ".json": "application/json", ".css": "text/css" };

let server, browser, profile, tab, dbg, base;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

before(async () => {
  if (skip) return;
  server = createServer((req, res) => {
    const path = new URL(req.url, "http://x").pathname;
    if (path === "/") return void res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end("<!doctype html><html lang=en><title>Parts</title><body></body></html>");
    const file = join(SHARED, path.replace(/^\/shared\//, ""));
    if (!path.startsWith("/shared/") || !file.startsWith(SHARED) || !existsSync(file)) return void res.writeHead(404).end();
    res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream" }).end(readFileSync(file));
  });
  // The system may hand out a port that fetch and browsers refuse ("bad port"): take another one then.
  for (let i = 0; i < 20; i++) {
    await new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(undefined)));
    base = `http://127.0.0.1:${/** @type {any} */ (server.address()).port}/`;
    if (await fetch(base).then((r) => r.ok, () => false)) break;
    server.closeAllConnections();
    await new Promise((ok) => server.close(() => ok(undefined)));
  }
  profile = mkdtempSync(join(tmpdir(), "parts-"));
  browser = spawn(BROWSER, ["--headless=new", "--disable-gpu", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
  const portFile = join(profile, "DevToolsActivePort");
  for (let i = 0; i < 200 && !existsSync(portFile); i++) await sleep(100);
  await sleep(100);
  dbg = Number(readFileSync(portFile, "utf8").split("\n")[0]);
  const { Tab } = await import(CDP.href);
  tab = await Tab.open(dbg);
});
after(async () => {
  if (tab) await tab.close(dbg);
  if (browser) { const gone = new Promise((r) => browser.once("exit", r)); browser.kill(); await gone; }
  server?.closeAllConnections(); server?.close();
  if (profile) { await sleep(300); try { rmSync(profile, { recursive: true, force: true }); } catch { /* still held by the browser */ } }
});

/** run `body` (the inside of an async function) on a fresh blank page and return its value */
async function onPage(body) {
  await tab.call("Page.navigate", { url: base });
  for (let i = 0; i < 100; i++) { await sleep(30); try { if ((await tab.eval("location.href + document.readyState")) === base + "complete") break; } catch { /* navigating */ } }
  return tab.eval(`(async () => { const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)]; const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
    const host = (markup = "") => { const d = document.createElement("div"); document.body.append(d); d.append(...new DOMParser().parseFromString(markup, "text/html").body.childNodes); return d; }; ${body} })()`);
}

test("every shared module still imports in a page", { skip }, async () => {
  const names = readdirSync(join(SHARED, "js")).filter((n) => n.endsWith(".mjs") && !n.endsWith(".test.mjs") && !/from "node:/.test(readFileSync(join(SHARED, "js", n), "utf8")));   // the node: ones are tools, not page modules
  const failed = await onPage(`const bad = []; for (const n of ${JSON.stringify(names)}) { try { await import("/shared/js/" + n); } catch (e) { bad.push(n + ": " + e.message); } } return bad;`);
  assert.deepEqual(failed, []);
});

test("loader: one per page, counts steps, freezes the page and lets go", { skip }, async () => {
  const r = await onPage(`const { startLoad, activeLoad } = await import("/shared/js/loader.mjs"); const d = host("<button>x</button>");
    const a = startLoad({ label: "One" }); a.step("Reading", 1, 4, "Hub: items");
    const during = { inert: d.inert, pct: $(".page-loader").getAttribute("aria-valuenow"), text: $(".page-loader__box").textContent };
    const same = startLoad({ label: "Two" }) === a; const count = $$(".page-loader").length; a.done();
    return { during, same, count, gone: !$(".page-loader"), inert: d.inert, active: activeLoad() };`);
  assert.equal(r.during.inert, true);
  assert.equal(r.during.pct, "25");
  assert.match(r.during.text, /One[\s\S]*Reading[\s\S]*Hub: items/);
  assert.deepEqual([r.same, r.count, r.gone, r.inert, r.active], [true, 1, true, false, null]);
});

test("table view: sorted rows, text stays text, filter bar from 8 rows, empty words", { skip }, async () => {
  const r = await onPage(`const { tableView } = await import("/shared/js/table-view.mjs"); const { render } = await import("/shared/js/view.mjs");
    const columns = [{ key: "name", label: "Name" }, { key: "n", label: "N", num: true }];
    const rows = Array.from({ length: 9 }, (_, i) => ({ name: i ? "row" + i : "<img src=x onerror=alert(1)>", n: (i * 5) % 9 }));
    const d = host(); render(tableView({ columns, rows, sort: { key: "n", dir: -1 } }), d);
    const out = { n: $$("tbody td.num").map((c) => c.textContent), sort: $$("th").map((t) => t.getAttribute("aria-sort")), imgs: $$("img").length, filter: !!$(".tt-q"), v: $("tbody td.num").dataset.v };
    const e = host(); render(tableView({ columns, rows: [], empty: "Nothing here" }), e); out.empty = e.textContent.trim();
    const s = host(); render(tableView({ columns, rows: rows.slice(0, 3) }), s); out.small = !!s.querySelector(".tt-q");
    return out;`);
  assert.deepEqual(r.n, ["8", "7", "6", "5", "4", "3", "2", "1", "0"]);
  assert.deepEqual(r.sort, [null, "descending"]);
  assert.deepEqual([r.imgs, r.filter, r.v, r.empty, r.small], [0, true, "8", "Nothing here", false]);
});

test("ui: tabs by click and keys, menus close on Escape, the range control clamps", { skip }, async () => {
  const r = await onPage(`const { initTabs, initMenus, rangeControl, initNavSwitch } = await import("/shared/js/ui.mjs");
    const nav = host('<button class="tab" data-view="a">A</button><button class="tab" data-view="b">B</button>'); const seen = []; initTabs(nav, (v) => seen.push(v));
    const first = nav.children[0].getAttribute("aria-selected"); nav.children[1].click();
    nav.children[1].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    const m = host('<details class="menu" open><summary>m</summary><div class="menu__list"><button>i</button></div></details>'); initMenus(); document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    const got = []; const rc = rangeControl(host(), { id: "r", label: "R", min: 0, max: 10, step: 1, value: 3, unit: "s", onChange: (v) => got.push(v) }); rc.set(99);
    const frame = host('<button id="ns"></button>'); frame.dataset.nav = "top"; initNavSwitch($("#ns"), frame, "parts.nav"); $("#ns").click();
    return { first, seen, open: m.querySelector("details").open, value: rc.value, got, readout: $(".rc__readout").textContent, nav: frame.dataset.nav };`);
  assert.deepEqual(r, { first: "true", seen: ["b", "a"], open: false, value: 10, got: [10], readout: "10 s", nav: "left" });
});

test("dialog: the question resolves with the button, the text box with its value", { skip }, async () => {
  const r = await onPage(`const { ask } = await import("/shared/js/dialog.mjs");
    const yes = ask({ title: "Delete?" }); $("dialog.ask [data-ok]").click();
    const a = await yes; await wait(); const no = ask({ title: "Delete?" }); $("dialog.ask .btn--ghost").click(); const b = await no; await wait();
    const typed = ask({ title: "Name", input: { value: "old" } }); $("dialog.ask input").value = "new"; $("dialog.ask [data-ok]").click(); return [a, b, await typed];`);
  assert.deepEqual(r, [true, false, "new"]);
});

test("suite bar: the storage dialog shows the folders, and says when the server is gone", { skip }, async () => {
  const r = await onPage(`const { storageDialog } = await import("/shared/js/suite-bar.mjs");
    let said = ""; window.alert = (m) => { said = m; }; await storageDialog(null, "");
    window.fetch = async () => new Response(JSON.stringify({ local: "L:/data", serverFolder: "S:/copy", mirror: { enabled: false, root: "" } }), { status: 200 });
    await storageDialog(null, ""); return { said, text: $("dialog.suite-dialog").textContent, open: $("dialog.suite-dialog").open };`);
  assert.equal(r.said, "This app's server did not answer.");
  assert.match(r.text, /L:\/data[\s\S]*S:\/copy/);
  assert.equal(r.open, true);
});

test("shell: builds the layout, the app links, the footer and the collapse button", { skip }, async () => {
  const r = await onPage(`localStorage.clear(); const apps = await (await fetch("/shared/apps.json")).json(); const app = apps.apps.find((a) => (a.suite || "msclassic") === "msclassic");
    const f = host('<header class="topbar"><div class="brand"><div><h1>MSClassic Test</h1></div></div></header><main>content</main>'); f.className = "frame";
    const { initShell } = await import("/shared/js/shell.mjs"); await initShell({ appId: app.id, liveReload: false, cursor: false }); await wait(100);
    const links = $$(".app-link").length; const before = f.dataset.collapsed; $(".nav-toggle").click();
    return { layout: !!$(".frame > .app-layout > .topbar + .app-content > main"), h1: $("h1").textContent, links: links > 1, footer: !!$("#site-footer .footer"), before, after: f.dataset.collapsed, jump: $$(".jump-nav__btn").length };`);
  assert.deepEqual(r, { layout: true, h1: "Test", links: true, footer: true, before: "0", after: "1", jump: 2 });
});

test("a big table draws only a window of rows; the source bar says how old the data is", { skip }, async () => {
  const r = await onPage(`const { tableView } = await import("/shared/js/table-view.mjs"); const { render } = await import("/shared/js/view.mjs"); const { ageInfo } = await import("/shared/js/source-bar.mjs");
    const sheet = new CSSStyleSheet(); sheet.replaceSync(".table-wrap, .table-frame__scroll { max-height: 200px; overflow: auto; }"); document.adoptedStyleSheets = [sheet];
    const d = host(); render(tableView({ columns: [{ key: "n", label: "N", num: true }], rows: Array.from({ length: 1000 }, (_, n) => ({ n })) }), d); await wait(200);
    const at = (min) => ageInfo(new Date(Date.now() - min * 60000).toISOString());
    return { rows: d.querySelectorAll("tbody tr").length, ages: [at(0).text, at(180).text, at(180).level, at(3 * 1440).text, at(3 * 1440).level], none: ageInfo(null) };`);
  assert.ok(r.rows > 0 && r.rows < 200, "rows drawn: " + r.rows);
  assert.deepEqual(r.ages, ["just now", "3 h ago", "aging", "3 days ago", "stale"]);
  assert.deepEqual(r.none, { text: "no data yet", level: "stale" });
});
