// One log for a whole suite (server and browsers), as JSON lines we can read and search:
//   <logDir>/<name>-YYYY-MM-DD.jsonl   one object per line: { t, level, src, msg, ...details }
// level: debug | info | warn | error.  src: "server", "http" (each request), "browser" (sent by pages), or an app name.
// A day file stops growing at `maxDayBytes` (env LOG_MAX_DAY_BYTES, default 20 MiB): one last line says so, the next day starts empty.
// Files older than `keepDays` are removed when the log starts. Uncaught errors and rejected promises are logged too.
//
//   const log = createLog({ dir, name: "msclassic" });  log.info("started", { port });  log.error("scan failed", { err });
//   log.tail({ n: 200, level: "warn" })  -> the newest lines (for /api/log and for reading by hand)
import { appendFileSync, mkdirSync, readdirSync, openSync, readSync, closeSync, statSync, unlinkSync } from "node:fs";
import { join } from "node:path";

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const day = (d = new Date()) => d.toISOString().slice(0, 10);

/** The last `bytes` of a file as whole lines (the first, cut line is dropped); { text, whole } where whole = the file was read from its start. */
function readEnd(file, bytes) {
  let size = 0; try { size = statSync(file).size; } catch { return { text: "", whole: true }; }
  const n = Math.min(size, bytes), buf = Buffer.alloc(n), fd = openSync(file, "r");
  try { readSync(fd, buf, 0, n, size - n); } finally { closeSync(fd); }
  const text = buf.toString("utf8");
  return n >= size ? { text, whole: true } : { text: text.slice(text.indexOf("\n") + 1), whole: false };
}

/** Turns an Error (or anything) into plain data that JSON can hold. */
export function errorData(e) {
  if (e instanceof Error) return { name: e.name, message: e.message, stack: String(e.stack || "").split("\n").slice(0, 12).join("\n") };
  return { message: String(e) };
}

// Secrets never reach a log file: these keys are blanked, and the same names in a URL query are too (B4).
const SECRET_KEY = /pass(word)?|secret|token|api[-_]?key|authorization|cookie|session/i;
const SECRET_QUERY = /([?&](?:pass(?:word)?|secret|token|api[-_]?key|key|session)=)[^&#\s]*/gi;
// the planner's calendar feed link carries its secret in the path, not in the query (H2)
const SECRET_PATH = /(\/api\/feed\/)[^/?#\s.]+/gi;
/** A copy of `v` with secret fields, feed link tokens and secret URL query values replaced by "[redacted]". */
export function redact(v, depth = 0) {
  if (typeof v === "string") return v.replace(SECRET_QUERY, "$1[redacted]").replace(SECRET_PATH, "$1[redacted]");
  if (!v || typeof v !== "object" || depth > 4) return v;
  if (Array.isArray(v)) return v.map((x) => redact(x, depth + 1));
  const out = {};
  for (const [k, x] of Object.entries(v)) out[k] = SECRET_KEY.test(k) ? "[redacted]" : redact(x, depth + 1);
  return out;
}

// Every line: { t, level, service, version, src, msg, ...details }; requests add request_id, method, route, status, duration_ms.
export function createLog({ dir, name, service = name, version = "", keepDays = 30, level = process.env.LOG_LEVEL || "info", console: toConsole = true, catchProcess = false, maxDayBytes = Number(process.env.LOG_MAX_DAY_BYTES) || 20 * 1024 * 1024 }) {
  mkdirSync(dir, { recursive: true });
  const min = LEVELS[level] ?? 20;
  try {
    const cut = Date.now() - keepDays * 864e5;
    for (const f of readdirSync(dir)) if (f.startsWith(name + "-") && f.endsWith(".jsonl") && statSync(join(dir, f)).mtimeMs < cut) unlinkSync(join(dir, f));
  } catch { /* old logs stay */ }
  const file = () => join(dir, `${name}-${day()}.jsonl`);

  let full = "";   // the day file that already got its "log full" line
  /** Appends one line unless today's file would pass the cap (a flood of requests must not fill the disk). */
  function append(line) {
    const f = file(), text = JSON.stringify(line) + "\n";
    let size = 0; try { size = statSync(f).size; } catch { /* first line of the day */ }
    if (size + Buffer.byteLength(text) <= maxDayBytes) return appendFileSync(f, text);
    if (full === f) return;
    full = f;
    appendFileSync(f, JSON.stringify({ t: line.t, level: "warn", service, src: "server", msg: `log full: ${maxDayBytes} bytes reached, the rest of today is not written` }) + "\n");
  }

  /** @param {string} lvl @param {unknown} msg @param {Record<string, any>} [details] */
  function write(lvl, msg, details = {}) {
    if ((LEVELS[lvl] ?? 20) < min) return;
    const d = { ...details };
    for (const k of Object.keys(d)) if (d[k] instanceof Error) d[k] = errorData(d[k]);
    const line = { ...redact(d), t: new Date().toISOString(), level: lvl, service, ...(version ? { version } : {}), src: d.src || "server", msg: redact(String(msg).slice(0, 4000)) };
    try { append(line); } catch { /* disk full: keep running */ }
    if (toConsole && lvl !== "debug" && line.src !== "http") (lvl === "error" ? console.error : lvl === "warn" ? console.warn : console.log)(`[${line.t.slice(11, 19)}] ${lvl.toUpperCase()} ${line.src}: ${line.msg}`);
  }
  const log = {
    file, dir, name,
    debug: (m, d) => write("debug", m, d), info: (m, d) => write("info", m, d), warn: (m, d) => write("warn", m, d), error: (m, d) => write("error", m, d),
    /** The newest lines of today and yesterday, filtered. Only the end of a day file is read, more of it when the filter leaves too few. */
    tail({ n = 200, level: atLeast = "debug", src = null, q = null } = {}) {
      const floor = LEVELS[atLeast] ?? 10, want = Math.max(1, Math.min(5000, n)), needle = q ? String(q).toLowerCase() : "";
      const match = (f) => {
        for (let bytes = 256 * 1024; ; bytes *= 8) {
          let part; try { part = readEnd(f, bytes); } catch { return []; }
          const found = [];
          for (const s of part.text.split("\n")) {
            if (!s) continue;
            let o; try { o = JSON.parse(s); } catch { continue; }
            if ((LEVELS[o.level] ?? 0) < floor || (src && o.src !== src) || (needle && !s.toLowerCase().includes(needle))) continue;
            found.push(o);
          }
          if (part.whole || found.length >= want) return found;
        }
      };
      const today = match(file()), older = today.length >= want ? [] : match(join(dir, `${name}-${day(new Date(Date.now() - 864e5))}.jsonl`));
      return [...older, ...today].slice(-want);
    },
  };
  if (catchProcess) {
    // an uncaught exception leaves the program in an unknown state: write it down, then stop (the tray starts it again)
    process.on("uncaughtException", (e) => { log.error("uncaught exception, stopping", { err: e }); process.exit(1); });
    process.on("unhandledRejection", (e) => log.error("unhandled promise rejection", { err: e instanceof Error ? e : new Error(String(e)) }));
  }
  return log;
}
