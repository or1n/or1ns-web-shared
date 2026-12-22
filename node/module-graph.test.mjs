import { normalize } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { importSpecs, moduleGraph, makeResolver } from "./module-graph.mjs";
test("importSpecs finds static imports and re-exports, not dynamic import()", () => {
  const s = `import a from "./a.mjs";\nimport { b,\n c } from '/shared/js/b.mjs';\nimport "./side.mjs";\nexport * from "./re.mjs";\nconst x = await import("./lazy.mjs");`;
  assert.deepEqual(importSpecs(s), ["./a.mjs", "/shared/js/b.mjs", "./side.mjs", "./re.mjs"]);
});
test("moduleGraph is breadth first, skips cycles, reports depth", async () => {
  const files = { "/r/m.mjs": `import "./a.mjs"; import "/shared/js/s.mjs";`, "/r/a.mjs": `import "./b.mjs";`, "/r/b.mjs": `import "./m.mjs";`, "/sh/js/s.mjs": `` };
  const g = await moduleGraph([normalize("/r/m.mjs")], { read: async (f) => files[f.replace(/\\/g, "/")] ?? null, resolve: makeResolver("/sh") });
  assert.deepEqual(g.files, ["/r/a.mjs", "/sh/js/s.mjs", "/r/b.mjs"].map((p) => p.replace(/\//g, process.platform === "win32" ? "\\" : "/")));
  assert.equal(g.depth, 2);
});
