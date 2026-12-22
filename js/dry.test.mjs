import { test } from "node:test";
import assert from "node:assert/strict";
import { installDry, isDry } from "./dry.mjs";

const env = (search) => {
  const log = [];
  class Storage { setItem(k) { log.push("set " + k); } removeItem(k) { log.push("remove " + k); } clear() { log.push("clear"); } }
  return { log, location: { search }, Storage, fetch: async (u, o) => { log.push(`${o?.method ?? "GET"} ${u}`); return new Response("1"); } };
};

test("without ?dry nothing is changed", async () => {
  const e = env("?x=1"), f = e.fetch;
  assert.equal(installDry(e), false); assert.equal(e.fetch, f); assert.equal(isDry("?dry"), true);
});
test("with ?dry reads pass and writes are dropped", async () => {
  const e = env("?dry"); assert.equal(installDry(e), true);
  const s = new e.Storage(); s.setItem("a"); s.removeItem("a"); s.clear();
  await e.fetch("/a"); const r = await e.fetch("/b", { method: "post" });
  assert.deepEqual(await r.json(), {}); assert.deepEqual(e.log, ["GET /a"]);
});
