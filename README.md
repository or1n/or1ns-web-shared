# Shared layer

One look, one set of UI components and one set of server helpers for every app in `web-apps/`. Change a token here
and every app updates.

## Files

| File | Purpose |
| --- | --- |
| `design/tokens.css` | Colours (dark and light; status colours at half saturation, so pages stay calm), type and space scales, sizes, square corners, motion (durations and easing) and interaction-state strengths. |
| `design/layout.css` | Bento grid, tiles, stacks, clusters, `.clamp-2`. Uses `auto-fit` and `minmax`, not fixed breakpoints. |
| `design/components.css` | One interaction recipe for every control (hover, press, focus, selected, busy, unavailable), buttons, badges, fields, search box, segmented controls, on/off chips, tabs, menus, disclosures, tiles, filters, range control, tables (sticky, sortable titles), cards, grouped table, dialogs, tooltips, toasts, job progress, footer; reduced motion, high contrast and touch sizes. |
| `js/kit.mjs` | `dataView` (one table plus cards from the same data), `badge`, `button`, `sortRows`, `bindSort`, `esc`, `fmt`. |
| `js/tree-table.mjs` | Grouped table: groups with a header row that shows the group's own value in every column, members indented, a thin outline around groups only, sortable titles with tooltips. |
| `js/ui.mjs` | Theme toggle (says what a click does next), tabs with arrow keys (`initTabs`, `selectTab`), menus that close on Esc and outside clicks (`initMenus`), range control. |
| `js/tooltip.mjs` | `initTooltips()`: every `title` becomes a page tooltip (short pause on hover, at once on keyboard focus, hoverable, Esc closes it, kept for screen readers); `setTip(el, text)`. |
| `js/feedback.mjs` | `busy`/`withBusy` (a button says what it is doing), `setEnabled` (unavailable but focusable, tooltip says why), `flash` ("Copied"), `track` (top bar while waiting), `toast` (results), `jobsView` (long jobs with step, bar, time taken and left), `initFeedback()`. |
| `js/dialog.mjs` | `ask()`: in-page confirm and prompt dialogs (input, check box, or your own markup). |
| `js/csv.mjs` | `parseCsv`, `splitCsvLine`, `parseNumber` ("9.89M", "1.36B", "~139", "−5%"), `readFiles`: CSV reading for the market apps. |
| `js/chart.mjs` | `renderSeriesChart(el, series, { unit, digits, empty })`: dependency-free SVG line chart with dated ticks, legend and a tooltip per point (CSS `.chart`; colour a series with a class that sets `--c`, add `is-dashed`). |
| `js/drag.mjs` | Drag and drop: `initReorder` (rows, with Alt+↑/↓ as the keyboard way), `initDropZone`, `dragSource` (CSS `.drop-zone`, `.drag-handle`, `.is-dragging`). |
| `js/history.mjs` | Undo and redo: `createHistory({ get, set })`, call `record(label)` before a change. `bindButtons(undo, redo)` and `bindKeys()` handle Ctrl+Z and Ctrl+Y. `ask({ wide: true })` in `dialog.mjs` gives a wider dialog for a chart. |
| `js/history.mjs` `reset()` | Forget every undo step, e.g. after switching to other data (a profile). |
| `js/cursor.mjs` | `initCursor({ theme, scale, slower, clickable, … })`: sprite cursors drawn by the page, so animated ones play. Themes: `"maplestory"` (the game's own cursor and meso coin, from maplestory.io) and `"system"` (no change). See **Cursor themes**. |
| `js/image.mjs` | `trimImage(fileOrDataUrl, { pad, max, square })`: crops empty (transparent or flat) edges and scales down, for avatars and uploads; `fileToDataUrl`. |
| Stat tiles | `components.css` `.stats` > `.stat` with `.stat__label`, `.stat__value`, `.stat__note`; `.is-up` / `.is-down` colour a gain or loss. |

**Collapsible panels** (`components.css` `.panel`, `ui.mjs` `CHEV` and `initPanels`): any tile can open and close. Write `<details class="tile-surface panel" id="…" open><summary class="tile__head panel__head">${CHEV}<div class="panel__title">…</div><div class="panel__tools">…</div></summary>…</details>`. The whole head is the button, tools in it still work, and each panel remembers whether it was open. Its arrow, the grouped table's arrows and small navigation buttons (`.icon-btn--soft`, for example Back to top) share one quiet accent look.

**Sortable plain tables**: an app can draw them with the same `.sort-table` titles (`tt-sort` buttons, `aria-sort`) as the grouped table.
| `node/http.mjs` | Server helpers: `send` (security headers), `readBody`/`readJson` (size limits), `serveFile` (cannot leave its folder), `guard` (this PC and this page only). |
| `node/files.mjs` | `writeAtomic`, `readJsonFile`, `slug`, `stampOf` (YYYY.MM.DD.HH.MM.SS). |

## Using it in a new app

```html
<link rel="stylesheet" href="/shared/design/tokens.css">
<link rel="stylesheet" href="/shared/design/layout.css">
<link rel="stylesheet" href="/shared/design/components.css">
<link rel="stylesheet" href="css/app.css">   <!-- app-only rules, keep it short -->
```

```js
// server.mjs
import { send, readJson, serveFile, guard } from "../../shared/node/http.mjs";
const blocked = guard(req, { port, header: "x-my-app" });   // the page sends the same header with every request
```

Serve `/shared/design/` and `/shared/js/` from the app's server (never `/shared/node/`), or copy them next to the app when you host it.

## Options, not forks

Every app uses the same system, and each one keeps its own look through options:

- **Colours:** a family of apps shares one theme file in `design/themes/`, loaded after `components.css`. Every MapleStory app must load `design/themes/maplestory.css` (orange title bars, cream or brown panels, brown frames, gold meso, light and dark). It also gives `.ms-window` and `.ms-window__head`. Currently used by the Pot Checker and the Cash Portfolio. An app only adds meaning colours of its own, such as HP red and MP blue, never new base colours. Other apps override tokens under `:root[data-theme="dark"]` / `"light"`.
- **Cursor:** opt in with `<html data-cursor="maplestory">` (static cursors at once, no JS needed) and `initCursor()` (the animated one). Apps without the attribute keep the system cursor.
- **Dialogs:** `ask({ wide: true })` for charts.
- **Components:** take options instead of app-specific copies. For example, `initReorder({ enabled })` and `createHistory({ limit })`.

Changing a default here changes every app, so add a new option or variant instead of changing behaviour an app relies on.

## Cursor themes

| Path | What |
| --- | --- |
| `design/cursors/maplestory/game/` | The game's cursor frames (`UI/Basic.img/Cursor`, GMS v270) and the meso coin, from maplestory.io, with `game.json` (origins and delays). |
| `design/cursors/maplestory/frames/cursors.json` | The states the page uses (point, clickable, press, pickup, hold, scroll, arrows, house, busy). |
| `scripts/cursors/fetch-game-cursors.mjs` | Downloads the frames again from maplestory.io: `node scripts/cursors/fetch-game-cursors.mjs`. |
| `scripts/cursors/build-cursors.mjs` | Rebuilds `cursors.json` from them: `node scripts/cursors/build-cursors.mjs`. |

**Mandatory when a theme cursor is on** (built into `initCursor`, no app code needed):

- **Always in front.** The cursor is a top-layer popover and moves back on top whenever a dialog, popover, tooltip, menu or picker opens. Never draw anything above it.
- **Everywhere.** Every element hides the system cursor (`cursor: none`), except text fields, which keep the text cursor.
- **No native pop-ups.** The system draws native `<select>` lists and date calendars above the whole page, with its own cursor. `pickers.mjs` replaces them with page-drawn ones for every `<select>` and `<input type="date">`, including ones added later. The native element stays in the DOM and keeps the value, `name`, `data-*` and change/input events, so app code does not change. Opt out only with `data-native`, and only where no theme cursor is used.
- **Not coverable by any page:** the browser's own file-open window and right-click menu. Those keep the system cursor.

| `js/pickers.mjs` | `initPickers()`, `enhanceSelect(el)` and `enhanceDate(el)`: page-drawn drop-downs (arrow keys, Home/End, type-ahead, Esc) and a calendar (Monday first, Today, respects `min`/`max`). Styles are `.pick-btn`, `.pick-pop`, `.pick-opt` and `.cal` in `components.css`. |
| --- | --- |

**To add a theme:**

1. Add a folder `design/cursors/<name>/` with `frames/cursors.json`.
2. Register it in `THEMES` in `js/cursor.mjs`.
3. Add a `html[data-cursor="<name>"]` block with its static fallbacks in `components.css`.

Used by: Pot Checker and Cash Portfolio (both MapleStory apps).

## Principles

- **Tokens first.** Components read `var(--…)`. Never hard-code a colour or size inside a component.
- **Bento tiles.** Each section is a `.tile-surface` with `.tile__head`, `.tile__body` and `.tile__foot`.
- **Rows grow, unless a list asks for even rows.** By default table rows fit their content, so nothing is cut off. Long text opts in to `.clamp-2` or `.clamp-3`, with the full text in its tooltip. A long list of like items, such as an inventory, can choose one-line rows of the same height instead: extra details go in their own column or a tooltip, not on a second line.
- **Container queries.** A table host (`.data-host`) becomes cards when *its own* width is small (`@container data`). An app can raise the width for a wide table.
- **One data source, two views.** `dataView()` returns a table and cards; `treeTableHtml()` draws groups; CSS decides what shows.
- **Groups, not noise.** Only groups get an outline, and it is thin and neutral. Colour is for meaning (update, leftover), not decoration.
- **Tooltips everywhere.** Every button, segment, toggle, badge and column title says in a few words what it does or means. A value that is already on screen in full gets no tooltip that only repeats it.
- **Feedback, quietly.** Every control answers a hover and a press within 0.1 s, the same way everywhere. Only things you can click react to the pointer. Anything that takes longer says what it is doing (busy button, progress panel, top bar) and ends with a message that says what happened. Colour is never the only sign: chosen filters are filled, on/off chips get a check mark.
- **One look for every app.** Everything visual lives in `shared/design` and `shared/js`; an app's own CSS only lays out what is specific to it. A new tool gets the same buttons, panels, tables, tooltips, messages and progress by loading these files.
- **Motion with care.** Short (70–200 ms) and calm, no bouncing; none at all for people who ask their system for less motion.
- **Variants by modifier.** `.btn--primary`, `.badge--warn`, `.chip--good`. Add a variant in `components.css`, not a new class in an app.
- **Pixel art at its own size or larger.** Game art (cursors, item icons, sprites) is never drawn below its own size (100 %). Fixed sizes chosen by an app use whole steps (1×, 2×, 3×) with `image-rendering: pixelated`. A size the user picks may go in 10 % steps; in-between sizes are smoothed (anti-aliased, `renderingFor(scale)`) so pixels don't come out uneven, and whole sizes stay sharp. In code use `pixelScale(value, { step })` from `js/cursor.mjs`; `initCursor({ scale: 2 })` is the default. Let people choose: `bindCursorSize(rangeInput, output)` binds a slider (min 1, max 3, step 0.1) and remembers the choice per browser; `setCursorScale` and `cursorScale` do the same from code. Icons from the game live in `design/icons/maplestory/` (maplestory.io, GMS v83 item icons).
- **Icons at 100 % in tables.** Put game icons in `<img class="pixel-icon">`: a fixed `--icon-box` (token, 40 px = the largest item icon) so rows line up, with the picture drawn at its own size inside it (`object-fit: none`, never stretched or shrunk). One-line rows that hold an icon use `height: var(--row-icon)` (box + 12 px). For bigger art, raise `--icon-box` on the element or a parent.
- **Stable layout (mandatory).** Using a control never moves the page.
  - Values that change while you use a control keep a fixed width: the same number of decimals, `tabular-nums`, and room for the longest value. `rangeControl` does this for you.
  - Labels and values never wrap onto a new line because the value changed.
  - `layout.css` sets `scrollbar-gutter: stable`, so the page does not shift sideways when it grows or shrinks.
  - While a slider is dragged, the page keeps its height, so shrinking results cannot pull the slider away from the pointer.
- **Icons per group, never half.** Swap a group of controls (a tab bar, a segmented control) to game icons only when every control in it has a fitting one; otherwise the whole group keeps text.
- **Accessible.** Real buttons, `aria-sort` and `aria-expanded`, `aria-pressed` on toggles, focus rings, reduced-motion support.

## Building a data-driven app (the pattern used by app-inventory)

- **Data in rules, logic in code.** Put knowledge in `rules/*.json`. Each value carries its source and the date it was checked. A value with no verified source is left empty or marked low confidence, so it cannot drive a decision.
- **Pure core, tested without a browser.** Logic lives in `js/core/` with no DOM and no Node built-ins. The same files run in the browser, on the server and in tests.
- **Decisions with reasons.** Every result (for example "Remnant" or "Check size") comes with a plain-language reason, shown on hover and in exports.
- **Changes are built by the server.** When the app changes the PC (updates, uninstalls, clean-up), the page sends only what was chosen; the server rebuilds the plan from its own data, so nothing the page sends can become a command.
- **Long jobs stay visible.** Run them in their own visible console window, write the result to a file, and read it back.
- **Keep history, not duplicates.** Save each run under a timestamped folder; the latest run replaces the current profile.
- **Personal data out of git.** Profiles, scans and generated scripts live under `data/` and are git-ignored.

## Adding a component

1. Add the CSS to `components.css` using the tokens.
2. Add a render function to `js/kit.mjs` (or a new module in `js/`) that takes plain data and returns escaped HTML.
3. Document it in this file.
