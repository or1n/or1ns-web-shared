// OpenID Connect login by the authorization code flow with PKCE, run by the server (a backend-for-frontend): the browser never sees tokens
// (IETF OAuth 2.0 Security BCP, RFC 9700). Works with any standards-following provider (Keycloak, Authentik, Zitadel, an organisation's IdP).
// The id_token is checked here: RS256 signature against the provider's keys, issuer, audience, expiry and the nonce.
import { createHash, createPublicKey, randomBytes, verify as cryptoVerify } from "node:crypto";

const b64json = (s) => JSON.parse(Buffer.from(s, "base64url").toString("utf8"));
const rand = (n) => randomBytes(n).toString("base64url");

/** @param {{ issuer: string, clientId: string, clientSecret?: string, redirectUri: string, scope?: string, fetchImpl?: typeof fetch, now?: () => number, pendingTtlMs?: number }} o */
export function createOidc({ issuer, clientId, clientSecret = "", redirectUri, scope = "openid profile email", fetchImpl = fetch, now = Date.now, pendingTtlMs = 10 * 60e3 }) {
  /** @type {Map<string, { verifier: string, nonce: string, at: number }>} */
  const pending = new Map();
  let meta = null, jwks = null;
  const getJson = async (url) => { const r = await fetchImpl(url, { headers: { Accept: "application/json" } }); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); };
  const metadata = async () => meta ??= await getJson(issuer.replace(/\/+$/, "") + "/.well-known/openid-configuration");

  async function keyFor(kid) {
    for (const refresh of [false, true]) {
      if (!jwks || refresh) jwks = await getJson((await metadata()).jwks_uri);
      const k = jwks.keys.find((x) => x.kid === kid && (!x.use || x.use === "sig"));
      if (k) return createPublicKey({ key: k, format: "jwk" });
    }
    throw new Error("unknown signing key");
  }

  async function checkIdToken(idToken, nonce) {
    const [h, p, sig] = String(idToken).split(".");
    if (!h || !p || !sig) throw new Error("malformed id_token");
    const header = b64json(h);
    if (header.alg !== "RS256") throw new Error("id_token must be RS256");
    if (!cryptoVerify("RSA-SHA256", Buffer.from(`${h}.${p}`), await keyFor(header.kid), Buffer.from(sig, "base64url"))) throw new Error("bad id_token signature");
    const c = b64json(p);
    if (c.iss !== (await metadata()).issuer) throw new Error("wrong issuer");
    if (!(Array.isArray(c.aud) ? c.aud : [c.aud]).includes(clientId)) throw new Error("wrong audience");
    if (!(c.exp * 1000 > now() - 60e3)) throw new Error("id_token expired");
    if (c.nonce !== nonce) throw new Error("wrong nonce");
    return c;
  }

  return {
    /** Start a login: returns the address to send the browser to. State, nonce and the PKCE verifier stay on the server. */
    async begin() {
      const m = await metadata(), state = rand(16), nonce = rand(16), verifier = rand(32), t = now();
      for (const [k, v] of pending) if (t - v.at > pendingTtlMs) pending.delete(k);
      pending.set(state, { verifier, nonce, at: t });
      const u = new URL(m.authorization_endpoint);
      u.search = new URLSearchParams({ response_type: "code", client_id: clientId, redirect_uri: redirectUri, scope, state, nonce, code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256" }).toString();
      return u.href;
    },
    /** Finish a login from the callback query. A state works once. Returns the verified id_token claims. */
    async complete({ code, state }) {
      const p = pending.get(String(state)); pending.delete(String(state));
      if (!p || now() - p.at > pendingTtlMs) throw new Error("unknown or expired login");
      const body = new URLSearchParams({ grant_type: "authorization_code", code: String(code), redirect_uri: redirectUri, client_id: clientId, code_verifier: p.verifier });
      if (clientSecret) body.set("client_secret", clientSecret);
      const r = await fetchImpl((await metadata()).token_endpoint, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" }, body });
      if (!r.ok) throw new Error(`token endpoint: ${r.status}`);
      const tok = await r.json();
      return checkIdToken(tok.id_token, p.nonce);
    },
    pendingCount: () => pending.size,
  };
}
