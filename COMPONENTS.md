# Shared UI/UX component catalog

The index of everything the shared library offers: look first here, then use it. Rules: [`UI-RULES.md`](UI-RULES.md) section 3 and 4, the longer parts guide in [`UI-DATABASE.md`](UI-DATABASE.md) (kept as the how-to; this file is the list).

## The rule

1. **Every new front-end feature or behaviour is built in the shared library first** (`shared/design/*.css`, `shared/js/*.mjs`): with options, a test and an entry in this file. Apps only call it.
2. **Before building anything, read this file.** If a part exists, reuse it with its options. If one almost fits, add an option; never fork it into an app.
3. App CSS keeps only page-unique layout. `node scripts/check.mjs` counts component-like classes (button, card, grid, table, tab, picker, still, stat row...) defined in app CSS (`appCssComponents` in `scripts/check-baseline.json`, may only go down); the offenders are listed in `data/logs/app-css-offenders.txt` so they can be moved here.
4. A feature a user asks for in one app is written here, so the next app that asks finds it.

## Themes (tokens only, no components)

| Theme file | Suite | Notes |
| --- | --- | --- |
| `design/themes/msclassic.css` | MSClassic apps (loaded by `design/ui.css`) | tokens `--ms-*` from `design/tokens/maple.tokens.json`, documented in the file header; implementation in `maplestory.css` |
| `design/themes/personal.css` | Personal apps | with `design/ui-personal.css` |
| `design/themes/monoframe.css` | Monoframe | with `design/ui-monoframe.css` |

## CSS components (shared/design)

| Component | Classes | What it does | Test |
| --- | --- | --- | --- |
| Tile / section | `.tile-surface`, `.tile__head`, `.tile__title`, `.tile__sub`, `.tile__body`, `.tile__foot`, `.tile__toggle`, `.tile--wide`, `.tile--span-2`, `.tile--plain`, `.tiles` | one section of a page: header, body, optional foot; collapsible via `collapse.mjs` | `shared/design/no-raw-blue.test.mjs` (colours only) |
| Layout | `.app-layout`, `.app-content`, `.stack`, `.cluster`, `.split`, `.grow`, `.bento`, `.sticky-top`, `.page-actions` | page frame, stacks, clusters, bento grid | none yet |
| Buttons | `.btn` (+ `--primary`, `--danger`, `--ghost`, `--sm`, `--block`), `.icon-btn`, `.pick-btn`, `.seg` / `.seg__btn`, `.chip-toggle`, `.stepper` | actions, icon buttons, segmented choices | none yet |
| Badges / chips | `.badge` (+ `--good`, `--bad`, `--warn`, `--info`, `--muted`, `--solid`, `--sm`, `--delta`, `--ratio`, `--hp`, `--mp`), `.chip` (+ `--good`...), `.dot`, `.status` | status and value labels | none yet |
| Forms | `.field`, `.field__label`, `.input`, `.select`, `.check`, `.checks`, `.slider`, `.search-box`, `.filters`, `.rc` (range control) | inputs, enhanced by `inputs.mjs` | none yet |
| Tabs | `.tabs`, `.tab`, `.inpage-tabs`, `.jump-nav` | page and in-page tabs (JS: `ui.mjs` `initTabs`) | none yet |
| Menus / popups | `.menu`, `.menu__list`, `.apps-menu`, `.layout-menu`, `.pick-pop`, `.pick-opt`, `.tip` | drop-downs and tooltips (`pickers.mjs`, `tooltip.mjs`) | none yet |
| Tables | `.table-wrap`, `.table-frame`, `.sort-table` (+ `--sticky`, `--rows`, `--fit`), `.data-table`, `.sort-glyph` | scrolling sortable tables (JS: `table-view.mjs`) | `table-math.test.mjs`, `table-window.test.mjs` |
| Cards / lists | `.card-item` (+ `__head`, `__meta`, `__desc`, `__foot`), `.data-cards`, `.badges`, `.clamp-2`, `.clamp-3` | item cards | none yet |
| Stats | `.stat`, `.stats`, `.stat__label`, `.stat__value`, `.stat__note`, `.ui-stat-row`, `.ui-stat` | counters; `.ui-stat-row` is the row of live counters (session stats) | none yet |
| Preview still | `.ui-still`, `.ui-still__stage`, `.ui-still__img`, `.ui-still__overlay`, `.ui-still__caption`, `.ui-still__empty`, `.ui-canvas-box` | a canvas picture with an overlay and caption | none yet |
| Picker grid | `.ui-pick-grid`, `.ui-pick`, `.ui-pick__img`, `.ui-pick__name`, `.ui-pick__sub` | scrolling grid of choices with pictures; `aria-pressed` marks the chosen | none yet |
| Progress line | `.ui-progress`, `.ui-progress__row`, `.ui-progress__label`, `.ui-progress__pct`, `.ui-progress__bar`, `.ui-progress__left`, `.ui-lazy-status` | a loading line inside a section: label, percent, bar, time left; JS `lazy-section.mjs` | `lazy-section.test.mjs` |
| Deferred render | `.ui-defer`, `.ui-defer--row` | `content-visibility:auto` for long lists and below-the-fold sections (render work only when near the screen); `--row` for list rows. | `shared/design/components-media.css` | none (CSS only) |
| Key box | `.ui-keycap` | read-only box that shows a key; JS `key-capture.mjs` | `key-capture.test.mjs` |
| Number box + slider | `.ui-number` | typed number, mouse wheel when hovered (Shift = 10 x), arrows, min and max shown, linked slider; JS `number-field.mjs` | `number-field.test.mjs` |
| Anchor grid | `.ui-anchor-grid` | 3x3 anchor picker (top/middle/bottom x left/centre/right), keyboard; JS `anchor-grid.mjs` | `anchor-grid.test.mjs` |
| Independent columns | `.ui-cols.ui-cols--stack` | the `.ui-cols` tracks, each column stacking its own parts; opening a section never moves the other columns | none yet |
| Studio columns | `.ui-cols.ui-cols--studio` | controls, preview with style, details; same three tracks as `.ui-cols` (preview stays put between tabs); page scrolls; 2 columns below 1280 | none yet |
| Part matrix, field grid | `.ui-matrix` (+ `__head`, `__col`, `__cell`), `.ui-fieldgrid` | one column per part with lined-up rows; number rows side by side | none yet |
| Number box + slider | `.ui-number` | typed number, mouse wheel when hovered (Shift = 10 x), arrows, min and max shown, linked slider; JS `number-field.mjs` | `number-field.test.mjs` |
| Anchor grid | `.ui-anchor-grid` | 3x3 anchor picker (top/middle/bottom x left/centre/right), keyboard; JS `anchor-grid.mjs` | `anchor-grid.test.mjs` |
| Save state | `.ui-savestate` (`data-state` = saving, saved or error) | "Saving / Saved / Not saved: reason" line | `save.test.mjs` (saves) |
| Misc layout | `.ui-auto-grid` (+ `--narrow` small fields, `--wide` whole cards), `.ui-flow-grid` (+ `__full`, `--wide-first`), `.data-table--fit`, `.ui-range`, `.ui-stack` | auto-fit grids, editor blocks two across when wide, slider plus number, vertical stack | none yet |
| Feedback | `.toast`, `.toasts`, `.job`, `.jobs`, `.meter` (+ `--indeterminate`), `.empty`, `.ask` | toasts, progress jobs, empty states, in-page dialogs (`feedback.mjs`, `dialog.mjs`) | `data-states.test.mjs` |
| MSClassic windows | `.ms-window`, `.ms-panel`, `.ms-btn`, `.ms-tab`, `.ms-select`, `.ms-check`, `.ms-gauge`, `.ms-num`, `.ms-tip`, `.ms-slot` | the game-style look (`maple-ui.css`) | none yet |
| Source bar | `.source-bar` (+ `__main`, `__age`, `__actions`...) | where data came from and how old (`source-bar.mjs`) | none yet |
| Footer / shell | `.footer`, `.topbar`, `.brand`, `.app-switch`, `.nav-toggle` | shared header and footer (`shell.mjs`, `footer.mjs`) | none yet |

