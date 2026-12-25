// Safe outbound fetch for server code (UI-RULES section 6, 8): host allow-list, no private or loopback addresses,
// no cross-host redirects, size and time caps, and a per-host request budget.
//
//   import { safeFetch } from "../../../shared/node/safe-fetch.mjs";
//   const r = await safeFetch("https://classicrank.com/fashion", { allow: ["classicrank.com"], maxBytes: 2e6 });
//   r.status, r.headers, r.text(), r.json()   // body already read and capped
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/** True for loopback, private, link-local, unique-local and unspecified addresses (v4 and v6). @param {string} ip */
export function isPrivateIp(ip) {
  const v = String(ip).toLowerCase().replace(/^\[|\]$/g, "");
  if (isIP(v) === 4) {
    const [a, b] = v.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  if (isIP(v) === 6) {
    let c; try { c = new URL(`http://[${v}]/`).hostname.slice(1, -1); } catch { return true; } // one canonical spelling; a zone id refuses
    if (c === "::" || c === "::1") return true;
    // an IPv4 address carried inside IPv6 (mapped, compatible or NAT64), written in hex after canonicalising
    const m = /^(?:::ffff:|::|64:ff9b::)([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(c);
    if (m) { const h = parseInt(m[1], 16), l = parseInt(m[2], 16); return isPrivateIp(`${h >> 8}.${h & 255}.${l >> 8}.${l & 255}`); }
    return /^f[cd]/.test(c) || /^fe[89ab]/.test(c) || c.startsWith("ff");
  }
  return true; // not an address: refuse
}

const budgets = new Map(); // host -> timestamps of recent requests

/**
 * @param {string} url
 * @param {{ allow: string[], allowPrivate?: boolean, maxBytes?: number, timeoutMs?: number, maxPerMinute?: number,
 *   headers?: Record<string,string>, method?: string, body?: string, resolve?: (host:string)=>Promise<string[]>, fetchImpl?: typeof fetch }} o
 */
export async function safeFetch(url, o, hops = 0) {
  const { allow, allowPrivate = false, maxBytes = 2_000_000, timeoutMs = 20000, maxPerMinute = 30, resolve, fetchImpl = fetch } = o;
  const u = new URL(url);
  if (u.protocol !== "https:" && !(allowPrivate && u.protocol === "http:")) throw new Error(`safeFetch: protocol ${u.protocol} refused`);
  const host = u.hostname.toLowerCase();
  if (!allow.some((h) => host === h || host.endsWith("." + h))) throw new Error(`safeFetch: host ${host} is not on the allow-list`);
  if (!allowPrivate) {
    const ips = isIP(host) ? [host] : await (resolve ? resolve(host) : lookup(host, { all: true }).then((a) => a.map((x) => x.address)));
    if (!ips.length || ips.some(isPrivateIp)) throw new Error(`safeFetch: ${host} resolves to a private or loopback address`);
  }
  const now = Date.now(), hits = (budgets.get(host) || []).filter((t) => now - t < 60000);
  if (hits.length >= maxPerMinute) throw new Error(`safeFetch: request budget for ${host} used up (${maxPerMinute}/min)`);
  hits.push(now); budgets.set(host, hits);

  const r = await fetchImpl(u, { method: o.method, body: o.body, headers: o.headers, redirect: "manual", signal: AbortSignal.timeout(timeoutMs) });
  if (r.status >= 300 && r.status < 400) {
    const loc = r.headers.get("location");
    const next = loc ? new URL(loc, u) : null;
    if (!next || next.hostname.toLowerCase() !== host) throw new Error(`safeFetch: redirect to another host refused`);
    if (hops >= 5) throw new Error("safeFetch: too many redirects");
    return safeFetch(next.href, { ...o, maxPerMinute }, hops + 1);
  }
  const len = Number(r.headers.get("content-length") || 0);
  if (len > maxBytes) throw new Error(`safeFetch: response of ${len} bytes is over the ${maxBytes} cap`);
  const chunks = []; let size = 0;
  if (r.body) for await (const c of r.body) { size += c.length; if (size > maxBytes) throw new Error(`safeFetch: response is over the ${maxBytes} byte cap`); chunks.push(c); }
  const buf = Buffer.concat(chunks);
  return { ok: r.ok, status: r.status, statusText: r.statusText, headers: r.headers, bytes: buf, text: () => buf.toString("utf8"), json: () => JSON.parse(buf.toString("utf8")) };
}

export function resetBudgets() { budgets.clear(); }
