// A small OpenID Connect provider for tests and for trying the login mode on this PC without a real identity provider (G-4).
// It speaks the code flow with PKCE like a real one: discovery, authorize (approves at once and sends the browser back with code and state),
// token (checks the PKCE verifier, a code works once) and jwks (RS256). `mode` lets a test make it misbehave: bad signature, alg none, HS256 with
// the public key as secret, wrong audience, wrong issuer, expired token, wrong nonce, unknown key id.
// It is NOT a security component: never point a real suite at it beyond loopback.
//   node shared/node/auth/mock-idp.mjs 9100 ann@example.org     -> prints the issuer address to put in shared/security.json (auth.oidc.issuer)
import { createServer } from "node:http";
import { createHash, createHmac, createSign, generateKeyPairSync, randomBytes } from "node:crypto";

const HOST = "127.0.0.1";
const b64 = (o) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");

/** @param {{ clientId?: string, email?: string, port?: number }} [o] */
export async function startMockIdp({ clientId = "app", email = "ann@example.org", port = 0 } = {}) {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const other = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: "jwk" }), kid: "k1", use: "sig", alg: "RS256" };
  const state = { mode: "good", email, sub: "user-1", issuer: "", codes: new Map(), tokenCalls: 0, authorizeCalls: 0 };

  const sign = (header, claims, key, alg = "RSA-SHA256") => {
    const h = b64(header), p = b64(claims), input = `${h}.${p}`;
    if (header.alg === "none") return `${input}.`;
    if (header.alg === "HS256") return `${input}.${createHmac("sha256", JSON.stringify(jwk)).update(input).digest("base64url")}`;
    return `${input}.${createSign(alg).update(input).sign(key).toString("base64url")}`;
  };
  const idToken = (nonce) => {
    const now = Math.floor(Date.now() / 1000);
    const claims = { iss: state.issuer, aud: clientId, sub: state.sub, email: state.email, name: "Ann", iat: now, exp: now + 300, nonce };
    switch (state.mode) {
      case "wrong-aud": claims.aud = "someone-else"; break;
      case "wrong-iss": claims.iss = "https://evil.example"; break;
      case "expired": claims.exp = now - 3600; break;
      case "wrong-nonce": claims.nonce = "not-the-nonce"; break;
      default: break;
    }
    const header = { alg: "RS256", kid: state.mode === "unknown-kid" ? "nope" : "k1" };
    if (state.mode === "alg-none") return sign({ alg: "none", kid: "k1" }, claims);
    if (state.mode === "hs256") return sign({ alg: "HS256", kid: "k1" }, claims);
    return sign(header, claims, state.mode === "bad-sig" ? other.privateKey : privateKey);
  };

  const srv = createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    const json = (o, status = 200) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
    if (u.pathname === "/.well-known/openid-configuration") return json({ issuer: state.issuer, authorization_endpoint: state.issuer + "/authorize", token_endpoint: state.issuer + "/token", jwks_uri: state.issuer + "/jwks" });
    if (u.pathname === "/jwks") return json({ keys: [jwk] });
    if (u.pathname === "/authorize") {
      state.authorizeCalls++;
      const q = u.searchParams, redirect = q.get("redirect_uri");
      if (q.get("client_id") !== clientId || q.get("response_type") !== "code" || q.get("code_challenge_method") !== "S256" || !q.get("code_challenge") || !redirect) return json({ error: "invalid_request" }, 400);
      const code = randomBytes(12).toString("base64url");
      state.codes.set(code, { challenge: q.get("code_challenge"), nonce: q.get("nonce"), redirect, used: false });
      const back = new URL(redirect); back.searchParams.set("code", code); back.searchParams.set("state", q.get("state") || "");
      res.writeHead(302, { Location: back.href }); return res.end();
    }
    if (u.pathname === "/token" && req.method === "POST") {
      let raw = ""; req.on("data", (c) => (raw += c));
      req.on("end", () => {
        state.tokenCalls++;
        const f = new URLSearchParams(raw), c = state.codes.get(f.get("code") || "");
        if (f.get("grant_type") !== "authorization_code" || !c || c.used) return json({ error: "invalid_grant" }, 400);
        c.used = true;   // a code works once
        if (f.get("redirect_uri") !== c.redirect || f.get("client_id") !== clientId) return json({ error: "invalid_grant" }, 400);
        const verifier = f.get("code_verifier") || "";
        if (!verifier || createHash("sha256").update(verifier).digest("base64url") !== c.challenge) return json({ error: "invalid_grant", error_description: "PKCE check failed" }, 400);
        return json({ token_type: "Bearer", access_token: "unused", id_token: idToken(c.nonce) });
      });
      return;
    }
    res.writeHead(404); res.end();
  });
  await new Promise((ok) => srv.listen(port, HOST, () => ok(undefined)));
  state.issuer = `http://${HOST}:${/** @type {import("node:net").AddressInfo} */ (srv.address()).port}`;
  return {
    issuer: state.issuer, clientId, state,
    /** misbehave from now on: "good" | "bad-sig" | "alg-none" | "hs256" | "wrong-aud" | "wrong-iss" | "expired" | "wrong-nonce" | "unknown-kid" */
    setMode: (m) => { state.mode = m; },
    setEmail: (e) => { state.email = e; },
    close: () => { srv.closeAllConnections?.(); srv.close(); },
  };
}

// run by hand: node shared/node/auth/mock-idp.mjs [port] [email]
if (process.argv[1] && /mock-idp\.mjs$/.test(process.argv[1])) {
  const idp = await startMockIdp({ port: Number(process.argv[2]) || 9100, email: process.argv[3] || "ann@example.org" });
  console.log(`mock identity provider on ${idp.issuer} (client id "${idp.clientId}", signs in ${idp.state.email}); stop with Ctrl+C`);
}
