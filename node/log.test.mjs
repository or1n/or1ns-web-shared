import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createLog, redact } from "./log.mjs";

test("redact blanks secret keys and secret query values", () => {
  const r = redact({ token: "abc", nested: { password: "x", ok: 1 }, url: "/api/x?token=abc&page=2" });
  assert.equal(r.token, "[redacted]");
  assert.equal(r.nested.password, "[redacted]");
  assert.equal(r.nested.ok, 1);
  assert.equal(r.url, "/api/x?token=[redacted]&page=2");
});

test("every line has the schema fields and no secrets", () => {
  const dir = mkdtempSync(join(tmpdir(), "log-"));
  try {
    const log = createLog({ dir, name: "t", service: "hub", version: "1.2.3", console: false });
    log.info("GET /a?key=zzz 200", { src: "http", request_id: "r1", route: "/a", status: 200, duration_ms: 3, cookie: "c" });
    const line = JSON.parse(readFileSync(log.file(), "utf8").trim());
    for (const k of ["t", "level", "service", "version", "src", "msg", "request_id", "route", "status", "duration_ms"]) assert.ok(k in line, k);
    assert.equal(line.cookie, "[redacted]");
    assert.ok(!line.msg.includes("zzz"));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("a calendar feed token in the path is blanked", () => {
  assert.equal(redact("GET /api/feed/abcdefghij_klmnopqrst-uv.ics 200"), "GET /api/feed/[redacted].ics 200");
  assert.equal(redact({ route: "/planner/api/feed/abcdefghijklmnopqrstuv.ics" }).route, "/planner/api/feed/[redacted].ics");
});
