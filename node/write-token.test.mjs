import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeToken, tokenRefusal } from "./write-token.mjs";

const dir = mkdtempSync(join(tmpdir(), "wt-")), file = join(dir, "sub", "write-token");
const t = writeToken(file);
assert.match(t, /^[0-9a-f]{64}$/);
assert.equal(readFileSync(file, "utf8").trim(), t);
assert.equal(writeToken(file), t, "the same token is read back, not remade");

const r = (method, headers = {}) => ({ method, headers });
assert.equal(tokenRefusal(r("GET"), "/api/shutdown", t), "");
assert.ok(tokenRefusal(r("POST"), "/api/shutdown", t));
assert.ok(tokenRefusal(r("POST", { "x-msc-token": "x".repeat(64) }), "/api/shutdown", t));
assert.equal(tokenRefusal(r("POST", { "x-msc-token": t }), "/api/shutdown", t), "");
assert.equal(tokenRefusal(r("POST", { origin: "http://localhost:8770" }), "/api/shutdown", t), "", "a page is judged by writeRefusal");
assert.equal(tokenRefusal(r("POST"), "/api/items/scan", t), "", "other routes are not token routes");
assert.ok(tokenRefusal(r("POST"), "/api/feedback", t));
for (const p of ["/api/mwatch/press", "/api/mwatch/command", "/api/mwatch/arm", "/api/mwatch/sendkey", "/api/buffwatch/sendkey", "/api/overlay/alert"]) { assert.ok(tokenRefusal(r("POST"), p, t), p); assert.equal(tokenRefusal(r("POST", { "x-msc-token": t }), p, t), ""); assert.equal(tokenRefusal(r("POST", { origin: "http://localhost:8770" }), p, t), "", "the page itself is judged by writeRefusal"); }
console.log("write-token tests passed");
