# Shared UI and UX (or1ns-web-shared)

<!-- shared:begin -->
> **How this is made.** I'm a software developer (or1n). I build and learn in the open and use AI coding assistants, mainly Claude (Anthropic), to draft, review and explain code. I design, test and decide every change myself. This is stated openly.
<!-- shared:end -->

The styling, layout and shared behaviour that every web app in this workspace uses: header, side and top layouts, cursors, tables, inputs, feedback, themes and charts.

## Quick start
1. Link the design CSS and the shell script from your app's page.
2. Call `initShell({ appId: "your-app" })`.
3. Use the shared parts (tables, inputs, dialogs) instead of writing your own.

## Parts
- **Design:** `design/*.css` (tokens, layout, components, forms, themes)
- **Behaviour:** `js/*.mjs` (shell, tables, inputs, dialogs, undo, drag, charts)

## Server parts
- **Node:** `node/*.mjs`: `http.mjs` (send, gzip + ETag, static files), `guard.mjs` (the shield every server runs first), `suite-server.mjs` (one server per suite with apps mounted by path), `userdir.mjs` (user data and the optional server copy), `log.mjs`, `schema.mjs`.
- **Vendor:** `vendor/lit-html` (copied by `scripts/vendor-update.mjs`; no unsafe-html on purpose).

## Rules
- Draw only with lit-html through `js/view.mjs`; Trusted Types is enforced, so raw HTML writes throw.
- Big tables through `tableView` (`js/table-view.mjs`), which draws them in chunks.
- Every option and part is listed in [UI-DATABASE.md](UI-DATABASE.md).

## Tests
`node scripts/check.mjs` from `web-apps` (tests next to the code as `*.test.mjs`, plus type check, lint, raw HTML count and secret scan).

## Security
[SECURITY.md](SECURITY.md) here, and the workspace policy in the umbrella repo.

## More
Full guide (folder map, options, rules for contributing, changes): [docs/GUIDE.md](docs/GUIDE.md)

Caching and first paint (cursor sheet, `?v=` fingerprints, `early-ui.js` layout cache): see the "Speed" section of `UI-DATABASE.md`.
