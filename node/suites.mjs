// Where each suite listens, from one place: shared/apps.json (`host` and `suites.<name>.port` are the defaults), with the ports the owner chose
// in <user data>/ports.json (written by the tray menu, for example { "msclassic": 8771 }; SUITE_PORTS_FILE names another file for tests).
// SUITE_HOST overrides the host (for example a NAS name later) in addresses and in what the MSClassic hub listens on; the Personal and
// Monoframe servers always listen on 127.0.0.1. Nothing else in the code writes a host or port.
//   import { suiteOrigin } from "../../shared/node/suites.mjs";   suiteOrigin("msclassic")  -> origin of the MSClassic suite
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readLocalRoot } from "./userdir.mjs";

const cfg = JSON.parse(readFileSync(new URL("../apps.json", import.meta.url), "utf8"));

/** The host every suite uses (SUITE_HOST, else apps.json `host`). */
export const suiteHost = () => process.env.SUITE_HOST || cfg.host;

/** A suite's default port from apps.json. */
export function defaultPort(name) {
  const p = cfg.suites?.[name]?.port;
  if (!Number.isInteger(p)) throw new Error(`no port for suite "${name}" in shared/apps.json`);
  return p;
}

const portsFile = () => process.env.SUITE_PORTS_FILE || join(readLocalRoot(), "ports.json");

/** The owner's own ports; a missing or broken file and values outside 1024-65535 are ignored. */
function overrides() {
  try { return JSON.parse(readFileSync(portsFile(), "utf8").replace(/^\uFEFF/, "")) || {}; } catch { return {}; }
}

/** The port a suite uses now: the owner's choice, else the default. */
export function suitePort(name) {
  const def = defaultPort(name), p = overrides()[name];
  return Number.isInteger(p) && p >= 1024 && p <= 65535 ? p : def;
}

/** What the browser is given instead of the two files that name the default ports (paths under /shared/), else null. */
export function sharedPortFile(rel) {
  if (rel !== "apps.json" && rel !== "js/suite-ports.mjs") return null;
  const ports = Object.fromEntries(Object.keys(cfg.suites).map((n) => [n, suitePort(n)]));
  // a suite that borrows apps (suites.<name>.apps) gets its own view of the registry: only those apps, as its own, on its own port
  const own = process.env.SUITE_INSTANCE, borrowed = rel === "apps.json" ? cfg.suites[own]?.apps : null;
  if (!borrowed && Object.entries(ports).every(([n, p]) => p === defaultPort(n))) return null;   // defaults: the file on disk is right
  if (rel !== "apps.json") return `export const SUITE_PORTS = ${JSON.stringify(ports)};\n`;
  const out = structuredClone(cfg);
  if (borrowed) ports[own] = Number(process.env.SUITE_PORT) || ports[own];   // the port this process really listens on
  if (borrowed) out.apps = borrowed.map((id) => out.apps.find((a) => a.id === id) ?? { id, port: out.suites[own].port, url: `http://${cfg.host}:${out.suites[own].port}/${id}/` }).map((a) => ({ ...a, ...cfg.suites[own].own?.[a.id], name: cfg.suites[own].own?.[a.id]?.name ?? a.name, suite: own, title: `${cfg.suites[own].label} ${cfg.suites[own].own?.[a.id]?.name ?? a.name}`, url: a.url.replace(`:${a.port}/`, `:${ports[own]}/`), port: ports[own] }));
  for (const n of Object.keys(out.suites)) out.suites[n].port = ports[n];
  for (const a of out.apps) if (ports[a.suite]) { a.url = a.url.replace(`:${a.port}/`, `:${ports[a.suite]}/`); a.port = ports[a.suite]; }
  return JSON.stringify(out);
}

/** "http://<host>:<port>" for a suite. */
export const suiteOrigin = (name) => `http://${suiteHost()}:${suitePort(name)}`;

/** Every origin a browser may use for a suite: the host plus apps.json `hostAliases` (for example "localhost"). */
export const suiteOrigins = (name) => [suiteHost(), ...(cfg.hostAliases || [])].map((h) => `http://${h}:${suitePort(name)}`);
