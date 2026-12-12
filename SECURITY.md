# Security, privacy and pace (every app server)

`shared/node/guard.mjs` (`shield(req, res)`) runs first in every app server (hub, Potion Market, NX Portfolio, Planner, CV, Invoices, App Inventory).

- **Host is never limited.** Requests from this PC (loopback) pass untouched.
- **Everyone else:** `/robots.txt` disallows everything; every response carries `X-Robots-Tag: noindex, nofollow, noarchive`, a Content-Security-Policy, frame, referrer, permissions and cross-origin headers; known scraper and script user agents (curl, python, headless browsers, AI crawlers) and requests with no user agent get 403; each address has a token bucket per kind of request (page, `/api`, writes) set to human browsing pace; going over gives 429 with `Retry-After`, five strikes block the address for 30 minutes.
- **Change it** in `shared/security.json` (restart the server) or with the env var `MSC_SECURITY` (JSON). When this moves to the NAS behind a proxy, put the proxy's address in `trustProxy` so the real client address is used.
- **Repos:** personal data (profiles, scans, databases, captures, cookies) is refused by `scripts/sync.mjs` and ignored in `.gitignore`. Checked across every repo: no database, profile, key or token file is tracked.
- Each server also answers only on its own host name (127.0.0.1 or localhost) and refuses writes from other sites.

The policy for the whole workspace (reporting, what is in place, known gaps) is in the umbrella repo's `SECURITY.md`.