Class lists come from `design/components*.css`, `forms.css`, `layout.css`, `shell.css`, `maple-ui.css`; run `rg -o "^\.[a-z][a-z0-9_-]*" shared/design` to see all of them.

### Layout width (R1, see LAYOUT.md)

- `.app-content` is the size container `page`; use `@container page (max-width: 56rem) { ... }` for anything that depends on how much room the page has (the menu position is already taken out).
- `[data-width="text"]` reading column (`--measure`), `[data-width="wide"]` up to `--wide-max`, `[data-width="full"]` no cap; default is `--frame-max`.
- `.auto-cols` grid by container width; `--col-min` is the narrowest column (default 16rem, 20rem on a page of 90rem or more).
- `.prose` caps a text block at `--measure`; every `p`, `blockquote`, `.hint` in a page is capped at `--measure-wide`.
- Tokens: `--frame-max`, `--frame-pad`, `--gutter`, `--measure`, `--measure-wide`, `--wide-max`, `--tile-min` (design/tokens.css).
- A `<main>` inside `.frame` or `.app-content` never sets its own cap or side padding (`layout.css`, last rule): one page width for every app. `js/layout-audit.mjs` (`overlapCount`, `charsPerLine`, `judgeRow`, tested) turns the audit measurements (`scripts/layout-audit.snippet.js`) into pass/fail.

## JS parts (shared/js)

Generated from the first comment line and the exports of each file; read the file header for options and examples.

