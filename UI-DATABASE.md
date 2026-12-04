# Shared UI/UX database

The one place for interface parts, their options (variants) and best practice. Every web app in `web-apps/` takes
its parts from here. An app keeps only what is specific to its data and maths.

## The rule (mandatory)

1. Before writing any UI, check this file. If a part exists, use it. Pass options; do not copy or fork it.
2. A part that two or more apps could use goes here, not in an app's own CSS or JS. Add it with its variants and an example.
3. An app's own CSS holds only its own look (for example a theme colour, a unique layout). Its own JS holds its data,
   maths and server. Maths, prices, data files and formulas never go here.
4. Changing a default changes every app. Add a new option or variant instead of changing behaviour an app relies on.
5. Each part lists the apps that use it, so a change can be checked everywhere.

## Layers

| Layer | Files | Holds |
| --- | --- | --- |
| Tokens | `design/tokens.css` | colours, type, space, sizes, corners, motion |
| Themes | `design/themes/*.css` | a family's colours (MapleStory: `maplestory.css`) |
| Layout | `design/layout.css` | bento grid, tiles (`.tile-surface`), stacks, clusters |
| Components | `design/components.css` | buttons, fields, tabs, tables, tiles, dialogs, toasts, forms, slots |
| Behaviour | `js/*.mjs` | tabs, menus, panels, sorting, tooltips, feedback, dialogs, history, drag, charts, cursor, CSV |
| Server | `node/*.mjs` | safe static serving, JSON bodies, local-only guard, atomic writes |

## Parts, with variants

| Part | Where | Variants / options | Used by |
| --- | --- | --- | --- |
| Button | `.btn` | `--primary`, `--ghost`, `--danger`, `--block`, `--sm`, `aria-pressed` | pots, cash, planner |
| Field | `.field`, `.field__label` | any input inside a label | pots, cash, planner |
| Form grid | `.form-grid` | auto-fill columns, no breakpoints | planner |
| Row editor | `.row-edit` | name, amount, button; stacks in narrow containers | planner |
| Slot grid | `.slot-grid`, `.slot`, `.slot__label`, `.slot-pair` | framed slots (equipment-style); pair of fields | planner |
| Tabs | `.tabs`, `.tab`, `initTabs(nav, onSelect)` | arrow keys, `selectTab` | pots, cash, planner |
| Tile | `.tile-surface` + `.tile__head/__body/__foot`, `layout .tile--wide/--span-2` | collapsible via `details.panel` + `CHEV` | all |
| Table | `.sort-table`, `.tt-sort` (sortable titles) | `aria-sort`; grouped: `tree-table.mjs` | pots, cash, planner |
| Stat tiles | `.stats > .stat`, `.is-up`, `.is-down` | label, value, note | pots, cash |
| Decision tree | `decisionTree(node)` in `js/decision-tree.mjs`, CSS `design/decision.css` | left-to-right "if it passes / if it fails" plan: cards joined by green (pass) and red (fail) lines; tones `action`, `good`, `sell`, `bad`; repeats shown as "same as card N" | scroll-lab |
| Outcome list | `outcomeList(rows)`, `.outcomes` | every way something can end: probability, bar, what happens, value; tones `good`, `sell`, `bad` | scroll-lab |
| Step head | `stepHead(n, title, sub)`, `.step-head` | numbered section heading (1, 2, 3) | scroll-lab |
| KPI block | `kpiBlock(items)`, `.kpis--block` | big value + label, tone `good` / `bad` | scroll-lab |
| Gender setting | `js/gender.mjs`: `getGender`, `setGender`, `genderOf(gameId)`, `genderOk`, `genderSelect` | one male / female / any choice for every app (shared by origin and the hub pref `gender`); equips are gender-locked, the game id says which | scroll-lab, sin-builder, market extension |
| Fresh listings | `js/fresh-listings.mjs`: `isFresh`, `preferFresh`, `freshOnly` | buying looks at the last hour, older listings only set prices; merching never falls back | scroll-lab, sin-builder |
| Piece picker | `js/piece-picker.mjs` | filters (job, gender, level from / to) refresh the list live without losing focus; pieces can be `always` shown (stars, pet equips) or `pin`ned first; level controls grey out for categories without a level | sin-builder |
| Text roles | `.text-warn`, `.text-big`, `.tile__sub`, `.muted` | warning, emphasised result | planner |
| Filters | `.filters`, segmented `.seg` | on/off chips, range control (`ui.mjs`) | pots |
| Dialog | `dialog.mjs` `ask()` | confirm, prompt, `wide` for charts | cash |
| Tooltip | `initTooltips()`, `setTip()` | every `title` becomes a tooltip | all |
| Feedback | `feedback.mjs`: `busy`, `setEnabled`, `flash`, `toast`, `track`, `jobsView` | long jobs, unavailable-but-explained controls | pots, cash |
| Undo/redo | `history.mjs` `createHistory` | `limit`, `bindKeys` | cash |
| Drag and drop | `drag.mjs` `initReorder`, `initDropZone` | keyboard Alt+↑/↓ | cash |
| Chart | `chart.mjs` `renderSeriesChart` | unit, digits, series colour `--c`, dashed, `dense` (date and value lines with 25% padding), `thin` (hairlines), `off` / `focus` (10% opacity), `onSeriesClick` (clickable legend and dots); helpers `seriesColor`, `pointsTable` | cash, pots |
| Badge | `.badge` | colours incl. `--hp --mp --ratio --shop`; `--sm`, `--solid`, `--after`, `--delta` (+ `is-up/is-down`); `.delta.is-good/is-bad` | pots, cash |
| Rank list | `.rank-list` | `--card` (people), `--row` (items); `.rank-item` states `is-me is-selected is-good` | cash, pots |
| Eye button | `bento.mjs` `eyeButton` | `size`, `overlay`, state icon, hover tone | pots, scroll-lab |
| Stepper | `.stepper` (`inputs.mjs`) | `data-stepper="fill sm"`, `--stepper-btn` | all |
| Table | `.table-wrap > .sort-table` | `--sticky`, `--rows`, `--table-min`, row states | all |
| Character tile | `.avatar-tile` + `.character-view` | `--round`, `--cv-size`, `--sm/--lg` | sin-builder |
| View | `.view` (`components.css`) | `--view-display` (block / flex / grid) and `--view-gap` set by the app on `:root` | cash, pots, sin-builder, scroll-lab |
| KPI boxes | `.kpis` / `.kpi` | grid of key figures | sin-builder, scroll-lab |
| Form row | `.form-row` | fields aligned on the bottom edge | sin-builder, scroll-lab |
| Cursor size | `.cursor-size` | slider + value | cash, pots, View menu |
| Cursor | `cursor.mjs` `initCursor`, `data-cursor="maplestory"` | theme `maplestory` or `system` | pots, cash, planner |
| CSV | `csv.mjs` | number parsing (`9.89M`, `−5%`), file reading | pots, cash |
| Images | `image.mjs` `trimImage` | pad, max, square | cash |
| Server guard | `node/http.mjs` `guard`, `serveFile`, `readJson` | local only, page header | pots, cash, planner |

