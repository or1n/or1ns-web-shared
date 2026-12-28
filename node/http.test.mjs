import { test } from "node:test";
import assert from "node:assert/strict";
import { writeRefusal, localOrigin, cachedFile } from "./http.mjs";
import { mkdtempSync, writeFileSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as pjoin } from "node:path";
const r = (method, headers = {}) => ({ method, headers });
test("reads are always allowed", () => assert.equal(writeRefusal(r("GET", { origin: "https://evil.example" })), ""));
test("a write from another site is refused", () => assert.match(writeRefusal(r("POST", { origin: "https://evil.example" })), /refused/));
test("a write from an app on this PC is allowed", () => assert.equal(writeRefusal(r("POST", { origin: "http://127.0.0.1:8780" })), ""));
test("a sandboxed or cross-site write without origin is refused", () => { assert.match(writeRefusal(r("POST", { origin: "null" })), /sandboxed/); assert.match(writeRefusal(r("POST", { "sec-fetch-site": "cross-site" })), /cross-site/); });
test("scripts on this PC (no browser headers) may write", () => assert.equal(writeRefusal(r("POST")), ""));
test("local origins", () => { assert.ok(localOrigin("http://localhost:3000")); assert.equal(localOrigin("http://127.0.0.1.evil.com"), null); });

test("error answers are problem+json with a request id and no stack", async () => {
  const { problem } = await import("./http.mjs");
  const req = {}, res = { headersSent: false, setHeader() {} };
  const p = problem(req, res, 500, { error: "Something went wrong" }, "application/json; charset=utf-8");
  assert.match(p.type, /problem\+json/);
  assert.equal(p.body.status, 500);
  assert.equal(p.body.title, "Internal Server Error");
  assert.equal(p.body.error, "Something went wrong");
  assert.match(p.body.request_id, /^[0-9a-f-]{36}$/);
  assert.equal(problem(req, res, 404, "<p>x</p>", "text/html").type, "text/html");
});

// G5: one CSP source (guard config), no second copy
{ const { SECURITY_HEADERS } = await import("./http.mjs"); const { config } = await import("./guard.mjs"); assert.equal(SECURITY_HEADERS["Content-Security-Policy"], config.csp); }

test("cachedFile reads once, and again only when the file changes", async () => {
  const f = pjoin(mkdtempSync(pjoin(tmpdir(), "cf-")), "a.js");
  writeFileSync(f, "one");
  const a = await cachedFile(f), b = await cachedFile(f);
  assert.equal(a, b, "same entry while the file is unchanged");
  writeFileSync(f, "two!"); utimesSync(f, new Date(), new Date(Date.now() + 5000));
  const c = await cachedFile(f);
  assert.notEqual(c, a); assert.equal(c.body.toString(), "two!"); assert.notEqual(c.tag, a.tag);
});

import { createServer as _mk } from "node:http";
import { send as _sd, sendFast as _sf, servable as _sv, TYPES as _T } from "./http.mjs";
/** Listens on a free port that fetch accepts: the system can hand out one on fetch's blocked list ("bad port"). */
async function listenFetchable(srv) {
  for (;;) {
    await new Promise((r) => srv.listen(0, "127.0.0.1", r));
    const base = `http://127.0.0.1:${srv.address().port}`;
    try { await (await fetch(base)).arrayBuffer(); return base; }
    catch (e) {
      await new Promise((r) => srv.close(r));
      if (e.cause?.message !== "bad port") throw e;
    }
  }
}

test("HTML answers carry the Speculation-Rules header; the rules file is servable with its own type", async () => {
  const srv = _mk((req, res) => _sf(req, res, 200, { "Content-Type": req.url === "/h" ? "text/html; charset=utf-8" : "application/json" }, "{}"));
  const b = await listenFetchable(srv);
  try {
    assert.equal((await fetch(b + "/h")).headers.get("speculation-rules"), '"/shared/design/speculation.specrules"');
    assert.equal((await fetch(b + "/j")).headers.get("speculation-rules"), null);
  } finally { srv.close(); }
  assert.ok(_sv("design/speculation.specrules")); assert.equal(_T[".specrules"], "application/speculationrules+json");
});

test("plain send() of an HTML file also carries the Speculation-Rules header", async () => {
  const srv = _mk((req, res) => _sd(res, 200, "<p>x</p>", req.url === "/h" ? "text/html; charset=utf-8" : "text/css"));
  const b = await listenFetchable(srv);
  try {
    assert.equal((await fetch(b + "/h")).headers.get("speculation-rules"), '"/shared/design/speculation.specrules"');
    assert.equal((await fetch(b + "/c")).headers.get("speculation-rules"), null);
  } finally { srv.close(); }
});
