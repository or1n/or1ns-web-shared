# Shared UI/UX database

The one place for interface parts, their options (variants) and best practice. Every web app in `web-apps/` takes
its parts from here. An app keeps only what is specific to its data and maths. How to start an app and how every
module is called: [`README.md`](README.md).

## The rule (mandatory)

1. Before writing any UI, check this file. If a part exists, use it. Pass options; do not copy or fork it.
2. A part that two or more apps could use goes here, not in an app's own CSS or JS. Add it with its variants and an example.
3. An app's own CSS holds only its own look (a layout choice, a value such as `--view-display`, a colour of its own).
   Its own JS holds its data, maths and server. Maths, prices, data files and formulas never go here.
4. Changing a default changes every app. Add a new option or variant instead of changing behaviour an app relies on.
5. Each part lists the apps that use it, so a change can be checked everywhere.
6. Newest wins: when two versions of a part exist, the Sin Builder's is the reference; the others are moved onto it.
7. Draw HTML only with `js/view.mjs` (lit-html): `render(html\`<p>${name}</p>\`, host)`. Values are always text, events are
   `@click=${fn}`. No new `innerHTML`, `insertAdjacentHTML` or inline `onclick`; the check counts them and the count may only go down.
8. Maths lives in its own module with no DOM (`formulas/`, `lib/`, or an app's `*-math.mjs`) and has a `*.test.mjs` next to it.
9. Saved settings go through localStorage as before; the shell's `central-store.mjs` keeps them in the hub (suite keys shared).
   Server-side JSON files are written with `node/versioned-json.mjs` (schema number and migrations).
10. Ship a change with `node scripts/release.mjs <folder> "message"`: it runs tests, type check and lint, bumps `VERSION`, refreshes the local `?v=` tags, commits only the named files and pushes (`--no-push`, `--skip-check` exist).

## Layers

| Layer | Files | Holds |
| --- | --- | --- |
| Bundle | `design/ui.css` | the whole design in one link, in the right order (MapleStory apps: Wiki, Sin Builder, Scroll Lab, Market, NX Portfolio) |
| Tokens | `design/tokens.css` | colours (light and dark), type, space, sizes, corners, motion |
| Themes | `design/themes/maplestory.css` | the MapleStory colours, light and dark, incl. `--hp` `--mp` |
| Layout | `design/layout.css` | page frame, bento grid, tiles (`.tile-surface`), stacks, clusters; grid items may shrink so a page never grows sideways |
| Components | `design/components.css` | buttons, fields, tabs, tiles, badges, rank lists, eye button, avatars, charts, views, KPIs, dialogs, toasts |
| Forms and tables | `design/forms.css` | styled inputs, steppers, sliders, dropdowns, the table (`.table-wrap > .sort-table`) and its options |
| Shell | `design/shell.css` | header, View menu, app switcher, footer |
| Game windows | `design/maple-ui.css` | equipment window, stat window, pixel item icons |
| Plans | `design/decision.css` | decision trees, outcome bars, KPI blocks |
| Behaviour | `js/*.mjs` | tabs, menus, panels, sorting, tooltips, feedback, dialogs, history, drag, charts, cursor, CSV, hub client |
| Server | `node/*.mjs` | safe static serving, JSON bodies, local-only guard, atomic writes |

Apps with their own neutral theme (app inventory, planner, CV, invoices) link `tokens.css`, `layout.css`, `components.css`
and `forms.css` instead of `ui.css`, and so get the same parts in their own colours.

## Parts, with variants

### Page and layout

| Part | Where | Variants / options | Used by |
| --- | --- | --- | --- |
| View | `.view` | an app sets `--view-display` (block / flex / grid) and `--view-gap` on `:root` | pots, cash, sin-builder, scroll-lab |
| Tile | `.tile-surface` + `.tile__head/__body/__foot`, `.tile--wide/--span-2` | collapsible via `details.panel` + `CHEV`, `collapse.mjs` | all |
| Stat tiles | `.stats > .stat`, `.is-up`, `.is-down` | label, value, note | pots, cash |
| KPI boxes | `.kpis` / `.kpi` | grid of key figures | sin-builder, scroll-lab |
| Form row | `.form-row` | fields aligned on the bottom edge | sin-builder, scroll-lab |
| Form grid | `.form-grid` | auto-fill columns, no breakpoints | planner |
| Row editor | `.row-edit` | name, amount, button; stacks in narrow containers | planner |
| Slot grid | `.slot-grid`, `.slot`, `.slot__label`, `.slot-pair` | framed slots (equipment-style); pair of fields | planner |
| Text roles | `.text-warn`, `.text-big`, `.tile__sub`, `.muted` | warning, emphasised result | planner |
| Footer | `footer.mjs` `renderFooter` | sources with age, app list, credits | all |

### Controls

| Part | Where | Variants / options | Used by |
| --- | --- | --- | --- |
| Button | `.btn` | `--primary`, `--ghost`, `--danger`, `--block`, `--sm`, `aria-pressed` | all |
| Icon button | `.icon-btn`, `.icon-btn--soft` | soft style, disabled with reason | pots, cash |
| Eye (hide / show) button | `bento.mjs` `eyeButton` | `size` sm / md / lg, `overlay` (corner of its parent), icon shows the state, hover red / green, focus ring, `aria-pressed` | pots, scroll-lab |
| Field | `.field`, `.field__label` | any input inside a label | all |
| Stepper (− / +) | `.stepper` (made by `inputs.mjs`) | `data-stepper="fill sm"` on the input or a container; `--stepper-btn`; `.is-changing` | all |
| Slider, dropdown, date | `inputs.mjs`, `pickers.mjs` | page-drawn so the theme cursor stays visible; wheel works; `data-native` opts out | all |
| Tabs | `.tabs`, `.tab`, `initTabs(nav, onSelect)` | arrow keys, `selectTab` | all |
| Segmented / filters | `.seg`, `.seg__btn`, `.filters` | on/off chips, range control (`ui.mjs`) | pots, cash, scroll-lab |
| Badge / tag / pill | `.badge` | colours `--good --warn --bad --info --muted --event --hp --mp --ratio --shop`; `--sm`, `--solid`, `--after`, `--delta` (+ `is-up` / `is-down`); `.delta.is-good / .is-bad` | pots, cash, sin-builder |
| Cursor size | `.cursor-size` | slider + value | View menu, cash, pots |

### Data display

| Part | Where | Variants / options | Used by |
| --- | --- | --- | --- |
| Table | `.table-wrap > .sort-table` (`forms.css`) | `sort-table--sticky` (`col-icon col-name col-action`), `--rows` (icon-height one-line rows), `--table-min`; row states `is-new is-owned is-missing`, `td.is-good`, `tr[draggable]`; sortable titles `.tt-sort` with ▲ / ▼, `aria-sort`; numbers `.num` | all |
| Table builder | `table-view.mjs` `tableView({ columns, rows, sort, empty, filters, fit, rowKey, rowId })` (lit-html); sort and filter maths in `table-math.mjs` | `cell(row)` returns a lit template or a plain value (always text, never parsed); `rowKey` keeps rows' elements when they move; `rowId` makes rows clickable and reachable with Tab (`tr.row-click[data-id]`); filter box and pick lists from 8 rows. It replaced the string `table()` of `bento.mjs`; a table with no `bindSort` still sorts and filters in the page | all |
| Page parts | `parts.mjs` `tileView(title, body, { sub, id, cls, tools })`, `badge(text, tone)`; `price-range.mjs` `priceRangeView`; `listing-info.mjs` `listingInfoView` | the lit-html forms of `tile()`, `chip()`, `priceRangeHtml()` and `listingInfo()`: same markup and classes | compass, wiki |
| Drawing | `view.mjs` `draw(template, host)` / `fresh(template, host)` | `draw` updates only what changed (sorting, filtering, typing keeps focus); `fresh` builds a whole view new, as innerHTML did, for views that set their own listeners each time they open | all |
| Windowed table (C5) | `table-view.mjs` options `windowed`, `rowHeight`, `overscan`, `label`, `selected`, `total` + `onRange`, `rowTpl` / `headTpl` / `appSort` / `tableClass` / `wrapClass`; `tree-table.mjs` `treeTableView({ windowed })`; maths in `table-window.mjs` (`windowRange`, `layoutPieces`, `moveRow`, `scrollToRow`, `missingRange`), view in `table-window-view.mjs` | From 150 rows (`WINDOW_AT`) only the rows in view plus overscan are in the DOM, spacer rows keep the scroll height; sticky header, `aria-rowcount` / `aria-rowindex`, scroll region is focusable, arrows / PageUp / PageDown / Home / End move between rows, the focused row stays in the DOM; `selected` (a `rowId`) stays marked while scrolled out; sort and filter run in memory over all rows (filter box and pick lists keep working); with `total` + `onRange` the list is server paged: unloaded rows show as placeholders, `onRange({start,end})` asks the hub (`paged()`), sort and filter are the server's job. Rows must be one line high (measured, or `rowHeight`). Apps whose code reads table rows from the DOM must keep their own list (NX Portfolio keeps `shownNames`) | all |
| Grouped table | `tree-table.mjs` `treeTableView` | the same table plus tree rules (`.tree-table`); `tableClass` passes table options (for example `sort-table--rows`); groups are one `<tbody>` each, open / close toggle | cash, app inventory |
| Table + cards | `kit.mjs` `dataView` | one data source, CSS picks table or cards | planner |
| Rank list | `.rank-list` + `.rank-item` | `--card` (people: picture, medal), `--row` (items: icon, clickable); states `is-me is-selected is-good`; medals `--medal-1..3` | cash, pots |
| Chart | `chart.mjs` `renderSeriesChart` | `unit`, `digits`, `xMin/xMax`, `dots`, `dense` (date and value lines, 25% padding), `thin` (hairlines), `off` / `focus` (10% opacity), `onSeriesClick`; helpers `seriesColor`, `pointsTable` | cash, pots |
| Character tile | `.avatar-tile` + `.character-view` | `--round`, `--cv-size`, `character-view--sm / --lg`; `.avatar` is the small round profile picture | sin-builder, cash |
| Source bar | `source-bar.mjs` `mountSourceBar` | where data came from, its age, get new data through the extension | pots, cash, sin-builder |
| Listing info | `listing-info.mjs` | how long ago, channel, room, seller | scroll-lab, sin-builder |

### Plans and game windows

| Part | Where | Variants / options | Used by |
| --- | --- | --- | --- |
| Decision tree | `decisionTree(node)`, `decision.css` | left-to-right pass / fail plan; tones `action`, `good`, `sell`, `bad`; repeats shown as "same as card N" | scroll-lab |
| Outcome list | `outcomeList(rows)`, `.outcomes` | every way something can end: probability, bar, what happens, value | scroll-lab |
| Step head | `stepHead(n, title, sub)` | numbered section heading | scroll-lab |
| KPI block | `kpiBlock(items)`, `.kpis--block` | big value + label, tone `good` / `bad` | scroll-lab |
| Maple button | `.ms-btn` (`design/maple-ui.css`) | states normal / hover / pressed / disabled; `aria-busy="true"` shows progress; sprite frame in `data-ui-style="maple-pixel"`, flat tokens otherwise; size by `--ms-scale` (any factor, pixelated) | hub item page |
| Maple tabs | `.ms-tab[aria-selected]` | on / off tab; sprite fill in maple-pixel mode | maple-ui demo |
| Maple window | `.ms-window` + `.ms-window__bar` + `.ms-window__body` | title bar (drag-bar sprite) and 9-slice frame; `.tile-surface.ms-window` keeps a flat frame for data tiles | hub |
| Maple panel | `.ms-panel` | framed block without a title bar; 9-slice `frame-tip` sprite in maple-pixel mode | hub item page |
| Maple tooltip | `.ms-tip` | gold-edged tooltip frame; 9-slice sprite in maple-pixel mode | extension, hub |
| Item slot | `.ms-slot > img`, `--ms-slot` (size in game px, default 36), `data-grade` 1 to 4 (inner edge tint) | one item icon in a framed square; the icon is the hub's own `/data/icons/game/<game id>.png`, scaled pixelated | hub item page |
| Gauge, check, select, digits | `.ms-gauge > i[--p]`, `.ms-check`, `.ms-select`, `.ms-num > .ms-d0..9` | percent via `--p`; digits are atlas sprites | loaders, hub |
| Item link | `js/item-link.mjs` `itemHref({ id, name })`, `itemLink(item, text?)` | `<a class="item-link">` to `/hub/item.html?id=` (or `?name=`, looked up by exact name); text defaults to the name | market, sin-builder, scroll-lab |
| Item icon | `js/item-icon.mjs` `itemIcon(item, { size, frame, grade, alt, eager, href, cls })`, `iconSrc(raw)` | The game-extract picture through the hub (`/data/icons/game/..`, `/api/icon?src=`; other sites give none): lazy, crisp pixels, a dashed "?" box when missing or on load error, optional `.ms-slot` frame and grade. Art credit: Nexon | scroll-lab, sin-builder, market, nx-portfolio, hub wiki and item page |
| Equipment window | `equip-window.mjs` | slots, picker per slot, price, stats | sin-builder |
| Stat window | `stat-window.mjs` | coloured labels, cream cells, editable rows | sin-builder |
| Piece picker | `piece-picker.mjs` | filters refresh live; `always` / `pin` pieces | sin-builder |
| Gender setting | `gender.mjs` | one male / female / any choice for every app (also the hub pref `gender`) | scroll-lab, sin-builder, extension |
| Fresh listings | `fresh-listings.mjs` | buying looks at the last hour; older listings only set prices | scroll-lab, sin-builder |
| Icon toggles | `design/components.css` `.icon-toggles > .icon-toggle[aria-pressed]`, `.cols-4`, `.skill-row` | `--sm`; one or none per group; 4 columns that fold to 2 and 1 | sin-builder |
| Item pool picker | `js/item-pool.mjs` `mountItemPool(host, { items, storeKey, presets, groups, onChange })` | sortable table; name / stat search; types as on/off chips in columns of related slots (`groups`, `.pool-groups`) with All / None; class chips (Any = all-class); optional stats column; no dropdowns; level range, click an icon or row to pick, picked icons in a strip above (click to drop), presets, pick / drop all shown, clear | sin-builder |
| Stat filter | `js/stat-filter-view.mjs` `statFilterView({ filter, perPoint, saved, onFilter, onPerPoint, onSaved })`; maths in `js/stat-filter.mjs` (`matches`, `filterRows`, `pricePerPoint`, `describe`, `savedFilters`) | all / any of several conditions (stat, how, number), "price per point of" a stat, saved filters (load, save by name, delete); owns no state (the caller keeps the filter; `loadStatFilter` / `storeStatFilter` keep it in localStorage). Options: `stats` (the stat list), leave `onPerPoint` / `onSaved` out to hide those controls. | Sin Builder (inside the item pool picker: give items `statValues` and `price`), Market (Stat hunt tile); saved filters on the hub with `js/saved-filters-hub.mjs` (`loadHubFilters`, `saveHubFilters`, `mergeSaved`); next: extension panel |
| Clean variants panel | `js/variant-panel.mjs` `mountVariantPanel(host, { itemId, slot, stats, target, scrolls })` | below average / base / above average rows per stat, buy price, worth after the best scroll plan, flip profit, expected gain, every slot-1 scroll; optional target route, optional app scroll set | hub, scroll-lab, sin-builder |

### Behaviour

| Part | Where | Variants / options | Used by |
| --- | --- | --- | --- |
| Shell | `shell.mjs` `initShell` | header, View menu, app switcher, footer, controls, cursor, loading, live reload | all |
| Dialog | `dialog.mjs` `ask()` | confirm, prompt, `wide` for charts | cash, sin-builder |
| Instant save | `save.mjs` `saveInstantly({ apply, undo, send, what, key, wait })` | screen changes on click; on a server refusal the change is undone and an error toast says why; `key` + `wait` sends only the newest of quick edits | all |
| Skeleton | `skeleton.mjs` `skeleton({ rows, cols } or { lines })`; CSS `.skel` in `design/components.css` | grey layout shapes instead of a spinner while data loads; one "Loading" for screen readers; no motion with reduced-motion | all |
| Data states | `data-states.mjs` `skeletonTable({ rows, cols })`, `emptyState({ kind: "filtered"|"none", what, hint, onClear })`, `errorBanner({ message, requestId, onRetry })`, `freshnessBadge({ source, updatedAt, staleAfterMs })`; CSS in `design/components.css` | loading, empty (no matches vs no data yet), error with request id, and stale-data badge | Market, NX, Sin Builder |
| Worker URL | `worker-url.mjs` `workerUrl("/hub/x.js")`; Trusted Types policy `app-worker` is listed in the CSP in `node/guard.mjs` | the only way to start a Web Worker under Trusted Types; same-origin `.js` files only | Maple Watch |
| Server input | `node/schema.mjs` `readJson`, `parseJsonSafe`, `check(s.object({...}), body)`, `pick(rows, fields)` | safe JSON (no `__proto__`, depth and size caps), checked fields only, chosen fields out; bad input answers 400 | every server |
| Report | `report-bug.mjs` `mountReportBug`, `openReport(app, kind)`; server `node/issue-report.mjs` `routeIssueReport` | bug / feature / unexpected effect, screenshot with pen, arrow, box, blur, text, undo; similar-issue check; offline queue; no-hub fallback to GitHub form | all (shell) |
| Tooltip | `initTooltips()`, `setTip()` | every `title` becomes a tooltip | all |
| Feedback | `feedback.mjs`: `busy`, `setEnabled`, `flash`, `toast`, `track`, `jobsView` | long jobs, unavailable-but-explained controls | pots, cash |
| Undo / redo | `history.mjs` `createHistory` | `limit`, `bindKeys` | cash |
| Drag and drop | `drag.mjs` `initReorder`, `initDropZone` | keyboard Alt+↑/↓ | cash |
| Cursor | `cursor.mjs` `initCursor` | theme `maplestory` or `system` | all |
| Loading screen | `loading.mjs` `loading.start/step(text, 0..1)/track/done` | a thin front for the ONE page loader (`loader.mjs`); `shell.mjs` starts it as the page opens; fractions are for stages without a count and are ignored once counts are given | all |
| Page loader (the only loader) | `loader.mjs` `startLoad({ label })` returns `{ step(text, done, total, backendLine), fraction(text, 0..1), track(promise, what), done(), fail(err) }`; a second `startLoad` reuses the one showing; `hub-progress.mjs` `withLoader(label, [[what, (hub) => hub.hub(path)], ...])` (back-end line lists the requests still pending); state and maths in `load-math.mjs` `createProgress()`; CSS `.page-loader` in `design/shell.css` | ring with percentage in the middle, time left from the running average of finished steps ("estimating" until it has a basis), live line of WHAT is loading, back-end line (what the hub is doing); driven by real request/step counts, never a timer; role=progressbar with aria-valuenow/valuetext, aria-live polite; page inert and dimmed; removed after 30 s at most; reduced motion keeps no blur | every MSClassic app and hub page; Personal and Monoframe may use it |
| CSV | `csv.mjs` | number parsing (`9.89M`, `−5%`), file reading | pots, cash |
| Images | `image.mjs` `trimImage` | pad, max | cash |
| Hub client | `hub.mjs` | items, prices, prefs, ask the extension | all MapleStory apps |
| Server guard | `node/http.mjs` `guard`, `serveFile`, `readJson` | local only, page header | pots, cash, planner |

## Best practice

- **Semantic HTML first:** real `<button>`, `<label>` around inputs, `<table>` for tables, `<details>` for disclosures.
- **CSS:** tokens only (no hard-coded colours). Use `var(--space-*)`, `var(--text-*)`. Colours for light and dark live in the theme, never in an app.
- **JS:** ES modules, no build step, no dependencies. Guard every `localStorage` and `fetch` call with try/catch. Keep pure maths in its own module with tests (`node --test` style, no DOM).
- **Feedback:** every control answers: hover, pressed, keyboard focus ring, busy, done, error. Use `feedback.mjs` for actions.
- **Accessibility:** visible focus, `aria-sort`, `aria-pressed`, `aria-live` for status, reduced motion and high contrast already handled by `components.css`.
- **Fluid layout:** a wide table scrolls inside its `.table-wrap`; the page never scrolls sideways. 16px gutter on phones.
- **Copy:** plain words; say what a control does (tooltips via `title`).
- **Data:** never in this library. Data and maths live in each app, with sources in that app's `CREDITS.md`.

## Adding a part

1. Put the CSS in `design/components.css` (or `forms.css` for form and table parts) under a section header that names the part and its variants.
2. Put behaviour in `js/` with a one-line header comment and options as a single object argument.
3. Add a row to the table above with its variants and the apps that use it, and describe the options in `README.md`.
4. Switch at least one app to it in the same change, so the part is proven; remove the app's own copy.
5. A new file under `design/` is added to `design/ui.css`, in order.

## Sorting (mandatory)

Every table header and every sort chip toggles ascending / descending when clicked again and shows the direction with a glyph (▲ / ▼, plus A–Z, 0–99 on chips). Tables use `tableView()` from `js/table-view.mjs` (drawn with `draw()`) + `bindSort()` from `js/bento.mjs`; lists use the piece picker's sort chips. No filter that only orders rows is a dropdown.

## Added parts

- **math-logic** (`js/math-logic.mjs`): options `intro`, `sections[{ title, open, items[{ name, formula, note, live[[label, value]] }] }]`. `addMathTab({ render, label, icon })` adds a "Math and logic" tab to a tabbed or one-page app.
- **bento-layout** (`js/bento-layout.mjs`): options `key`, `cols`, `barHost`, `save`, `load`; per block `data-bento-id`, `data-bento-min`, `data-bento-max`, `data-bento-def`.
- **suite-bar** (`js/suite-bar.mjs`): `mountSuiteBar({ appId, header })` or the `?app=&header=` query on the script URL.
- **qr** (`js/qr.mjs`): `qrMatrix(text)` gives `{ size, rows, version, mask }`, `qrPath(matrix)` one SVG path (draw inside `viewBox="-2 -2 size+4 size+4"`); byte mode, level M, versions 1 to 10 (213 bytes), no dependencies; tests read the codes back. Used by Home Inventory labels.
- **chart** option `xLabel(t)` for charts whose x is not a date.

## Skill build (character skills)

| Piece | Where | Rules | Used by |
|---|---|---|---|
| Skill build table | `js/skill-build.mjs` (`loadSkillBuild`, `bindSkillBuild`, `fitLevels`, `buffSeconds`), `design/components.css` `.skill-build`, `.skill-col`, `.skill-row` | Data only from the hub `/api/skill-build?job&level` (job line, SP per job, max levels, icons, buff seconds per level). Levels are kept by skill name. A level box can never go above the skill's max or the job's SP left (limits from hub `formulas/jobs.mjs`). One column per job of the line (Beginner, 1st, 2nd, …), "SP used of total" in each head. | sin-builder, mwatch |

### Layout rules for character pages
- The character comes first: name, level, job and its skill build sit at the top of the column they belong to, before anything that depends on them.
- Lists that depend on the character (buffs to add, gear it can wear) only show what that character can use, grouped per job of its line, and already know the level and length from the skill build.
- What the user already picked (the preset's buffs) comes after the list to pick from.
- Pick lists use big clickable icon tiles (`.cand` in a `.cgrid`) with the name and the key number (length, level) under the icon; picked tiles are outlined, ones already added are greyed out.
- Tables that must show every column use `table({ fit: true })` with two-line cells: the main value on top, its context (date, "x days ago", status chip) on a second line in `small.muted`.

## Series toggles (chart lines on/off)

| Piece | Where | Rules | Used by |
|---|---|---|---|
| Series toggle | `design/components.css` `.series-toggles > button.chip-toggle[style="--series:<colour>"][aria-pressed]` | One chip per line, in the line's colour. On: swatch filled, coloured outline and glow, check mark. Off: faded, dashed, struck through. "All" and "None" buttons after them. The chosen set is remembered. | market |

## Cursor never disappears

`cursor.mjs` hides the system cursor (`html.has-sprite-cursor`) only while the sprite is drawn. The class is removed on pointer leave, window blur, tab hidden, pointercancel, a touch/pen pointer and a sprite image error. Check: `grep -rn "cursor: *none" shared` must show only that one rule; every `cursor: url(...)` needs a keyword after it.

## Staying in place (keep-position)
`shared/js/keep-position.mjs`. Whatever the user adds, changes or removes stays at the same viewport position, no jump, no scroll reset, focus and caret kept.
- `await keepPosition(root, () => { mutate(); render(); }, { key: id })`: records scrollers and the anchor (focused control, else `[data-key=id]`, else first visible `[data-key]` row), then after the render settles adjusts scrollTop/scrollLeft by the anchor's drift. Nothing moves when it drifted 1 px or less. `fn` runs synchronously, so a sync caller stays sync. Offset maths: `offsetDelta`, `clampScroll` (tested in `keep-position.test.mjs`).
- `reserve(el)` holds a block's height while it reloads (returns a release function); skeletons keep the old size.
- Lists: `repeat(rows, r => r.id, ...)` with `data-key=${r.id}` on each row, fixed row height or `contain-intrinsic-size`; keep `overflow-anchor: auto`; never `scroll-behavior: smooth` on html/body. Only an explicit navigation click may call `scrollIntoView`.
- Used by NX Portfolio (`change()`), Sin Builder (`renderBuild`, `renderStatsOnly`), Scroll Lab (`renderLab`, item group switch), Market (`drawItems`, `drawCrates`), Wiki hub data and unavailable-item pages.

## Speed: caching and first paint
- **Cursor sheet:** `design/cursors/maplestory/sheet.png` + `sheet.json` hold every cursor frame in one image (5 KB, 1 request instead of ~30 frames, 33 KB). `js/cursor.mjs` draws it with one background image and moves `background-position`; same pixel scaling; if the sheet is missing it falls back to the single frames. Rebuild after changing frames: `node shared/scripts/cursors/build-sheet.mjs`. The four CSS fallback cursors (`game/0_0.png`, `1_0.png`, `11_0.png`, `meso_0.png`) must stay separate files.
- **Fingerprinted links (`node/asset-links.mjs`):** `linkedHtml(htmlFile, root, sharedRoot)` rewrites `<script src>` and `<link rel=stylesheet|modulepreload href>` that point to `/shared/**.js|.css` or to a same-folder `.js/.mjs/.css` to `?v=<fingerprint>` at serve time (replaces a hand-written `?v=1`; memoised per page, redone when the page or a linked file changes; own ETag, brotli once). `fileCacheControl` keeps an app file a year only when `?v` is its current fingerprint. JS imports inside modules and `/shared/js/` module entry scripts are deliberately NOT rewritten (one address per module, no double load). The hub's `serveFile` uses both; other suites' apps call the same two functions.
- **HTTP rules for `/shared/` (`sharedCacheControl` in `node/http.mjs`):** `?v=<fingerprint>` equal to the file's current fingerprint = `max-age=31536000, immutable`; a wrong `v` or no `v` on HTML/CSS/JS = `no-cache` (ETag, 304), so dev edits show at once. Pictures and icons = 1 day + 7 days stale-while-revalidate, ETag too. Fonts 1 week. `vendor/` 1 hour. Brotli unchanged. Get fingerprints with `GET /shared/__v?p=js/a.mjs,design/x.css` (max 100 paths). An app's own icon route (for example the hub's `/data/icons`) should use the same `sharedCacheControl`-style header.
- **Layout cache (`js/early-ui.js`):** a plain external script in `<head>` (no inline script). It reads `localStorage["msc.ui.v1"]` = `{ v:1, nav, shape, collapsed }` and the theme cookie, and sets `html[data-theme]`, `html[data-shape]` and `.frame[data-nav|data-collapsed]` before first render. `shell.mjs` writes the cache whenever a choice changes and after it seeds; the hub prefs (`/api/prefs`) remain the truth and update it after load. A missing, broken or other-version value is ignored. Cursor size keeps its own key (`cursor-scale`), section collapse keeps `msc.collapsed.v1`; both are read synchronously at init.
- **Service worker:** not used. HTTP caching above gives the repeat-visit gain; a worker would also pin stale shell files while several agents edit shared files, and `serviceWorker.register` is a Trusted Types sink that needs an extra policy.

## Maple-look kit (ROADMAP E5)

Source of the art: only the hub's own game extract (`msclassic/apps/hub/data/sprites/ui`), built into a private, git-ignored atlas by `hub/tools/build-ui-atlas.mjs`; the committed `design/maple/demo/` holds flat stand-ins. Scaling is free but always sharp (`image-rendering: pixelated`, `--ms-scale`). No 3rd or 4th job art. Options are in the table above (Plans and game windows); colours come from `design/tokens/maple.tokens.json` and reach C# through `MapleTokens.xaml` (MWatch). Everything is class-based or adopted through `js/css-sheet.mjs`, so the CSP needs no inline style.

## Item icons, panels and blue (2026-12)
- **One item icon size:** `.item-icon` is defined once, in `design/components-app.css`, and sized by `--icon-size` (default `--icon-md`, `--icon-lg` for `.item-icon--lg`). `itemIcon(item, { size })` (js/item-icon.mjs) sets `--icon-size` for you. Apps never set `.item-icon { width }`; to change a context set `--icon-size` (sin-builder `.bcell`, `.st-compact`). Icons never shrink (`flex: none`) and stay pixelated.
- **Item name column:** `.icon-cell` (shared) holds icon + name; table cells with it get a minimum width, and `.sort-table--fit` cells break only at word boundaries (`overflow-wrap: break-word`).
- **Panels:** plain `.ms-panel` is palette-based (`--panel`, `--border`). The game's tooltip sprite frame is only on `.ms-panel--game` (equipment window); never put it on content blocks.
- **Blue:** the dark border token `line` is neutral (#363a3e), no blue tint. Blue is allowed only as `--info` / `--mp` / `--st-blue` / item grade 1 (semantic). `design/no-raw-blue.test.mjs` fails when a CSS file gains a raw blue hex beyond `no-raw-blue.known.json`.

## Section anatomy
See [`UI-RULES.md`](UI-RULES.md) section 1: frame, orange header edge to edge (title row 1, subtitle row 2), content inset by `--tile-pad`. Parts: `tileView`, `.tile-surface`, `.tile__head`, `.tile__title`, `.tile__sub`, `.tile__body`, `.tile--plain` (opt-out).

## Component catalog

The list of every component and behaviour is [`COMPONENTS.md`](COMPONENTS.md); this file keeps the how-to. A new part gets a row there.
