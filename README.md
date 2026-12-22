# Shared UI and UX (or1ns-web-shared)

**Shared design system, browser parts and server helpers for every web app**

<!-- shared:begin -->
> **How this is made.** I'm a software developer (or1n). I build and learn in the open and use AI coding assistants, mainly Claude (Anthropic), to draft, review and explain code. I design, test and decide every change myself. This is stated openly.
<!-- shared:end -->

<!-- showcase:begin -->

[![Open repo](https://img.shields.io/badge/Open%20repo-or1ns--web--shared-2ea043?style=for-the-badge&logo=github)](https://github.com/or1n/or1ns-web-shared)

**MSClassic:** [Hub (Wiki)](https://github.com/or1n/or1ns-web-msclassic-hub) · [Sin Builder](https://github.com/or1n/or1ns-web-msclassic-sin-builder) · [Scroll Lab](https://github.com/or1n/or1ns-web-msclassic-scroll-lab) · [Market](https://github.com/or1n/or1ns-web-msclassic-market) · [NX Portfolio](https://github.com/or1n/or1ns-web-msclassic-nx-portfolio) · [Chrome extension](https://github.com/or1n/or1ns-web-msclassic-market-chromium-extension) · [Tray](https://github.com/or1n/or1ns-web-msclassic-tray)  
**Personal:** [Planner](https://github.com/or1n/or1ns-web-personal-planner) · [Resume Builder](https://github.com/or1n/or1ns-web-personal-resume) · [Invoices](https://github.com/or1n/or1ns-web-personal-invoices) · [Expense Splitter](https://github.com/or1n/or1ns-web-personal-splitter) · [App Inventory](https://github.com/or1n/or1ns-web-personal-app-inventory) · [Tray](https://github.com/or1n/or1ns-web-personal-tray)  
**Monoframe:** [Monoframe site](https://github.com/or1n/or1ns-web-monoframe)  
**Shared base:** [Shared UI/UX library](https://github.com/or1n/or1ns-web-shared)

**Theme.** The library has two styles: `maple-pixel` (only for the MapleStory Classic web apps, MWatch and the Chrome extension) and `standard` (flat, no pixel art, for Personal and Monoframe). Both show a loading screen.

### How a page starts with the shared library

![How a page starts with the shared library](docs/diagrams/page-start.svg)

<img src="docs/screenshots/02-gallery-buttons.png" width="900" alt="The component gallery">

**Stack.** Plain ES modules and CSS custom properties built from one token file (`design/tokens/maple.tokens.json`), plus the suite server (Node 26, `node:http`) that serves every app.

<!-- showcase:end -->

The styling, layout, behaviour and server parts that every web app in this workspace uses (MSClassic, Personal, Monoframe). Apps keep only their own data and maths; there is no game logic here.

## Screenshots

Dark theme, menu on the left, 1440 x 900. Personal data is covered with black boxes.

UI gallery: every shared component in one place, in the dark theme with the menu on the left.

<img src="docs/screenshots/gallery.png" width="900" alt="UI gallery">

## Features gallery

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


## Features

### Interface parts
- Tables, inputs, dialogs, charts and a design gallery with buttons, window, controls and gauge.
- Big tables drawn in chunks with keyed rows.
- Light and dark themes, plus one theme per suite (MSClassic, Personal, Monoframe) set in code in `js/suite-config.mjs` (colours, density, motion, menu position, width mode), with a test that fails on a missing token or low contrast. Visitors only choose light or dark, the menu position and the corner style.
- Loading and caching: `js/data-cache.mjs` (stale-while-revalidate, versioned, size-capped), `js/prefetch-queue.mjs` (idle, one at a time) and `js/lazy-section.mjs` (sections that load on first open or in the background, with % and time left).
- Responsive layout from shared tokens (`design/layout-tokens.css`): page cap, fluid gutters, readable text measure, container queries that follow the menu position. See `LAYOUT.md`; component catalog in `COMPONENTS.md`.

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
- A shared C# tray program for the MSClassic and Personal trays.

## Quick start
1. Link the design CSS (`design/ui.css`) and call `initShell({ appId: "your-app" })` from `js/shell.mjs`.
2. Use the shared parts (tables, inputs, dialogs, loader) instead of writing your own.
3. Every option is listed in [UI-DATABASE.md](UI-DATABASE.md).

## Layout
- `design/*.css`: tokens, layout, components, forms, themes, site kit; `design/cursors/`: the cursor frames and one sprite sheet.
- `js/*.mjs`: browser parts (shell, tables, inputs, dialogs, charts, loader, hub client).
- `node/*.mjs`: server parts, Node built-ins only. `vendor/lit-html` is copied in by `scripts/vendor-update.mjs`.
- `tray/`: the C# tray program used by both the MSClassic and Personal trays.

## What this repo does, and how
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

## Tests
`node scripts/check.mjs` from `web-apps` (tests next to the code as `*.test.mjs`, plus type check, lint, raw HTML count and secret scan).

## Security
[SECURITY.md](SECURITY.md) here, and the workspace policy in the umbrella repo.

## More
Full guide (folder map, options, rules for contributing): [docs/GUIDE.md](docs/GUIDE.md). Caching, cursor and first paint details: the "Speed" and "Cursor never disappears" sections of [UI-DATABASE.md](UI-DATABASE.md).

- live-reload.mjs: the first /__build check now waits until the page has loaded plus one interval, so it no longer competes with the page's first requests.

## Game font (opt-in) and CSP
- `design/fonts/galmuri11-latin-400.woff2` and `-700.woff2` (about 5 KB each, Latin and digits) are Galmuri11 by Lee Minseo, licensed SIL OFL 1.1 (`design/fonts/OFL-Galmuri.txt`). It is a bitmap-style face in the spirit of the game's Dotum UI; no Nexon files are used. Switch: `setGameFont(true)` from `js/game-font.mjs` (preloads the bold file, sets `html[data-font="game"]`); it styles headings, table heads, badges and numbers only. Token: `--font-game`. System fonts stay the default. Font files are served with a one-year immutable cache.
- CSP (single source `node/guard.mjs`): scripts, connections, fonts, frames and workers are own-origin only; `object-src 'none'`; images only from `maplestory.io`, `cdn.meowdb.com`, `meowdb.com`, `cozy.markets`, `meso.watch`, `msclassicfashion.com`, `g.nexonstatic.com`. `style-src` is `'self'` only: no style attributes or `<style>` elements; use a class, `sty()` (view.mjs, sets the style through the CSSOM) or `adoptCss()` (css-sheet.mjs); there is no CSP report route yet.

## Themes: pixel style is MSClassic only

The shared library offers a style switch: `maple-pixel` (MapleStory sprites, MSClassic suite, MWatch, Chrome extension) or `standard` (flat, no pixel art: Personal and Monoframe, each with its own loading screen). See `design/maple/README.md`.

## Schematics

How a page starts with this library, and the story every repo tells (server holds vs browser holds, safety measures, backup).

![How a page starts](docs/diagrams/page-start.svg)

![Architecture](docs/diagrams/architecture.svg)

![Server vs browser](docs/diagrams/server-vs-browser.svg)

![Safety measures](docs/diagrams/safety.svg)

![Backup, export and import](docs/diagrams/backup-export-import.svg)

## Loading speed
Served HTML gets a generated modulepreload list and a Speculation-Rules header; layout choices live in the small `suite_ui` cookie. See `docs/PERFORMANCE.md`.
