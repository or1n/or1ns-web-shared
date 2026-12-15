import { test } from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { createRouteTable, openApi } from "./route-table.mjs";
import { s, check } from "./schema.mjs";

const req = (method, text = "") => Object.assign(Readable.from(text ? [Buffer.from(text)] : []), { method, headers: {} });
const mk = () => { const out = []; return { out, send: (_q, _r, status, body) => out.push([status, body]) }; };

test("matches method and path, passes params, answers 404-style false when nothing matches", async () => {
  const t = createRouteTable().add({ method: "GET", path: "/api/x/:id", summary: "one x", handler: (_q, _r, c) => c.send(_q, _r, 200, { id: c.params.id }) });
  const m = mk();
  assert.equal(await t.dispatch(req("GET"), {}, "/api/x/42", m), true); assert.deepEqual(m.out[0], [200, { id: "42" }]);
  assert.equal(await t.dispatch(req("POST"), {}, "/api/x/42", m), false, "wrong method");
  assert.equal(await t.dispatch(req("GET"), {}, "/api/y", m), false);
});

test("write bodies: size limit 413, bad JSON 400, wrong shape 400, good body reaches the handler", async () => {
  const t = createRouteTable().add({ method: "POST", path: "/api/w", summary: "w", limit: 20, body: s.object({ n: s.int({ min: 1, max: 9 }) }), handler: (_q, _r, c) => c.send(_q, _r, 200, c.body) });
  let m = mk(); await t.dispatch(req("POST", JSON.stringify({ n: 1, pad: "x".repeat(50) })), {}, "/api/w", m); assert.equal(m.out[0][0], 413);
  m = mk(); await t.dispatch(req("POST", "{nope"), {}, "/api/w", m); assert.equal(m.out[0][0], 400);
  m = mk(); await t.dispatch(req("POST", '{"n":99}'), {}, "/api/w", m); assert.equal(m.out[0][0], 400);
  m = mk(); await t.dispatch(req("POST", '{"n":3}'), {}, "/api/w", m); assert.deepEqual(m.out[0], [200, { n: 3 }]);
  assert.ok(check(s.object({ n: s.int() }), { n: 1 }).ok);
});

test("openApi lists every route with params and the body limit", () => {
  const t = createRouteTable().add({ method: "GET", path: "/api/x/:id", summary: "one x", handler() {} }).add({ method: "POST", path: "/api/w", summary: "w", limit: 99, body: s.any(), handler() {} });
  const doc = openApi({ title: "t", version: "1" }, [t]);
  assert.equal(doc.openapi, "3.1.0");
  assert.equal(doc.paths["/api/x/{id}"].get.parameters[0].name, "id");
  assert.equal(doc.paths["/api/w"].post["x-max-body-bytes"], 99);
});

test("a part can carry its own pattern, and other text is matched literally", async () => {
  const t = createRouteTable().add({ method: "GET", path: "/api/i/:id(\\d+|by)", summary: "i", handler: (q, r, c) => c.send(q, r, 200, c.params.id) });
  const m = mk();
  assert.equal(await t.dispatch(req("GET"), {}, "/api/i/42", m), true);
  assert.equal(await t.dispatch(req("GET"), {}, "/api/i/by", m), true);
  assert.equal(await t.dispatch(req("GET"), {}, "/api/i/relink", m), false, "outside the pattern");
  assert.equal(await t.dispatch(req("GET"), {}, "/apiXi/42", m), false, "dots and slashes are literal");
});