| File | What it does | Main exports | Test |
| --- | --- | --- | --- |
| `app-prefs.mjs` | An app's settings, kept in the hub per profile AND in localStorage (instant first paint, works offline). | `appPrefs` | `app-prefs.test.mjs` |
| `bento-layout.mjs` | Let the user arrange separate blocks (tiles) without breaking them. Each block keeps its own content; only its place and width change. | `makeBento`, `autoBento` | `bento-layout.test.mjs` |
| `bento-math.mjs` | Block layout maths for bento-layout.mjs: order, width and moves, with no page needed (tested in bento-layout.test.mjs). | `arrange`, `move`, `resize` | none yet |
| `bento.mjs` | Bento helpers shared by every MSClassic app: escaping, number formats, tiles, table sorting in the page, chips, stat chips. | `esc`, `fmt`, `MESO_SYMBOL`, `nxPer1k`, `meso`, `pct`, `signed`, `ago` | none yet |
| `central-store.mjs` | One place for every MSClassic app's saved state: the hub (port 8770), which keeps it in the shared user data folder | `ownerOf` | `central-store.test.mjs` |
| `chart.mjs` | Shared, dependency-free SVG line chart (shared/design/components.css .chart). Colour a series with a class that sets --c; add "is-dashed" for a dashed line. | `COLORS`, `seriesColor`, `pointsTable`, `renderSeriesChart` | none yet |
| `citizen-box.mjs` | The citizenship and crafting box, the same in every app (Sin Builder, Scroll Lab). The tables (towns, grades, discounts, crafts) come from | `citizenBoxView` | none yet |
| `citizen.mjs` | The player's citizenship and crafting levels, kept per browser and shared by every app (Sin Builder, Scroll Lab, hub pages). | `DEFAULT_CITIZEN`, `getCitizen`, `setCitizen`, `loadNpcPrices`, `bindCitizenBox` | none yet |
| `collapse.mjs` | Every tile (a .tile-surface with a .tile__head) can be closed and opened: a chevron in its header, remembered per app and title. | `openSection`, `enableCollapse` | none yet |
| `css-sheet.mjs` | Adds CSS text to a page without a <style> element: the page policy has no style-src 'unsafe-inline', and a <style> filled by | `adoptCss` | none yet |
| `csv.mjs` | CSV reading shared by the market apps (pots, cash). Pure: no DOM, no Node built-ins. | `splitCsvLine`, `parseNumber`, `parseCsv`, `readFiles` | none yet |
| `cursor.mjs` | Sprite cursors for any app: the page draws the cursor, so animated ones play (browsers cannot play .ani cursors). | `cursorScale`, `setCursorScale`, `bindCursorSize`, `pixelScale`, `renderingFor`, `initCursor`, `initMapleCursor` | none yet |
| `data-states.mjs` | Shared data states: loading, empty, error and stale, one look for every app (see UI-DATABASE.md). | `skeletonTable`, `emptyState`, `errorBanner`, `ageText`, `freshnessBadge`, `showPageError` (a failed start: error banner with Retry, never a blank page) | `data-states.test.mjs` |
| `decision-tree.mjs` | Decision tree for "if it works do this, if it fails do that" plans, drawn left to right: every card is one decision or one | `decisionTree`, `outcomeList`, `stepHead`, `kpiBlock` | none yet |
| `dialog.mjs` | In-page dialogs that replace the browser's confirm() and prompt(). | `ask` | none yet |
| `drag.mjs` | Drag and drop for any app: reorder rows, and drop things from one list onto a target. | `dragSource`, `initReorder`, `initDropZone` | none yet |
| `equip-window.mjs` | Equipment window: the MapleStory Classic "Equipment Inventory" as a vector layout, shared by every MapleStory app. | `EQUIP_LAYOUT`, `renderEquipWindow` | none yet |
| `feedback.mjs` | Feedback for every action, in one place, so every app answers the same way: | `fmtDuration`, `busy`, `withBusy`, `setEnabled`, `flash`, `track`, `toast`, `jobsView` | none yet |
| `footer.mjs` | Shared footer for every MSClassic app. It sits inside the page frame, so it is exactly as wide as the header and the | `MAKER`, `loadApps`, `renderFooter`, `initJumpButtons` | none yet |
| `forecast.mjs` | The hub's look-alike forecast (/api/forecast) as one table cell, the same in every app. | `loadForecast`, `forecastSortValue`, `FORECAST_TITLE`, `forecastView`, `forecastCell` | none yet |
| `fresh-listings.mjs` | Which listings may be BOUGHT from. A listing older than an hour is almost always sold or sniped already, so buying | `FRESH_MIN`, `isFresh`, `preferFresh`, `freshOnly` | none yet |
| `game-font.mjs` | Opt-in MapleStory-style pixel font (Galmuri11, SIL OFL). Off by default: dense text always stays on the system font. | `setGameFont`, `gameFontOn` | none yet |
| `game-status.mjs` | Tells the user when the game files may be out of date, and offers to extract them again. | `gameNotice`, `reviewNames`, `watchGameStatus` | `game-status.test.mjs` |
| `gender.mjs` | Equipment can be gender-locked (a male Dark Shadow top is not the female one). One setting for every app: it lives in this browser | `GENDERS`, `genderOf`, `getGender`, `setGender`, `genderOk`, `wearableRows`, `genderSelect` | `gender.test.mjs` |
| `history.mjs` | Undo and redo for any app: keep copies of a piece of state, step back and forward through them. | `createHistory` | none yet |
| `hold-layout.mjs` | Keeps a view the same size while it is redrawn, so columns never shrink and jump back while their content loads. | `holdLayout` | none yet |
| `hub-origin.mjs` | The one place that says where the MSClassic hub is, for every page of every suite (roadmap G6). | `HUB_PATHS`, `HUB_PORT`, `hubOrigin`, `onHub`, `HUB_ORIGIN`, `ON_HUB` | `hub-origin.test.mjs` |
| `hub-progress.mjs` | One-line request progress for hub calls: shows the page loader and counts each request as it finishes. | `withLoader` | none yet |
| `data-cache.mjs` | Stale-while-revalidate cache for static data (versioned keys, ttl, size cap, IndexedDB; never personal data or prices). | `cached`, `createDataCache`, `dataCache`, `idbStorage`, `memoryStorage` | `data-cache.test.mjs` |
| `ui-cookie.mjs` | The layout choices (nav, collapsed, shape, cursor, font, density, motion) as one small `suite_ui` cookie shared across ports, read before first paint by `early-ui.js`. | `setUiPref`, `decodeUi`, `encodeUi` | `ui-cookie.test.mjs` |
| `lazy-section.mjs` | A collapsible section whose data loads on first open or in idle time, with a progress line (percent, time left, retry). | `lazySection`, `createLazy`, `progressModel`, `drawProgress`, `loadInto` (a box that fetches after the page is drawn: progress, empty, error with retry) | `lazy-section.test.mjs` |
| `read-steps.mjs` | Parallel reads with real progress ("Reading A, B (2 of 5)", fraction done/total); an optional read that fails gives null. Feeds loadInto / lazySection / a progress line. | `readSteps` | `read-steps.test.mjs` |
| `prefetch-queue.mjs` | Background prefetch queue: idle time, one task at a time, pauses while the user is busy, abortable. | `prefetchQueue`, `pagePrefetch` | `prefetch-queue.test.mjs` |
| `hub.mjs` | Client for the MSClassic hub (apps/hub, port 8770). Every web app uses this to read items, prices and categories, | `hubUrl`, `hub`, `hubPost`, `hubAll`, `hubOnline`, `hubItems`, `hubItem`, `hubPrices` | none yet |
| `i18n.mjs` | One i18n module: `createI18n` (t(key, params), plural objects, English fallback, `missing()` report, Intl `num`/`date`/`money` in the chosen locale), `LANGUAGES`, `resolveLang`, `resolveTheme`, `applyHtmlLang`, `flatKeys`/`diffKeys` for tests. | `createI18n`, `LANGUAGES`, `resolveLang`, `resolveTheme` | `i18n.test.mjs` |
| `i18n-shell.mjs` | The shell strings (menu, buttons, tooltips, empty/error/progress words) in EN and NL, keyed by id; feeds shell.mjs, suite-bar.mjs and i18n-dom.mjs. | `SHELL`, `shellT` | `i18n.test.mjs` |
| `i18n-dom.mjs` | Translates an app's interface (not the user's own data) between English and Dutch, following the suite's language switch. | `translatePage` | none yet |
| `i18n-app.mjs` | An app's keyed `{ en, nl }` dictionaries on `createI18n`: `appI18n(STRINGS, { base })` gives `t`, `locale`, and the base-to-other word pairs; `applyStatic(t)` fills `data-i18n` markup; `startDomTranslation` runs the DOM pass for text that carries its own numbers; `watchLang` reloads on a language switch. Works in Node (English). | `appI18n`, `pairsOf`, `applyStatic`, `startDomTranslation`, `watchLang` | `i18n-check.test.mjs` |
| `i18n-check.mjs` | Test helper for an app's dictionaries and templates: EN/NL key parity, placeholders, plural shape, unused keys, and the ratcheting allowlist of hard-coded English (`I18N_WRITE_ALLOWLIST=1` rewrites it, never grows it). | `checkApp`, `dictProblems`, `unusedKeys` | `i18n-check.test.mjs` |
| `i18n-scan.mjs` | Finds user-visible English text written into html`` templates and UI sinks (toast, status, ask/emptyState props, textContent), for the scan tests. Node only. | `scanSource`, `markupFindings`, `tally` | `i18n-check.test.mjs` |
| `boot-prefs.js` | Classic script (under 1 KB, no dependencies) that sets `<html lang>` and `data-theme` from the `suite_lang` / `suite_theme` cookies before first paint; attributes `data-lang`, `data-langs`, `data-theme` give the page defaults. Referenced in the head of every Personal, Monoframe and MSClassic page. | `<script src="/shared/js/boot-prefs.js">` | `boot-prefs.test.mjs` |
| `image.mjs` | Image helpers for any app (browser only). | `fileToDataUrl`, `trimImage` | none yet |
| `inputs.mjs` | The shared controls layer. Every app gets it through shell.mjs (startControls), nothing to call per app: | `enhanceInputs`, `startControls` | none yet |
| `layout-settle.mjs` | T15: keeps a container's content invisible (in place) until its layout stopped changing, so self-arranging grids and late-filled cards cause no layout shift. Markup: `data-settle-hold` on the container, `data-settle-keep` on children that stay visible (css in layout.css). The quiet clock starts only after the shared bento grid fires its `bento-packed` event (first pack done); then `data-settled` follows after `quietMs` (default 120, capped at 150) without a size or child change, hard cap `maxMs` (1500). It is a safety net: reserve sizes (min-height of late hosts) and set hidden/shown state in markup first. `packedEvent: ""` for a container without a bento grid. | `settleLayout` | `layout-settle.test.mjs` |
| `item-icon.mjs` | E6: the one item/skill icon every app draws. Pictures come only from the hub's own game extract through /api/icon (never another site). | `iconSrc`, `iconOf`, `itemIcon` | `item-icon.test.mjs` |
| `ui-icons.mjs` | Line icons for icon-only buttons; with the `ui-ib` button (pressed / off look) and the `ui-bufflist` / `ui-buffrow` dense list in `design/components-overlay.css`. | `uiIcon`, `ICON_NAMES` | `ui-icons.test.mjs` |
| `item-link.mjs` | D6: the link from any app's item name to the hub's item page (/hub/item.html). One part, options not copies. | `itemHref`, `itemLink` | `item-link.test.mjs` |
| `item-search.mjs` | Item search picker: type part of a name or id, pick a hit from the hub compact index (`/api/items/search`); accessible combobox, late replies dropped. | `mountItemSearch`, `searchItems` | `item-search.test.mjs` |
| `item-pool.mjs` | Item pool picker: choose which items a scan covers, by clicking their icons in a sortable, filterable table. | `mountItemPool` | none yet |
| `keep-place.mjs` | Keeps the control you just changed at the same spot on screen while the page redraws around it | `keepPlace` | none yet |
| `keep-position.mjs` | Keeps what the user is working on at the same place in the viewport while data is added, changed, removed or reloaded. | `offsetDelta`, `clampScroll`, `reserve`, `keepPosition` | `keep-position.test.mjs` |
| `key-capture.mjs` | Generic key capture for a .ui-keycap box: click the box, press a key or a combo, get the text "Ctrl+Shift+R". | `comboFromEvent`, `keyCaptureHandler` | `key-capture.test.mjs` |
| `anchor-box.mjs` | The 3x3 anchor model for boxes on a screen, pure: the anchored point stays fixed on resize (top-right box: narrower keeps the right edge, wider grows left), changing the anchor never moves or resizes the box, percent and offset conversions, clamping. | `ANCHORS`, `anchorFraction`, `anchorName`, `anchorPoint`, `resizeFromAnchor`, `moveToPoint`, `moveAnchor`, `toPercent`, `fromPercent`, `clampBox`, `offsetFromAnchor`, `boxFromOffset` | `anchor-box.test.mjs` |
| `number-field.mjs` | A number box + slider setting: type, wheel (Shift x10), arrows, clamp, min/max shown. | `groupHead` (a title with small number boxes on its line), `wheelNumbers` (mouse wheel for plain number inputs), `liveTyped`, `numberField`, `snap`, `stepValue`, `parseTyped`, `wheelValue` | `number-field.test.mjs` |
| `anchor-grid.mjs` | 3x3 anchor radio picker with arrow-key movement. | `anchorGrid`, `moveFocus` | `anchor-grid.test.mjs` |
| `segmented.mjs` | A choice clicked through as buttons (icon and/or word, tooltip each), arrow keys; `ui-seg ui-seg--icons`. | `segmented`, `segIcon`, `nextChoice` | `segmented.test.mjs` |
| `swatch-field.mjs` | A colour picked from swatches, plus the browser picker for any other colour; `ui-swatches`. | `swatchField`, `isOwnColour` | `swatch-field.test.mjs` |
| `wheel-row.mjs` | The mouse wheel scrolls a one-line picker sideways (`ui-pick-grid ui-pick-grid--row`). | `wheelRow`, `rowStep` | `wheel-row.test.mjs` |
| `row-menu.mjs` | A row’s actions behind "⋯", opened in the top layer so nothing can cover or clip it (`ui-menu`). | `rowMenu`, `menuPosition` | `row-menu.test.mjs` |
| `saved-profiles.mjs` | Named set-ups the person saves and loads back (store plus the `ui-profiles` card: save, load, update, rename, delete with Undo). | `createProfiles`, `profilesCard` | `saved-profiles.test.mjs` |
| `dry.mjs` | `?dry`: import first and nothing is saved (storage writes, non-GET fetch and beacons become no-ops). | `installDry`, `isDry` | `dry.test.mjs` |
| `anchor-box.mjs` | The 3x3 anchor model for boxes on a screen, pure: the anchored point stays fixed on resize (top-right box: narrower keeps the right edge, wider grows left), changing the anchor never moves or resizes the box, percent and offset conversions, clamping. | `ANCHORS`, `anchorFraction`, `anchorName`, `anchorPoint`, `resizeFromAnchor`, `moveToPoint`, `moveAnchor`, `toPercent`, `fromPercent`, `clampBox`, `offsetFromAnchor`, `boxFromOffset` | `anchor-box.test.mjs` |
| `number-field.mjs` | A number box + slider setting: type, wheel (Shift x10), arrows, clamp, min/max shown. | `numberField`, `snap`, `stepValue`, `parseTyped`, `wheelValue` | `number-field.test.mjs` |
| `anchor-grid.mjs` | 3x3 anchor radio picker with arrow-key movement. | `anchorGrid`, `moveFocus` | `anchor-grid.test.mjs` |
| `kit.mjs` | Shared component kit: small, data-driven render functions used by every web app. | `esc`, `fmt`, `badge`, `button`, `sortRows`, `bindSort` | none yet |
| `listing-info.mjs` | Where to find a listing: how long ago, channel, room, map, who sells it and the shop name. One format for every app. | `whereText`, `listingInfo`, `listingInfoView` | none yet |
| `live-reload.mjs` | Live reload for every local app: the page asks its own server for a build token every 1.5 seconds. When the token | `initLiveReload` | none yet |
| `load-math.mjs` | DOM-free maths for the page loader (loader.mjs): percentage and estimated time left from the steps done so far. | `percent`, `estimateRemainingMs`, `formatRemaining`, `createProgress` | `load-math.test.mjs` |
| `loader-css.mjs` | Styles of the one page loader (loader.mjs). Added through adoptCss so every app and theme (MSClassic, Personal, Monoframe) gets the | `LOADER_CSS` | none yet |
| `loader.mjs` | THE loader for every MSClassic page and app (and Personal / Monoframe where they load from the hub): one ring, the percentage, | `startLoad`, `activeLoad` | none yet |
| `loading.mjs` | Page-level front for the one shared loader (loader.mjs). shell.mjs starts it as the page opens; apps may call `loading.step(text, 0..1)` | `loading` | none yet |
| `map-mob-picker.mjs` | Pick a monster by walking the game's own map list: region, then street, then map, then the monsters that live there (with their pictures and parameters from the | `groupMaps`, `mountMapMobPicker` | `map-mob-picker.test.mjs` |
| `maple-num.mjs` | Sprite digits for counts, levels and prices (MapleStory look). Needs the atlas css (themes/maplestory.css loads it). | `digitsOf`, `num` | `maple-num.test.mjs` |
| `math-logic.mjs` | A "Math and Logic" panel: the equations and decision rules an app uses, written out, with the live numbers that feed them. | `mathLogicHtml`, `mathLogicView`, `mathPanelView`, `addMathPanel`, `addMathTab` | none yet |
| `no-dom.mjs` | Lets node:test import screen modules: lit-html reads `document` when it loads. In a browser this does nothing. | (side effects only) | none yet |
| `parts.mjs` | Small page parts as lit-html templates: the same markup and classes as bento.mjs tile() and chip(), for pages drawn with lit. | `tileView`, `badge`, `statusBadge` | none yet |
| `pickers.mjs` | Page-drawn drop-downs and date pickers. | `enhanceSelect`, `enhanceDate`, `initPickers` | none yet |
| `piece-picker.mjs` | Piece picker (after msclassicfashion.com's style studio): worn pieces on the left, every piece on the right with | `renderPiecePicker` | none yet |
| `price-range.mjs` | Price range: lowest and highest price, each as a slider AND a number box that follow each other. | `priceRangeHtml`, `priceRangeView`, `bindPriceRange` | none yet |
| `qr.mjs` | A small QR code maker with no dependencies (works in the browser and in Node). | `QR_MAX_BYTES`, `qrMatrix`, `qrPath` | `qr.test.mjs` |
| `report-bug.mjs` | "Report": a button that files a bug, a feature request or an unexpected effect on GitHub, from inside the app. | `REPOS`, `issueUrl`, `BUG_SVG`, `openReport`, `mountReportBug` | none yet |
| `save.mjs` | Instant saves: the screen changes the moment you click, the server is told in the background, | `saveInstantly` | `save.test.mjs` |
| `saved-filters-hub.mjs` | Saved stat filters kept on the hub (D1): the same list in Sin Builder, Market and later the extension panel. | `loadHubFilters`, `saveHubFilters`, `mergeSaved` | `saved-filters-hub.test.mjs` |
| `scan-builder.mjs` | Scan builder: choose scrolls or equipment (grouped like MapleStory), see how much of it the hub already holds, and start the extension. | `mountScanBuilder` | none yet |
| `scroll-market.mjs` | What a scroll really costs and whether it can be bought right now. The hub's "usual price" is a typical SOLD price: it says nothing | `scrollMarket`, `scrollPrice` | none yet |
| `scrolls-catalog.mjs` | Which scrolls exist for which slot and stat, their odds and what they cost. Pure functions. | `TIERS`, `FAMILY`, `STAT_LABEL`, `LAB_STATS`, `SIN_STATS`, `statsFor`, `norm`, `scrollSet` | none yet |
| `server-log.mjs` | Sends this page's errors to the suite log (/api/log on the same server), so they can be read in one place: | `createQueue`, `logToServer` | `server-log.test.mjs` |
| `shell.mjs` | The shell every MSClassic app shares: one header, one View menu, one footer, one way to change settings. | `initShell` | none yet |
| `site-kit.mjs` | Site kit: the behaviour for front pages that are websites (with /shared/design/site.css). | `toast`, `download`, `vcard`, `initSite` | none yet |
| `skeleton.mjs` | Skeleton screens: grey shapes where the content will be, instead of a spinner, so the page keeps its layout | `skeleton` | none yet |
| `skill-build.mjs` | Skill build: a character's skills per job with the skill points it can spend. One table for every app (Sin Builder, Maple Watch). | `loadSkillBuild`, `fitLevels`, `usedSP`, `buffSeconds`, `fmtSeconds`, `skillBuildView`, `bindSkillBuild` | none yet |
| `source-bar.mjs` | Source bar: says where a set of data came from, how old it is, and gets new data through the Chrome extension. | `ageInfo`, `mountSourceBar` | none yet |
| `stat-filter-view.mjs` | The multi-stat filter as a UI part (D1). statFilterView({ filter, perPoint, saved, ... callbacks }) draws: "All / Any of these", one row per rule (stat, how, number), | `loadStatFilter`, `storeStatFilter`, `statFilterView` | none yet |
| `stat-filter.mjs` | Multi-stat filter (D1): the maths behind "LUK at least 3 AND W.ATK at least 20, cheapest per W.ATK point first". No DOM, so the same code filters items in | `OPS`, `STATS`, `EMPTY_FILTER`, `statOf`, `normalizeFilter`, `toHubRules`, `matches`, `pricePerPoint` | `stat-filter.test.mjs` |
| `stat-window.mjs` | Character stat window: coloured labels and cream cells, like the game's Character Stat window. | `renderStatWindow` | none yet |
| `suite-bar.mjs` | A slim menu bar for the Personal suite apps (Planner, Resume Builder, Invoices and Quotes, Splitter): links to each app, and a Storage | `PERSONAL`, `mountSuiteBar`, `storageDialog` | none yet |
| `suite-prefs.mjs` | Preferences every app of a suite shares: theme (dark / light) and language (en / nl). | `getPref`, `setPref`, `applyPrefs`, `tr` | none yet |
| `table-math.mjs` | Sorting and filter choices for every shared table (table-view.mjs tableView()). No page needed. | `valueOf`, `sortText`, `sortRows`, `pickLists`, `filterRows` | `table-math.test.mjs` |
| `table-scroll.mjs` | Feedback for tables that scroll inside themselves (design/forms.css makes every .table-wrap scroll after about 20 rows): | `initTableScroll` | none yet |
| `table-view.mjs` | The shared sortable table, drawn with lit-html (the safe, fast way; it replaced the string table() of bento.mjs): | `tableView` | none yet |
| `table-window-view.mjs` | The windowed body of tableView() (ROADMAP C5): a directive that owns the scroll box, the header, the filter bar and only the rows in view. | `winTable` | none yet |
| `table-window.mjs` | Windowed ("virtual") rows for big tables: the maths, with no page needed (table-view.mjs draws it). | `WINDOW_AT`, `windowRange`, `layoutPieces`, `moveRow`, `scrollToRow`, `missingRange` | `table-window.test.mjs` |
| `tooltip.mjs` | Tooltips for every element with a title (or data-tip), drawn by the page instead of the browser: | `setTip`, `hide`, `initTooltips` | none yet |
| `tree-table.mjs` | Grouped table for any app: a tree of groups and items drawn as one table (lit-html templates). | `visibleRows`, `toggleView`, `treeTableView` | none yet |
| `ui.mjs` | Shared UI helpers used by every web app: theme toggle, tabs, menus, range controls, escaping. | `esc`, `initTheme`, `initTabs`, `selectTab`, `CHEV`, `initPanels`, `initMenus`, `rangeControl` | none yet |
| `variant-panel.mjs` | Clean stat variants of one equip (below average, base, above average) and what each is worth to buy, scroll and resell. | `mountVariantPanel` | none yet |
| `view.mjs` | The one way to draw HTML in every app: lit-html templates (shared/vendor/lit-html, see scripts/vendor-update.mjs). | `draw`, `fresh`, `sty` | none yet |
| `worker-url.mjs` | Trusted Types: the page's CSP only lets named policies turn strings into script URLs. This is the one policy for | `workerUrl` | `worker-url.test.mjs` |

## Adding a part

1. Check this file and `UI-DATABASE.md`. 2. Build it in `shared/design` or `shared/js` with options. 3. Add a `*.test.mjs` for its logic (no DOM). 4. Add its row here (and a how-to in `UI-DATABASE.md` if it needs one). 5. The app only calls it.

### Suite settings (see LAYOUT.md "Token layers and theming")

`shared/js/suite-config.mjs` is the one file where the owner configures each suite's look in code (colours per light and dark mode, density, motion, default menu, width mode). How to theme a suite: edit `shared/js/suite-config.mjs`, run `node scripts/check.mjs`; example in `LAYOUT.md`. `suite-settings.mjs` applies it (`initShell` calls it; an app never reads or writes it), `contrast.mjs` checks WCAG contrast, and `design/behaviors.css` implements density, motion and width mode. There is no visitor-facing theme setting.

### Alert layout editor (Maple Watch)

`msclassic/apps/hub/web/js/alert-layout.mjs` (`mountAlertLayout(root, { title, label, id, values, onSaved })`): one editor for how an alert is drawn (icon and key linked, place top/bottom/left/right/overlap, order, scale, text) with a live canvas preview that plays the real animation (12 frames a second at most, only while shown, still with reduced motion). Buff alerts and HP/MP alerts share ONE saved design (`design` in `/api/overlay`, drawn by MWatch with the same renderer `AlertRender.Draw`); it is mounted on the Buffs and on the Vitals tab, and `reload()` re-reads the saved layout so two editors never overwrite each other. Next to it: `overlay-parts-card.mjs` (`mountOverlayParts`: on/off of buff alerts, HP alert, MP alert and the HP/MP/EXP readout, readout together or each on its own, and the parse rate slider 1 to 10 with the measured cost) and `parse-rate-store.mjs` (the effective rate the readers follow). Pure parts: `maple-watch/formulas/overlay-config.mjs` and `parse-rate.mjs`.

## Header icon buttons (`hdr-icon`)
Menu tool buttons (Layout, Arrange, corner style, theme, Report) show only the glyph: `class="btn btn--ghost btn--sm hdr-icon"` plus `aria-label` and `title`. Size 2 rem square (32 px). Rows `.hdr-row--buttons/--cursor/--status` reflow by menu position and collapsed state; see `LAYOUT.md` "Header tools, narrow menus and section frames". Section body inset: one `--tile-pad`, nested sections and tab panels add none.

## Columns, bars, cards and form helpers (app CSS clean-up, 2026-12-22)
| Component | Classes | What it does |
| --- | --- | --- |
| Columns | `.ui-cols` (+ `--3`, `--4`, `--5`, `--tight`, `--pairs`) | equal columns that stack on a narrow screen (`--pairs` keeps two); in `design/layout.css` |
| Cells | `.ui-cells` | auto-fill grid of small cells (6.5 rem) |
| Button row | `.cluster` (+ `--spaced`, `--end`, `--push`, `--full`) | wrapping row of buttons: room below, bottom-aligned, pushed right, full width |
| Card | `.ui-card` (+ `--pad`) | plain boxed surface (panel colour, border, corner); `--pad` adds padding and h2/h3 spacing |
| Bar | `.ui-bar` (+ `--xs/--thin/--sm/--lg`, `--pill`, `--line`, `--faint`, `--grow`) | progress track with a fill child; colour with `--bar-fill`; in `design/components-media.css` |
| Form helpers | `.ui-form`, `.ui-form--tight`, `.ui-file-btn`, `.select--auto`, `.input--num`, `.cell-input`, `.link-btn`, `.icon-btn--danger`, `.tabs__divider` | fields fill their column; file button; table-cell input; text-looking button (`design/forms.css`) |
| Tabs | `.tabs--stretch` | tabs share the full width on a narrow screen |
| Chip | `.chip--pill`, `.chip--accent`, `.chip--tag` | round chip, accent border, chip with an inner remove button |
| Stats | `.stats--compact` | narrower stat columns |

| Overlay editor (frame, handles, aura list, property sections, session bar) | `.ui-overlay`, `.ui-overlay__frame`, `.ui-handle`, `.ui-readbox`, `.ui-aura-list`, `.ui-aura`, `.ui-prop`, `.ui-sessionbar` | WeakAura-style editor layout: screen frame with handles over a picture, list and property sections on the side, a session bar. CSS `design/components-overlay.css`; the hub's `web/js/overlay-*.mjs` call it. | `overlay-frame-math.test.mjs`, `overlay-store.test.mjs`, `overlay-presets.test.mjs` (hub) |
| Editor extras | `.ui-topline` (save line stacked over the share chip), `.ui-parts`/`.ui-part` (parts in columns), `.ui-aura__pick`, `.ui-sound`, `.dlg--wide`/`.dlg-head`, `.ui-stagewrap[data-cta=top]`; in `design/components-overlay.css` |

`canvas-text.mjs` (`drawFxText`, `measureFxText`): sharp canvas lettering in a real font with an optional dark outline, drop shadow and glow; `y` is the top of the digits and `size` their height. Test `canvas-text.test.mjs`.

## Canvas editing parts (group L, Maple Watch overlay editor; names are generic)

CSS in `design/components-canvas.css` (loaded by `ui.css`): `.ui-canvas`, `.ui-canvas-item` (+ `.is-selected`, `__label`), `.ui-canvas-handle`, `.ui-canvas-guide`, `.ui-aspect-host`, `.ui-aspect-frame`, `.ui-aspect-tools`, `.ui-section-card` (+ `__head`, `__title`, `__hint`, `__basic`, `__advanced`, `__toggle`), `.ui-field-row` (+ `__reset`).

| File | What it does | Main exports | Test |
| --- | --- | --- | --- |
| `canvas-select.mjs` | Pure pointer and keyboard state machine for canvas items: select on pointerdown, drag after a 3 unit threshold, 8 anchor-aware resize handles (the edge follows the pointer, the anchor point stays), the click after a drag is swallowed so the selection and position survive, selection clears only on Escape or a click on empty canvas, Shift multi-select, arrow nudge (Shift x10, Alt /10), Tab, Delete, Ctrl+Z/Y, Escape cancels a drag. Options in ctx: `bounds`, `anchor(id)`, `snap`, `min`, `step`, `ids`. | `initialState`, `step`, `resizeByHandle`, `HANDLES` | `canvas-select.test.mjs` |
| `canvas-select-dom.mjs` | Binds the machine to a host: pointer capture, swallowed click, keyboard, blur cancels; items carry `data-item`, grips `data-handle`. | `bindCanvasSelect`, `itemHandles` | tested through the machine; browser check at 1440 and 3840 |
| `canvas-snap.mjs` | Snap a box to bounds edges and centre and to other boxes; returns guide lines. Alt disables in the binder. | `snapBox` | `canvas-select.test.mjs` |
| `undo-stack.mjs` | Undo/redo history (limit 50, `merge` key joins a run of nudges). | `createHistory` | `canvas-select.test.mjs` |
| `aspect-frame.mjs` | Preview frame with a locked real aspect ratio and one scale factor `k` (never squeezed); playback Play start, Play finish, Loop, Slow (quarter speed) through `onFrame({ frame, ctx: {w,h,k}, phase, at })`; prefers-reduced-motion plays nothing (option `reducedMotion` overrides). | `fitAspect`, `scaleFactor`, `initialPlay`, `playStart`, `setSlow`, `tick`, `mountAspectFrame` | `aspect-frame.test.mjs` |
| `section-card.mjs` | Section card with Basic fields and an Advanced disclosure button (`aria-expanded`, `aria-controls`); open state remembered per section key in a `store` ({get,set}, e.g. the central store; memory fallback). | `sectionCard`, `isAdvancedOpen`, `toggleAdvanced`, `memoryStore` | `aspect-frame.test.mjs` |
| `field-row.mjs` | One-line field: label, number box, unit, Reset button that is enabled only when the value differs from the default. | `fieldRow`, `isDefault`, `resetValue` | `aspect-frame.test.mjs` |
| `style-clipboard.mjs` | Copy chosen groups of one style to another object without touching other keys (deep clone, pure). | `copyStyle`, `pasteStyle` | `aspect-frame.test.mjs` |
| `canvas-editor.mjs` | Locked-aspect frame with a picture layer (1 fps), a paint layer (up to 30 fps while visible) and selectable items with 8 handles, driven by canvas-select (press selects, release keeps selection and position). Caller maps items to boxes and writes boxes back. | `mountCanvasEditor` | browser check at 1440 and 3840 (machine tested in `canvas-select.test.mjs`) |
| `zoom-loupe.mjs` | Wheel zoom around the pointer (1x to 16x, never leaves the frame), pan, and a pixel loupe (nearest neighbour, 8x, crosshair, pixel grid, box edges) shown while a handle is dragged. `canvas-editor` options `zoom`, `loupe`, `pictureMs`; also a live x/y/w/h readout, aria-live announcements, a "?" shortcuts list, Ctrl+D / Ctrl+A / Enter events, + - 0 zoom keys, inner "found" boxes. | `zoomAt`, `panBy`, `loupeRect`, `createLoupe` | `zoom-loupe.test.mjs` |
| `preview-rate.mjs` | Pictures a second the preview needs (Auto follows headroom 12/8/4/1, Low 1, Smooth 15, 0 when hidden); readers run separately. | `previewFps`, `previewLine` | `preview-rate.test.mjs` |
| `preview-sample.mjs` | Stand-in picture with named regions for an empty preview, and the next unfinished step. | `drawSample`, `nextStep` | `preview-sample.test.mjs` |
| `setup-steps.mjs` | First-run checklist (`.ui-steps`): done, next and to-do; gone when all done. | `setupSteps` | `preview-sample.test.mjs` |
