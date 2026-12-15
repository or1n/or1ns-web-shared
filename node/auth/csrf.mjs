// Cross-site request forgery checks for a logged-in session (C1): a write needs the session's CSRF token in X-CSRF-Token, must not be marked
// cross-site by the browser (Sec-Fetch-Site), and its Origin (when sent) must be this site. GET, HEAD and OPTIONS change nothing and pass.
import { timingSafeEqual } from "node:crypto";

/** True when the Origin names the same host the request came to. */
export const sameOrigin = (req) => { try { return new URL(req.headers.origin).host === req.headers.host; } catch { return false; } };

/** @returns {string} "" when allowed, else the reason */
export function csrfRefusal(req, session) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return "";
  const site = req.headers["sec-fetch-site"];
  if (site && site !== "same-origin" && site !== "none") return "cross-site write refused";
  if (req.headers.origin && !sameOrigin(req)) return "write from another origin refused";
  const got = Buffer.from(String(req.headers["x-csrf-token"] || "")), want = Buffer.from(session.csrf);
  return got.length === want.length && timingSafeEqual(got, want) ? "" : "missing or wrong CSRF token";
}