## Best practice

- **Semantic HTML first:** real `<button>`, `<label>` around inputs, `<table>` for tables, `<details>` for disclosures.
- **CSS:** tokens only (no hard-coded colours). Use `var(--space-*)`, `var(--text-*)`. Use container queries, not fixed breakpoints, where a part sits in a tile.
- **JS:** ES modules, no build step, no dependencies. Guard every `localStorage` and `fetch` call with try/catch. Keep pure maths in its own module with tests (`node --test` style, no DOM).
- **Accessibility:** visible focus, `aria-sort`, `aria-selected`, `aria-live` for status, reduced motion and high contrast already handled by `components.css`.
- **Phone width:** 16px gutter, no horizontal page scroll; `.form-grid` and `.slot-grid` reflow by themselves.
- **Copy:** plain words; say what a control does (tooltips via `title`).
- **Data:** never in this library. Data and maths live in each app (for example `pots/data/planner-data.json`, `pots/js/planner/math.mjs`), with sources in that app's `CREDITS.md`.

## Adding a part

1. Put the CSS in `design/components.css` under a section header that names the part and its variants.
2. Put behaviour in `js/` with a one-line header comment and options as a single object argument.
3. Add a row to the table above with its variants and the apps that use it.
4. Switch at least one app to it in the same change, so the part is proven.

## Sorting (mandatory)
Every table header and every sort chip toggles ascending / descending when clicked again and shows the direction with a glyph (▲ / ▼, plus A–Z, 0–99 on chips). Tables use `table()` + `bindSort()` from `js/bento.mjs`; lists use the piece picker's sort chips. No filter that only orders rows is a dropdown.
