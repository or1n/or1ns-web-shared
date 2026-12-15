# Agent rules: shared

Everything here is used by every suite: a change has a wide blast radius. Run the full `node scripts/check.mjs` and check one page per suite.

- UI comes from here only (`UI-DATABASE.md` lists every part and option). Apps keep only their data, maths and look.
- Draw with `js/view.mjs` (`draw` diffs, `fresh` rebuilds). No unsafe-html. Big tables through `js/table-view.mjs`.
- Item images get `loading="lazy" decoding="async"`. Pages call APIs by relative path, with no `cache: "no-store"` (one exception: `central-store.mjs` reads live state with it on purpose).
- `node/http.mjs` `sendFast` does gzip and ETag/304; keep answers `private, no-cache`, never long-cached.
- `node/guard.mjs` runs first in every server; changes there need guard tests and the owner's OK.
- Vendor libraries only through `scripts/vendor-update.mjs` (pinned versions, listed files).
- Every new part gets a test next to it (`*.test.mjs`) and an entry in `UI-DATABASE.md`.
