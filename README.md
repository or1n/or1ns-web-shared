# Shared UI and UX

<!-- shared:begin -->
> **How this is made.** I'm a software developer (or1n). I build and learn in the open and use AI coding assistants, mainly Claude (Anthropic), to draft, review and explain code. I design, test and decide every change myself. This is stated openly.
<!-- shared:end -->

<!-- credits:begin -->
## Thanks and credits

Open source, and no credit is taken for any dataset. The apps only gather what players can already see, to help players and to learn. Data and art belong to their makers: [cozy.markets](https://cozy.markets/), meso.watch, [meowdb](https://meowdb.com/msclassic), msclassicfashion.com, [maplestory.io](https://maplestory.io/), kerning.gg, henesys.gg, [OSMLib](https://osmlib.com/), and MapleStory by Nexon. Thank you.
<!-- credits:end -->

> One library for the look and the behaviour of every web app: colours, type, spacing, buttons, inputs, sliders, tables, rows, columns, cells, charts, dialogs, tooltips, cursors, headers, menus, footers, loading screens, feedback, drag and drop, undo, pickers and the MapleStory game windows. No game logic: that lives with each app.

Part of [or1n's web hub](https://github.com/or1n/or1ns-web-hub) · repo `or1ns-web-hub-shared` · library

## The one rule

| The library (this folder) holds | Each app holds |
| --- | --- |
| How a part looks and works: markup, CSS, behaviour, accessibility, keyboard, wheel, tooltips | Which parts it uses and the **options** it passes to them |
| A default for every option | Its own data, maths, server, and the few values that make it different (a layout choice, a colour of its own, which columns, which labels) |

An app never copies or forks a part: it calls the part and passes options. When an app needs something two apps could use,
it is added here as a new option or part, with a default that keeps every other app unchanged.
The checklist and the table of every part with its variants and the apps that use it: [`UI-DATABASE.md`](UI-DATABASE.md).

## Folder map

```
shared/
  design/              the look
    tokens.css         colours, type, space, sizes, corners, motion (CSS variables, light and dark)
    themes/maplestory.css   the MapleStory family colours and shapes
    layout.css         page frame, bento grid, tiles (.tile-surface), stacks, clusters
    components.css     buttons, fields, tabs, tables, tiles, dialogs, toasts, charts, avatars, views, KPIs ...
    shell.css          header, View menu, app switcher, footer
    maple-ui.css       game windows: equipment (.eqw), stat window (.statw), item icons
    decision.css       decision trees, outcome bars, KPI blocks
    forms.css          form grids and field groups
    cursors/<theme>/   sprite cursors (frames + cursors.json): add a theme by adding a folder
    icons/             shared icons
  js/                  the behaviour (ES modules, no dependencies, no build step)
  apps.json            the list of apps (for the app switcher and the footer)
  UI-DATABASE.md       every part, its options and which apps use it
```

## Start a new app in 5 minutes

1. **Page** (`index.html`). One link brings the whole design (tokens, layout, components, MapleStory theme with light and dark colours, shell, game windows, decision trees, forms); your own CSS last:

```html
<link rel="stylesheet" href="/shared/design/ui.css">   <!-- the whole shared design, same order for every app -->
<link rel="stylesheet" href="css/app.css">      <!-- your own look, last -->
```

Markup: a `.frame` with a header (`<header class="topbar">` holding `<nav id="tabs">`), your views
(`<section class="view" id="view-main">`) and an empty element for the footer.

2. **Start the shell** once, after your markup exists. It gives you the header, View menu (theme, shape, menu position,
cursor size, auto refresh), app switcher, status dots, footer, tooltips, steppers / sliders / wheel, dropdown and date pickers,
cursor, loading screen and live reload:

```js
import { initShell } from "/shared/js/shell.mjs";
await initShell({ appId: "my-app", footer: { sources: [{ name: "cozy.markets", url: "https://cozy.markets", used: "prices" }] } });
```

3. **Draw with the parts** (below). Pass options; keep data and maths in your own files.
4. **Your CSS** holds only your own look. Per-app values are set with documented CSS variables, for example
`:root { --view-display: flex; }` (how this app's active view lays out).
5. Add the app to `apps.json` and to the "Used by" column of `UI-DATABASE.md`.

## Settings an app makes (CSS variables)

An app tunes the library from its own CSS, without overriding rules:

| Variable | Meaning | Default |
| --- | --- | --- |
| `--view-display` | how an active `.view` lays out: `block`, `flex`, `grid` | `block` |
| `--view-gap` | gap inside an active view | `0` |
| `--c` | colour of a chart series and its legend swatch (set per series) | `var(--accent)` |
| `--accent`, `--bg`, `--panel` ... | any token in `tokens.css`, to give one app its own colour | the theme |
| `--tile-min`, `--frame-max`, `--control-h` | tile width, page width, control height | see `tokens.css` |

## Parts with options (the same in every app)

| Part | Markup | Options |
| --- | --- | --- |
| Badge / tag / pill | `<span class="badge badge--good">` | colours `--good --warn --bad --info --muted --event --hp --mp --ratio --shop`; `--sm` small; `--solid` filled; `--after` sits after a name; `--delta` + `is-up` / `is-down` for a percentage; `.delta.is-good / .is-bad` for a bare coloured figure |
| Rank list | `<ol class="rank-list rank-list--card">` / `<div class="rank-list rank-list--row">` with `.rank-item` entries | `--card` tall card with picture and medal (people), `--row` compact clickable row (items); entry states `is-me` `is-selected` `is-good`; medals `--medal-1..3`; parts `.rank-pos .rank-who .rank-main .rank-name .rank-desc .rank-val` |
| Eye (hide / show) button | `eyeButton({ hidden, label, attrs, size, overlay })` from `bento.mjs` | the icon shows the state (eye = shown); `size` sm / md / lg; `overlay` puts it in the corner of its parent and shows it on hover or focus; hover turns red (hide) or green (show); keyboard focus ring; `aria-pressed` |
| Stepper (− / +) | any `<input type="number">` becomes one (`inputs.mjs`) | `data-stepper="fill sm"` on the input or any container: `fill` full width of its field, `sm` compact; `--stepper-btn` button width; `.is-changing` tints the number while it changes |
| Table | `<div class="table-wrap"><table class="sort-table">` | `sort-table--sticky` (columns `col-icon col-name col-action` stay in view), `--rows` one-line icon-height rows, `--table-min` minimum width (the wrap scrolls); rows `is-new` `is-owned` `is-missing`, `td.is-good`, `tr[draggable]`; sort headers with ▲ / ▼; numbers `.num` right-aligned |
| Grouped table | `treeTableHtml({ tree, open, columns, sort, cell, groupCell, tableClass })` | the same table as above plus the tree rules; groups are one `<tbody>` each with an open / close toggle; `tableClass` passes table options such as `sort-table--rows` |
| Character tile | `<section class="avatar-tile"><img class="character-view">` | `--round` frame; `--cv-size` or `character-view--sm / --lg`; `.avatar` is the small round profile picture |
| Chart | `renderSeriesChart` | see *Charts* |

A page never grows sideways because of a wide table: grid items shrink (`min-width: 0`) and the table scrolls inside its `.table-wrap`.

Newest wins: when two versions of a part existed, the Sin Builder's is the reference and the other apps were moved onto it (stepper, table, character tile). Light and dark colours come only from the theme; an app never sets base colours.

## The parts

### Styling: `design/*.css`

- **Tokens**: fonts `--font-ui --font-mono`; text `--text-xs..xl`; spacing `--space-1..6`; `--radius`, `--border-w`;
  sizes `--frame-max --tile-min --icon-box --row-icon --control-h --icon-btn`; motion `--dur-press --dur-hover --dur-enter --ease`;
  states `--state-hover --state-press --focus-w`; colours `--bg --bg-2 --panel --panel-2 --border --fg --muted --accent --accent-ink --link`;
  status `--good --warn --bad --info` (each with `-bg`); game colours `--event --shop --ratio --money`; `--shadow --shadow-pop`.
  Light and dark are two sets of the same names: use the names, never raw colours.
- **Bundle**: `ui.css` imports everything below in the right order. Apps with their own neutral theme (app inventory, planner, CV, invoices) link `tokens.css`, `layout.css`, `components.css` and `forms.css` instead and get the same parts in their own colours. `forms.css` holds styled inputs, steppers, sliders, dropdowns and the table.
- **Layout**: `.frame`, the bento grid, `.tile-surface` with `.tile__head` / `.tile__body`, `.stack`, `.cluster`.
- **Components** (`components.css`): `.btn` (`--primary --ghost --danger --block --sm`), `.icon-btn`, `.field` + `.input`,
  `.seg` / `.seg__btn` (segmented control, `aria-pressed`), tabs, `.badge` (`--good --warn --bad --info --muted`),
  tables (`.data-table`, `.sort-table`, `.tt-sort` sort headers with ▲/▼, `td.num` right-aligned), `.item-icon`, `.avatar`, `.empty`,
  `.chart` and `.chart-legend`, `.menu`, `.kpis` / `.kpi`, `.form-row`, `.cursor-size`, `.view`, drag states
  (`.is-dragging .is-drop-before .drop-zone`), `.stepper`, sliders, toasts, dialogs.
- **Game windows** (`maple-ui.css`): `.eqw` equipment, `.statw` stat window, pixel item icons.
- **Plans** (`decision.css`): decision tree cards, outcome bars, KPI blocks.

### Behaviour: `js/*.mjs`

**Page and app shell**

| Module | What it does | Main calls |
| --- | --- | --- |
| `shell.mjs` | header, View menu, app switcher, footer, controls, cursor, loading, live reload; one call per page | `initShell({ appId, footer, theme, cursor })` |
| `ui.mjs` | theme toggle, tabs, panels, menus, a range control | `initTheme`, `initTabs(nav, onSelect)`, `selectTab`, `initPanels`, `initMenus`, `rangeControl(host, {id,label,min,max,step,value,unit,onChange})`, `initNavSwitch` |
| `footer.mjs` | footer: about, data sources and their age, app list, credits | `renderFooter(host, { appId, about, sources, note })` |
| `loading.mjs` | loading screen: veil, percentage ring, step label | `loading.step("Reading items", 0.4)`, `loading.track(promise, label)`, `loading.done()` |
| `live-reload.mjs` | the page refreshes itself when its code changes | `initLiveReload()` |
| `collapse.mjs` | every tile gets a chevron to close / open, remembered per app | `enableCollapse()` |

**Controls and feedback**

| Module | What it does | Main calls |
| --- | --- | --- |
| `inputs.mjs` | number steppers (− / +), sliders with a filled track, mouse wheel on dropdowns, steppers and sliders; picks up redrawn content | `startControls()` (the shell does it) |
| `pickers.mjs` | page-drawn dropdowns and date pickers (the theme cursor stays visible); the native element keeps the value | `initPickers()`, `enhanceSelect(el)`, `enhanceDate(el)`; opt out with `data-native` |
| `tooltip.mjs` | tooltips for every `title` / `data-tip`: pause, warm-up, keyboard focus, Esc, never covers its control | `initTooltips()`, `setTip(el, text)`, `hide()` |
| `feedback.mjs` | every action answers the same way: busy button, flash, enabled-with-reason, top progress bar, toasts, jobs list | `busy(btn, label)`, `withBusy`, `setEnabled(btn, on, why)`, `flash`, `track(promise)`, `toast(text, {tone, action})`, `jobsView(host)`, `initFeedback()` |
| `dialog.mjs` | in-page replacements for `confirm()` and `prompt()` | `ask({ title, html, ok, cancel })` returns a promise |
| `cursor.mjs` | sprite cursors drawn by the page (animated), size setting | `initCursor({ theme, slower })`, `setCursorScale`, `bindCursorSize` |
| `history.mjs` | undo / redo with Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y | `createHistory({ limit, get, set })` then `record`, `undo`, `redo`, `bindButtons`, `bindKeys` |
| `drag.mjs` | drag and drop plus Alt+↑/↓ keyboard moves | `initReorder(tbody, {row,key,onMove})`, `initDropZone(el, {type,onDrop})`, `dragSource(el, type, value)` |

**Data display**

| Module | What it does | Main calls |
| --- | --- | --- |
| `bento.mjs` | escaping and number formats, tiles, sortable tables, chips, stat chips | `esc`, `fmt(n, d)`, `meso(n)`, `pct`, `signed`, `ago(iso)`, `ageClass`, `tile(title, body, opts)`, `chip(text, tone)`, `table({columns, rows, sort, empty})`, `bindSort`, `statChips` |
| `kit.mjs` | table + cards from one data source (CSS picks which shows) | `dataView({columns, rows, sort, rowKey, cardTitle, ...})`, `mountDataView`, `sortRows`, `badge`, `button` |
| `tree-table.mjs` | grouped table (groups and items, one `<tbody>` per group) | `treeTableHtml`, `visibleRows`, `toggleHtml` |
| `chart.mjs` | SVG line chart: axes, dated ticks, legend, tooltips, dots, dimming, clicking | see *Charts* |
| `decision-tree.mjs` | left-to-right pass / fail plans, outcome bars, KPI blocks | `decisionTree(node)`, `outcomeList`, `stepHead`, `kpiBlock` |
| `source-bar.mjs` | where data came from, how old, get new data through the extension | `mountSourceBar(host, {label, source, job, load, onUpdated})`, `ageInfo` |
| `listing-info.mjs`, `fresh-listings.mjs` | where a listing is; which listings may be bought from | `listingInfo`, `isFresh`, `preferFresh` |
| `csv.mjs`, `image.mjs` | CSV reading; image trim and data URLs | `parseCsv`, `readFiles`, `trimImage`, `fileToDataUrl` |

**Game windows and pickers (MapleStory apps)**

`equip-window.mjs` (`renderEquipWindow`), `stat-window.mjs` (`renderStatWindow`), `piece-picker.mjs` (`renderPiecePicker`),
`gender.mjs` (one gender setting for every app), `scrolls-catalog.mjs` and `scroll-market.mjs` (scroll odds and real prices).

**Hub client**

`hub.mjs`: one client for the local database (`apps/hub`, port 8770): `hub`, `hubPost`, `hubItems`, `hubPrices`, `hubPrefs`,
`getNewData` (asks the Chrome extension), `hubOnline`. Answers are cached for 30 seconds.

## Charts (`chart.mjs`)

```js
import { renderSeriesChart, pointsTable, seriesColor, COLORS } from "/shared/js/chart.mjs";

renderSeriesChart(el, series, options);
// series = [{ key, name, color?, cls?, points: [{ t (ms), y, note? }] }]
// cls "is-dashed" gives a dashed line; colour with `color` or a class that sets --c
```

| Option | Meaning | Default |
| --- | --- | --- |
| `unit`, `digits` | label unit (`"meso"` gives 10K / 1.2M / 1.1B axis labels), decimals | `""`, `2` |
| `xMin`, `xMax` | force the date range (ms) | the data |
| `dots` | `true` / `false`; by default dots show up to 80 points per series | auto |
| `dense` | a vertical date line and label as often as they fit, with 25% padding (steps of 1h to 90d), many value lines, taller chart | off |
| `thin` | hairline series and grid lines (a quarter of the normal thickness) | off |
| `off` | a `Set` of series keys drawn at 10% opacity (disabled) | none |
| `focus` | one series key; every other series is drawn at 10% | none |
| `onSeriesClick(key)` | legend entries and dots become buttons; the app decides what a click does | none |
| `empty` | text when there is nothing to draw | generic |

Helpers: `seriesColor(i)` gives a distinct colour for series number *i*; `pointsTable(series, { format, dateHeader, valueHeader, noteHeader })`
returns one series' points as a table (newest first).

The app owns the state: it keeps the `Set` of disabled keys or the selected key, passes them as `off` / `focus`, and redraws in
`onSeriesClick`. Example from the NX portfolio: per crate, a click switches the crate on or off; per item, a click selects one
item and `pointsTable` is added under the chart.

## Rules for contributing

1. Look in `UI-DATABASE.md` first. Use the part; pass options.
2. A part that could serve two apps goes here: markup in JS, look in `design/`, behaviour documented at the top of the module.
3. Add options, never change behaviour an app relies on. Defaults keep other apps unchanged.
4. Everything works with a keyboard, has a tooltip or label, respects light and dark, and uses tokens (no raw colours).
5. Sort glyphs are ▲ / ▼; numbers are right-aligned; controls are the styled ones (never browser-default); the wheel works on dropdowns, steppers and sliders.
6. Maths, prices, data files and formulas never go here.
7. After a change, open every app listed under "Used by" for that part.

## Built with

HTML, CSS and JavaScript (ES modules, no build step); Node.js for the tests.

## Related repos

| Repo | Relation |
| --- | --- |
| [or1ns-web-hub](https://github.com/or1n/or1ns-web-hub) | umbrella: links every repo as a submodule |
| [or1ns-web-hub-msclassic-wiki](https://github.com/or1n/or1ns-web-hub-msclassic-wiki) | uses this repo |
| [or1ns-web-hub-msclassic-sin-builder](https://github.com/or1n/or1ns-web-hub-msclassic-sin-builder) | uses this repo |
| [or1ns-web-hub-msclassic-scroll-lab](https://github.com/or1n/or1ns-web-hub-msclassic-scroll-lab) | uses this repo |
| [or1ns-web-hub-msclassic-nx-portfolio](https://github.com/or1n/or1ns-web-hub-msclassic-nx-portfolio) | uses this repo |
| [or1ns-web-hub-msclassic-potions](https://github.com/or1n/or1ns-web-hub-msclassic-potions) | uses this repo |

## Thanks and credits
Open source. This project takes no credit for any dataset: it only gathers what players can already see, to help players and to learn. Thanks to [cozy.markets](https://cozy.markets/), [meso.watch](https://meso.watch/), [meowdb](https://meowdb.com/msclassic), [msclassicfashion.com](https://msclassicfashion.com/), [maplestory.io](https://maplestory.io/), [kerning.gg](https://kerning.gg/), [henesys.gg](https://henesys.gg/) and [OSMLib](https://osmlib.com/), and to Nexon for MapleStory.

## Data and privacy

This repo holds methods (code, algorithms, parsers, tests). Personal data (saved profiles, holdings, databases, raw captures of other sites) stays on the PC and is never committed.

## Saving changes

From the umbrella repo: `node scripts/sync.mjs "what changed"` checks only the changed files, runs the tests, refuses private-looking files, commits and pushes.

## Added: suites, storage, security, math panels, arrangeable blocks

| Part | File | What it does |
| --- | --- | --- |
| Suites | `apps.json` (`suite`, `suites`) | Each app belongs to `msclassic` or `personal`; the header menu and footer list only the apps of the current suite. |
| Personal menu bar | `js/suite-bar.mjs` | A slim bar for the personal apps (Planner, Resume, Invoices, Reiskas) with a Storage dialog. Load with `<script type="module" src="/shared/js/suite-bar.mjs?app=resume&header=x-cv-app">`. |
| Per-user data | `node/userdir.mjs`, `storage.json` | Data lives in `%LOCALAPPDATA%\<Suite>\<app>` (override: `MSC_DATA_ROOT`). Optional copy to a server folder (now `work-files\userdata`, later a NAS share): set `mirror.enabled` and `mirror.root`, or use the Storage dialog. Old folders are copied from, never moved. |
| Security | `node/guard.mjs`, `security.json`, `SECURITY.md` | `shield(req, res)` first in every server: privacy headers, `robots.txt`, scraper refusal, human-pace rate limits for anyone but the host. |
| Math and logic | `js/math-logic.mjs`, `design/math.css` | `mathLogicHtml({ intro, sections })` writes equations with live values; `addMathTab({ render })` adds the tab to any app. |
| Arrangeable blocks | `js/bento-layout.mjs`, `design/bento.css` | `makeBento(container, { key, cols })`: drag handle or arrow keys to move, + and - to resize, never under a block's minimum; layout saved per user. |

## Added in December 2026 (second round)
- **Arrangeable blocks** (`js/bento-layout.mjs`): pointer drag (mouse, touch, pen) with the page scrolling at its edges, a corner map of the layout with block names, up/down/left/right buttons, + and - for width, keyboard moves, animated reordering. An app opts in with `initShell({ arrange: ["#view-build"] })`; blocks are `.tile-surface` children.
- **Math panel** (`js/math-logic.mjs`): `addMathPanel({ render })` puts "Math and logic" at the bottom of an app; the content comes from the hub (`hub/formulas/math/*.mjs`) so every app and the Wiki show the same.
- **Scan builder** (`js/scan-builder.mjs`): grouped chips for gear, stat and scroll tier; buttons that show how much is already done; progress with percent, rate and time left.
- **One data folder**: `node/userdir.mjs` now puts data in `work-files/userdata/<Suite>/<app>` (local and server are the same folder for now; the Storage dialog and `storage.json` keep both functions for a NAS later).

## What changed (December 2026)
- Header: Arrange is its own button; Layout keeps menu position only. The app order comes only from `apps.json` (the header no longer keeps a dragged order).
- Tables: one scroll menu per long table (Top, Up, Down, Bottom) instead of two bars; sortable headers show an orange sort arrow.
- Scan builder: click a category title to select it; "Run 1, 2 and 4 together" runs the three jobs at once.
