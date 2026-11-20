// Visible progress for any long job: one line per step with the time, [n/N] and the percentage, the percentage in the
// window title, and every line appended to a log file so the job can be checked later. Node built-ins only.
//
//   const p = progress({ name: "Steam details", total: ids.length, logFile });
//   p.step("V Rising: description read");   // [12:01:05] [3/6]  50%  V Rising: description read
//   p.line("a note");                       // [12:01:06]           a note
//   await p.done("read 6 games");           // [12:01:09] 100%  done: read 6 games   (waits 10 s in its own window)
import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { stampOf } from "./files.mjs";

/** data/logs/<YYYY.MM.DD.HH.MM.SS>-<name>.log, so logs sort in time order. */
export const logPath = (dataDir, name) => join(dataDir, "logs", `${stampOf()}-${name}.log`);

const C = { reset: "\x1b[0m", dim: "\x1b[90m", cyan: "\x1b[36m", green: "\x1b[32m", red: "\x1b[31m", yellow: "\x1b[33m" };
const time = () => new Date().toTimeString().slice(0, 8);

export function progress({ name, total = 0, logFile = "", ownWindow = process.env.APP_WINDOW === "1" }) {
  let n = 0;
  let max = total;
  const started = Date.now();
  if (logFile) mkdirSync(dirname(logFile), { recursive: true });
  const write = (text, color = "") => {
    const line = `[${time()}] ${text}`;
    process.stdout.write(`${color}${line}${C.reset}\n`);
    if (logFile) { try { appendFileSync(logFile, line + "\n", "utf8"); } catch { /* log is optional */ } }
  };
  const pct = () => (max ? Math.round((100 * n) / max) : 0);
  const title = () => { try { process.title = `${name} ${pct()}%`; } catch { /* not every host allows it */ } };
  write(`${name}: started${max ? `, ${max} item(s)` : ""}${logFile ? `. Log: ${logFile}` : ""}`, C.cyan);
  title();
  return {
    setTotal(t) { max = t; title(); },
    /** One finished item. */
    step(text, { warn = false } = {}) {
      n++;
      const eta = n > 1 && max ? Math.round(((Date.now() - started) / n) * (max - n) / 1000) : null;
      write(`[${n}/${max || "?"}] ${String(pct()).padStart(3)}%  ${text}${eta != null && n < max ? `  (about ${eta} s left)` : ""}`, warn ? C.yellow : "");
      title();
    },
    line(text, { error = false } = {}) { write(`          ${text}`, error ? C.red : C.dim); },
    /** The end: a summary line; in its own window, wait so it can be read before the window closes. */
    async done(text) {
      n = max;
      write(`100%  done in ${Math.round((Date.now() - started) / 1000)} s: ${text}`, C.green);
      try { process.title = `${name} done`; } catch { /* ignore */ }
      if (ownWindow) {
        write("This window closes in 10 seconds.", C.dim);
        await new Promise((ok) => setTimeout(ok, 10000));
      }
    },
  };
}
