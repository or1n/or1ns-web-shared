import test from "node:test";
import assert from "node:assert/strict";
import { appendFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createLog } from "./log.mjs";

test("tail reads back far enough when the filter leaves few lines in the end of a big file", () => {
  const dir = mkdtempSync(join(tmpdir(), "logtail-"));
  try {
    const log = createLog({ dir, name: "t", console: false });
    log.warn("first one");
    const line = JSON.stringify({ t: "x", level: "info", src: "server", msg: "y".repeat(200) }) + "\n";
    appendFileSync(log.file(), line.repeat(3000));   // about 700 KB after the warning
    assert.equal(log.tail({ level: "warn" })[0].msg, "first one");
    assert.equal(log.tail({ n: 5 }).length, 5);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
