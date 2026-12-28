import test from "node:test";
import assert from "node:assert/strict";
import { localUrl, pdfView } from "./pdf-view.mjs";

test("only addresses on this site are used", () => {
  assert.equal(localUrl("api/projects/a/files/x.pdf?profile=main"), "api/projects/a/files/x.pdf?profile=main");
  assert.equal(localUrl("/workshop/x.pdf"), "/workshop/x.pdf");
  for (const bad of ["https://elsewhere.example/x.pdf", "javascript:alert(1)", "//elsewhere.example/x.pdf", "data:text/html,x"]) assert.equal(localUrl(bad), "");
  assert.ok(pdfView({ files: [], current: 0, onPick: () => {} }));
});
