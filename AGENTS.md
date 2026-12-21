# Agent rules: shared

Everything here is used by every suite: a change has a wide blast radius. Run the full `node scripts/check.mjs` and check one page per suite.

- UI comes from here only (`UI-DATABASE.md` lists every part and option). Apps keep only their data, maths and look.
- Draw with `js/view.mjs` (`draw` diffs, `fresh` rebuilds). No unsafe-html. Big tables through `js/table-view.mjs`.
- Item images get `loading="lazy" decoding="async"`. Pages call APIs by relative path, with no `cache: "no-store"` (one exception: `central-store.mjs` reads live state with it on purpose).
- `node/http.mjs` `sendFast` does gzip and ETag/304; keep answers `private, no-cache`, never long-cached.
- `node/guard.mjs` runs first in every server; changes there need guard tests and the owner's OK.
- Vendor libraries only through `scripts/vendor-update.mjs` (pinned versions, listed files).
- Every new part gets a test next to it (`*.test.mjs`) and an entry in `UI-DATABASE.md`.
- Section anatomy (one rule for every app): frame, then the orange header edge to edge with the title on row 1 and the subtitle on its own row 2, then the content inset by `--tile-pad`. Never pad or gap the section itself, never nest sections. Full rules and the audit: `UI-RULES.md`. A new rule goes there and into the check where it can be tested.

## Progress reporting
Follow the progress rhythm and format in the root `AGENTS.md` (../AGENTS.md): status at the start, every 60 s and every 10 %, with done / partly done / not done, % per task and subtask, now, next and blockers.

- Shared library first (owner rule 2026-12-21, roadmap M15): every new front-end feature or behaviour (component, look, interaction, saved setting, key capture, picker, table, preview) is built in `shared/design` or `shared/js` first, with options, a test and an entry in `shared/COMPONENTS.md`; apps only call it. Before building, read `shared/COMPONENTS.md` and reuse. `node scripts/check.mjs` counts one-off component CSS in app folders (`appCssComponents`, may only go down; list in `data/logs/app-css-offenders.txt`).
