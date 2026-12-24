# Shared UI library

**One design system, browser parts and server helpers for every web app here**

![Node 26](https://img.shields.io/badge/Node_26-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white) ![lit-html](https://img.shields.io/badge/lit--html-324FFF?style=flat-square&logo=lit&logoColor=white) ![no build step](https://img.shields.io/badge/no_build_step-555555?style=flat-square) [![Apache 2.0](https://img.shields.io/badge/licence-Apache_2.0-blue?style=flat-square)](LICENSE)

[What is in it](#what-is-in-it) · [How it is built](#how-it-is-built) · [Quick start](#quick-start) · [Security](#security) · [Credits](#credits-and-licence)

<img src="docs/screenshots/gallery.png" width="900" alt="UI gallery">

## What is in it

Apps keep only their own data and maths; there is no game logic here.

### Interface parts
- Tables, inputs, dialogs, charts and a design gallery with buttons, window, controls and gauge.
- Big tables drawn in chunks with keyed rows.
- Light and dark themes, plus one theme per suite (MSClassic, Personal, Monoframe) set in code in `js/suite-config.mjs` (colours, density, motion, menu position, width mode), with a test that fails on a missing token or low contrast. Visitors only choose light or dark, the menu position and the corner style.
- Loading and caching: `js/data-cache.mjs` (stale-while-revalidate, versioned, size-capped), `js/prefetch-queue.mjs` (idle, one at a time) and `js/lazy-section.mjs` (sections that load on first open or in the background, with % and time left).
- Responsive layout from shared tokens (`design/layout-tokens.css`): page cap, fluid gutters, readable text measure, container queries that follow the menu position.

### Loading and feedback
- A loader overlay with a bar, percentage and time left, based on the average of finished steps.
- Hub requests run in parallel and count each one as it finishes.

### Comfort
- The page keeps its scroll position, focus and caret when data is added, changed or removed.
- A MapleStory cursor drawn from one sprite sheet that never disappears.
- Theme and layout set before the first paint.
- A game-status banner that offers an extract and a "Review the names" window.

### Server parts
- One suite server with a guard, a rate limit, the CSP and cross-site write checks.
- Caching with fingerprinted links and brotli or gzip answers.
- User data in AppData with an optional server copy, and versioned JSON files.
- A shared C# tray program for the MSClassic, Personal and Monoframe trays.

<details>
<summary><b>Screenshots and component gallery</b></summary>
<br>

Dark theme, menu on the left, 1440 x 900. Personal data is covered with black boxes.




### Loading screen
The circle loader with percent, time left and what the server is doing.

<img src="docs/screenshots/01-loader.png" width="352" alt="Loading screen">

### Buttons
<img src="docs/screenshots/02-gallery-buttons.png" width="900" alt="Gallery: buttons">

### Window
<img src="docs/screenshots/03-gallery-window.png" width="900" alt="Gallery: window">

### Controls
<img src="docs/screenshots/04-gallery-controls.png" width="900" alt="Gallery: controls">

### Gauge
<img src="docs/screenshots/05-gallery-gauge.png" width="900" alt="Gallery: gauge">

</details>

## How it is built

<img src="docs/diagrams/page-start.svg" width="900" alt="How a page starts with the shared library">

| Layer | How |
| --- | --- |
| **Design** | Plain CSS custom properties built from one token file; two styles (`maple-pixel`, `standard`) and a theme per suite |
| **Front end** | ES modules drawn with lit-html only; Trusted Types makes a raw `innerHTML` write throw |
| **Back end** | One suite server (`node:http`, built-ins only) that every suite runs |
| **Data** | User data in the user's own folder; JSON files with a schema number and migrations |
| **Speed** | Fingerprinted files kept a year, ETag (304), module preload list, small first-paint script |
| **Safety** | Security headers and CSP, cross-site write check, rate limit with timed blocks |
| **Quality** | `node scripts/check.mjs` from the suite: tests, types, lint, raw HTML, secrets |

<details>
<summary><b>What each part does, in detail</b></summary>
<br>

- **Drawing: lit-html only.** All views go through `js/view.mjs` (`draw`, `fresh`). The CSP sets `require-trusted-types-for 'script'` with the policies `lit-html` and `app-worker`, so a raw `innerHTML` write throws; `tableView` (`js/table-view.mjs`) draws big tables in chunks with keyed rows.
- **Loader overlay.** `js/loader.mjs` (`startLoad` -> `step`, `done`, `fail`) freezes and dims the page with a pixel bar and percentage; `js/load-math.mjs` works out percent and time left from the average of finished steps (tested); `js/hub-progress.mjs` (`withLoader`) runs hub requests in parallel and counts each as it finishes. It removes itself after 30 s at most.
- **Cursor.** `js/cursor.mjs` draws the MapleStory cursor from one sprite sheet (`sheet.png` + `sheet.json`, one request instead of about 30) and hides the system cursor only while the sprite is drawn; it is shown again on pointer leave, blur, hidden tab, touch or pen, and a sprite error, so the cursor never disappears.
- **App settings in the hub.** `js/app-prefs.mjs` (`appPrefs`) keeps one app\'s state in localStorage (instant first paint, offline) and in a hub document per profile (`/api/prefs/doc/:app`): the newest `updated_at` wins, an unsent local copy is imported once, writes are debounced 700 ms.
- **Staying in place.** `js/keep-position.mjs` (`keepPosition`, `reserve`; offset maths tested) keeps the scroll position, the anchor row's place, focus and caret when data is added, changed or removed. It also keeps correcting for about a second after the redraw (late images and lazy parts change heights), stops at once on wheel, touch, key or pointer input, and does not wait for requestAnimationFrame, which a hidden tab never fires.
- **Fingerprinted links.** `node/asset-links.mjs` adds `?v=<fingerprint>` to the script and stylesheet links of served HTML (not to JS imports), so those files are kept a year and an edit changes the link at once. `serveAppFile(req, res, base, rel, sharedRoot)` in the same file is the one call the Personal apps and Monoframe use for their own files (pages through `linkedHtml`, js/css through `fileCacheControl`, other types as `serveFile`); test: `node/asset-links.test.mjs`.
- **Caching.** `sharedCacheControl` (`node/http.mjs`): `?v=<fingerprint>` that matches the file is `max-age=31536000, immutable`; a wrong or missing `v` on HTML, CSS and JS is `no-cache` (ETag, 304); pictures are 1 day plus 7 days stale-while-revalidate; fonts 1 week; `vendor/` 1 hour. `GET /shared/__v?p=a,b` returns the fingerprints (up to 100 files). Answers kept in memory are brotli-compressed once, otherwise gzip.
- **First paint.** `js/early-ui.js` is a plain script in `<head>`. It reads the layout cache (`localStorage["msc.ui.v1"]`) and the theme cookie and sets theme, shape, nav and collapsed state before the first render. The hub's saved settings stay the truth and refresh the cache after load.
- **Suite server.** `node/suite-server.mjs` (`createSuite`) is the one server every suite runs. In order: `guard.mjs` (privacy headers, the CSP, robots, scraper refusal, a token-bucket rate limit for anyone but this PC with a timed block after repeated offences), the cross-site write check (`writeRefusal`: a POST, PUT or DELETE needs a local Origin), the write token for sensitive routes (`write-token.mjs`, a random file in the user data folder, for scripts that send no Origin), then `/__health`, `/api/log`, `/shared/`, the app by path prefix and a fallback. Every request is logged and an error becomes a logged 500, never a crash.
- **Game-status banner.** `js/game-status.mjs` asks the hub whether the game files may be out of date (the game changed since the last extract, or sites listed names the files lack). It offers an extract, and a "Review the names" window to mark a name as not in the game, a different spelling or not an item (`/api/game/triage`, reversible). A "Not now" is remembered for six hours.
- **Data on the server.** `node/userdir.mjs` keeps user data in AppData with an optional copy to a server folder; `node/versioned-json.mjs` writes JSON files with a schema number and migrations.

</details>

<details>
<summary><b>Folder layout</b></summary>
<br>

- `design/*.css`: tokens, layout, components, forms, themes, site kit; `design/cursors/`: the cursor frames and one sprite sheet.
- `js/*.mjs`: browser parts (shell, tables, inputs, dialogs, charts, loader, hub client).
- `node/*.mjs`: server parts, Node built-ins only. `vendor/lit-html` is copied in by `scripts/vendor-update.mjs`.
- `tray/`: the C# tray program used by both the MSClassic, Personal and Monoframe trays.

</details>

<details>
<summary><b>Game font, themes and CSP</b></summary>
<br>

- `design/fonts/galmuri11-latin-400.woff2` and `-700.woff2` (about 5 KB each, Latin and digits) are Galmuri11 by Lee Minseo, licensed SIL OFL 1.1 (`design/fonts/OFL-Galmuri.txt`). It is a bitmap-style face in the spirit of the game's Dotum UI; no Nexon files are used. Switch: `setGameFont(true)` from `js/game-font.mjs` (preloads the bold file, sets `html[data-font="game"]`); it styles headings, table heads, badges and numbers only. Token: `--font-game`. System fonts stay the default. Font files are served with a one-year immutable cache.
- CSP (single source `node/guard.mjs`): scripts, fonts, frames and workers are own-origin only; connections also allow maplestory.io; `object-src 'none'`; images only from `maplestory.io`, `cdn.meowdb.com`, `meowdb.com`, `cozy.markets`, `meso.watch`, `msclassicfashion.com`, `g.nexonstatic.com`. `style-src` is `'self'` only: no style attributes or `<style>` elements; use a class, `sty()` (view.mjs, sets the style through the CSSOM) or `adoptCss()` (css-sheet.mjs); there is no CSP report route yet.

The shared library offers a style switch: `maple-pixel` (MapleStory sprites, MSClassic suite, MWatch, Chrome extension) or `standard` (flat, no pixel art: Personal and Monoframe, each with its own loading screen). See `design/maple/README.md`.

</details>

## Quick start

1. Link the design CSS (`design/ui.css`) and call `initShell({ appId: "your-app" })` from `js/shell.mjs`.
2. Use the shared parts (tables, inputs, dialogs, loader) instead of writing your own.

## Security

Policy and how to report: [SECURITY.md](SECURITY.md).

## Related

[All repositories](https://github.com/or1n/or1ns-web-apps)

## Credits and licence

Code and design by or1n, under the [Apache License 2.0](LICENSE) ([NOTICE](NOTICE)). Third-party material is listed in [CREDITS.md](CREDITS.md) and keeps its own terms.

<!-- shared:begin -->
> [!NOTE]
> **How this is made.** I'm a software developer (or1n). I build and learn in the open and use AI coding assistants, mainly Claude (Anthropic), to draft, review and explain code. I design, test and decide every change myself.
<!-- shared:end -->
