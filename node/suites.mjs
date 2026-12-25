// Where each suite listens, from one place: shared/apps.json (`host` and `suites.<name>.port`).
// SUITE_HOST overrides the host (for example a NAS name later) in addresses and in what the MSClassic hub listens on; the Personal and
// Monoframe servers always listen on 127.0.0.1. Nothing else in the code writes a host or port.
//   import { suiteOrigin } from "../../shared/node/suites.mjs";   suiteOrigin("msclassic")  -> origin of the MSClassic suite
import { readFileSync } from "node:fs";

const cfg = JSON.parse(readFileSync(new URL("../apps.json", import.meta.url), "utf8"));

/** The host every suite uses (SUITE_HOST, else apps.json `host`). */
export const suiteHost = () => process.env.SUITE_HOST || cfg.host;

/** A suite's port from apps.json. */
export function suitePort(name) {
  const p = cfg.suites?.[name]?.port;
  if (!Number.isInteger(p)) throw new Error(`no port for suite "${name}" in shared/apps.json`);
  return p;
}

/** "http://<host>:<port>" for a suite. */
export const suiteOrigin = (name) => `http://${suiteHost()}:${suitePort(name)}`;

/** Every origin a browser may use for a suite: the host plus apps.json `hostAliases` (for example "localhost"). */
export const suiteOrigins = (name) => [suiteHost(), ...(cfg.hostAliases || [])].map((h) => `http://${h}:${suitePort(name)}`);
