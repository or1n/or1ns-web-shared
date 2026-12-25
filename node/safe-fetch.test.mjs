import test from "node:test";
import assert from "node:assert/strict";
import { safeFetch, isPrivateIp, resetBudgets } from "./safe-fetch.mjs";

const pub = async () => ["93.184.216.34"];
const res = (status, body = "ok", headers = {}) => new Response(body, { status, headers });

test("private and loopback addresses are recognised", () => {
  for (const ip of ["127.0.0.1", "10.1.2.3", "192.168.0.5", "172.16.0.1", "169.254.1.1", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "0.0.0.0", "::ffff:7f00:1", "0:0:0:0:0:ffff:c0a8:5", "::127.0.0.1", "64:ff9b::a01:203"]) assert.ok(isPrivateIp(ip), ip);
  for (const ip of ["93.184.216.34", "8.8.8.8", "2606:4700::1"]) assert.ok(!isPrivateIp(ip), ip);
});
test("host outside the allow-list is refused", async () => {
  await assert.rejects(safeFetch("https://evil.example/x", { allow: ["a.com"], resolve: pub, fetchImpl: async () => res(200) }), /allow-list/);
});
test("host that resolves to a private address is refused", async () => {
  await assert.rejects(safeFetch("https://a.com/", { allow: ["a.com"], resolve: async () => ["127.0.0.1"], fetchImpl: async () => res(200) }), /private/);
});
test("plain http is refused", async () => {
  await assert.rejects(safeFetch("http://a.com/", { allow: ["a.com"], resolve: pub, fetchImpl: async () => res(200) }), /protocol/);
});
test("same-host redirect is followed, cross-host is refused", async () => {
  resetBudgets();
  let n = 0;
  const f = async () => (n++ === 0 ? res(302, "", { location: "/b" }) : res(200, "done"));
  assert.equal((await safeFetch("https://a.com/a", { allow: ["a.com"], resolve: pub, fetchImpl: f })).text(), "done");
  await assert.rejects(safeFetch("https://a.com/a", { allow: ["a.com"], resolve: pub, fetchImpl: async () => res(302, "", { location: "https://b.com/" }) }), /another host/);
});
test("size cap and request budget", async () => {
  resetBudgets();
  await assert.rejects(safeFetch("https://a.com/", { allow: ["a.com"], resolve: pub, maxBytes: 5, fetchImpl: async () => res(200, "0123456789") }), /cap/);
  resetBudgets();
  const o = { allow: ["a.com"], resolve: pub, maxPerMinute: 2, fetchImpl: async () => res(200) };
  await safeFetch("https://a.com/", o); await safeFetch("https://a.com/", o);
  await assert.rejects(safeFetch("https://a.com/", o), /budget/);
});
