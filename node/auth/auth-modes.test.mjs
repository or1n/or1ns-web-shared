// T12: AUTH_MODE wiring per suite (off by default) and persistent sessions. The four cases:
// 1 off by default, 2 per-suite env wins over the global one, 3 a bad word stops the start, 4 sessions survive a restart but expired, revoked or forged ones do not.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { authMode, authFromConfig, createSessionStore } from "./index.mjs";

test("1. off by default: no config, no env, nothing changes", () => {
  assert.equal(authMode(undefined, "msclassic", {}), "none-loopback");
  assert.equal(authFromConfig(undefined, { suite: "msclassic", env: {} }), null);
  assert.equal(authFromConfig({ auth: { mode: "none" } }, { suite: "personal", env: {} }), null);
});

test("2. the per-suite variable beats AUTH_MODE, which beats the config file", () => {
  const cfg = { auth: { mode: "none-loopback" } };
  assert.equal(authMode(cfg, "monoframe", { AUTH_MODE: "login" }), "login");
  assert.equal(authMode(cfg, "monoframe", { AUTH_MODE: "login", MONOFRAME_AUTH_MODE: "none" }), "none-loopback");
  assert.equal(authMode({ auth: { mode: "login" } }, "personal", {}), "login");
  assert.throws(() => authFromConfig(cfg, { suite: "personal", env: { PERSONAL_AUTH_MODE: "login" } }), /oidc/);
});

test("3. an unknown mode fails closed instead of opening the suite", () => {
  assert.throws(() => authMode({}, "x", { AUTH_MODE: "token" }), /unknown AUTH_MODE/);
  assert.throws(() => authFromConfig({}, { suite: "x", env: { AUTH_MODE: "lgoin" } }), /unknown AUTH_MODE/);
});

test("4. persistent sessions: survive a restart as hashes; expired, revoked and forged tokens do not", () => {
  const file = join(mkdtempSync(join(tmpdir(), "sess-")), "sessions.json");
  let t = 1000; const opt = { file, idleMs: 100, absoluteMs: 10000, now: () => t };
  const a = createSessionStore(opt), keep = a.create({ id: "u1" }), gone = a.create({ id: "u2" }), old = a.create({ id: "u3" });
  a.revoke(gone.token);
  assert.ok(!readFileSync(file, "utf8").includes(keep.token), "the file holds a hash, never the token");
  const b = createSessionStore(opt);   // restart
  assert.equal(b.get(keep.token)?.user.id, "u1", "still logged in after a restart");
  assert.equal(b.get(keep.token).csrf, keep.csrf);
  assert.equal(b.get(gone.token), null, "revoked stays revoked");
  assert.equal(b.get("forged"), null);
  t = 5000; const c = createSessionStore(opt);
  assert.equal(c.get(keep.token), null, "idle timeout counts across a restart");
  assert.equal(c.get(old.token), null);
  assert.equal(c.size(), 0, "expired sessions are not loaded");
});
