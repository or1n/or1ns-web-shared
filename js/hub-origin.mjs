// The one place that says where the MSClassic hub is, for every page of every suite (roadmap G6).
// Order: a <meta name="hub-origin" content="https://hub.example"> on the page (a domain or reverse proxy later), else the hub's own
// port on this page's machine name (127.0.0.1, localhost, *.localhost or a NAS name). The port must equal shared/apps.json suites.msclassic.port;
// shared/js/hub-origin.test.mjs checks that, so changing the port in apps.json fails the test until this is updated.
/** The first path part of every page the MSClassic suite (the hub's own port) serves; a page under one of them reaches the hub with a relative address on any port (a container maps 8770 to another host port). */
export const HUB_PATHS = ["hub", "sin-builder", "scroll-lab", "nx-portfolio", "compass", "potions"];
export const HUB_PORT = 8770;

/** @param {{ protocol: string, hostname: string, port: string } | undefined} loc @param {string} [override] */
export function hubOrigin(loc, override = "") {
  if (override) return override.replace(/\/+$/, "");
  return loc ? `${loc.protocol}//${loc.hostname}:${HUB_PORT}` : "";
}

/** True when this page is served by the hub itself, so a relative address reaches it. @param {{ protocol: string, hostname: string, port: string, host?: string, pathname?: string } | undefined} loc */
export const onHub = (loc, override = "") => !!loc && (override ? `${loc.protocol}//${loc.host ?? loc.hostname}` === hubOrigin(loc, override) : loc.port === String(HUB_PORT) || HUB_PATHS.includes(String(loc.pathname || "").split("/")[1]));

const meta = typeof document !== "undefined" ? document.querySelector('meta[name="hub-origin"]')?.getAttribute("content") || "" : "";
const here = typeof location !== "undefined" ? location : undefined;
export const HUB_ORIGIN = hubOrigin(here, meta);
export const ON_HUB = onHub(here, meta);
