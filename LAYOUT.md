# Responsive layout (R1)

One width system for every web app. Tokens live in `design/tokens.css`, rules in `design/layout.css`. Apps never set their own `--frame-max` or pixel widths.

## Research (2025-2026)

- Line length: body text reads best at about 50 to 75 characters per line (Baymard; Oregon State accessibility note; UXPin 2026 guide: desktop 45-75, tablet 40-65, phone 30-50). WCAG 1.4.8 caps it at 80. Use `ch` units with `max-inline-size`; `1ch` is the width of "0", which is wider than the average letter, so `62ch` holds about 80 average characters.
  Sources: https://baymard.com/research-articles/line-length-readability, https://www.uxpin.com/studio/blog/optimal-line-length-for-readability/, https://developer.chrome.com/docs/modern-web-guidance/guides/visual-design/typography, https://blog.openreplay.com/controlling-line-length-css-readability/
- Fluid values with `clamp(min, preferred, max)`: gutters, page padding and type scale between a phone floor and a desktop ceiling, no breakpoint per step (Utopia, Every Layout). Container queries size components by the box they sit in, media queries only for page chrome. Both are baseline in all current browsers.
- Wide screens: text stays at a measure; dashboards and tables may grow, but stop at a cap so the eye does not travel; extra width becomes side margin (negative space).

## Measured on real sites (Chrome, public pages, no sign-in; viewport via emulation)

Text column = a body paragraph; chars = paragraph width / average character width (canvas measure); page cap = nearest ancestor with `max-width`.

| Site | 390 | 768 | 1280 | 1920 | 2560 | Page cap / notes |
|---|---|---|---|---|---|---|
| developer.mozilla.org (docs) | text 358 px, 49 ch | 721 px, 98 | 689 px, 94 (3 columns) | 768 px, 104 | 768 px, 104 | text column capped at 768 px, nav and TOC at the sides, 16 px body |
| en.wikipedia.org (Vector 2022) | 79 ch (page not at 390) | 705 px, 94 | 737 px, 98 | 948 px, 127 | 948 px, 127 | page container `max-width: 1596px`, centred; text grows with the window to 948 px |
| tailwindcss.com/docs | 358 px, 51 | not measured | 545 px, 78 (sidebar + TOC) | 672 px, 96 | 672 px, 96 | content wrapper `max-width: 1024px` (672 px text inside), 16 px body |
| github.com (repo page) | README 325 px | not measured | README 823 px | README 839 px | README 839 px | page layout `max-width: 1280px`, 14 px body, side padding shrinks on phone |

Findings: (1) every site caps its reading column (672 to 948 px) and does not grow past 1280 to 1600 px for the page; (2) side panels (nav, table of contents) take their own columns, so the text box is what is left, not the window; (3) the cap is fixed at wide screens, the gutters are the fluid part; (4) phones use about 16 px gutters and one column.

## The system

| Token | Value | Use |
|---|---|---|
| `--frame-max` | `clamp(87.5rem, 78vw, 120rem)` | page content cap: 1400 px, then 78 % of the window, at most 1920 px |
| `--frame-pad` | `clamp(.75rem, .5rem + 1.5vw, 2.5rem)` | page side padding (12 px phone, 40 px ultrawide) |
| `--gutter` | `clamp(.75rem, .5rem + 1vw, 1.5rem)` | gap between columns and tiles |
| `--measure` | `54ch` (about 72 characters) | `data-width="text"` blocks, `.prose` |
| `--measure-wide` | `60ch` (about 88 characters; Sin Builder measured 91 at 768 px with 62ch) | longest running line anywhere (`p`, `.hint`, `.tile__sub`) |
| `--wide-max` | `120rem` | `data-width="wide"` cap |
| `--tile-min` | `clamp(17.5rem, 14rem + 6vw, 22rem)` | smallest bento tile before it wraps |

Menu aware: `.app-content` is the size container `page`. With the menu left or right its width is the window minus the menu (and the menu collapses to 4.1rem), with the menu on top it is the full width. Queries use `@container page (...)`, so a grid reflows by the room it has, not by the window. `.bento-grid` is 3 columns, 2 below 56rem and 1 below 35rem of page width; `.cols-4` is 4 / 2 / 1 at 56rem and 32rem; auto-fit grids (`.stats`, `.kpis`, `.auto-cols`, `.form-grid`) take any width. The shell sets the menu to a top strip below 900 px.

Per section: `data-width="text"` (reading column, centred), `data-width="wide"` (up to `--wide-max`), `data-width="full"` (no cap). Default is the page cap. `data-width="sheet"`: document-sheet pages (a printable CV/letter/invoice with a fixed paper width in mm) are exempt from the prose cap and use the paper width (`--sheet-w`, default 210mm) as their measure. This is a documented rule, not an agent call (Resume qualifies).

4K: from 2560 px the root font-size grows linearly from 100 % to 125 % at 3840 px (`layout-tokens.css`), so all rem tokens (cap 120rem = 1920 px becomes 2400 px at 4K) scale together; below 2560 px nothing changes.

Open and closed sections use the same rules: never set `width` on `.is-collapsed`.

Rules: no per-app `--frame-max`; no fixed pixel breakpoints (rem in container queries); supported range 1280 to 3840 px (390 px is not a target: the web apps are desktop tools with wide data); no horizontal page scroll at 1280 px; a table scrolls inside its `.table-wrap`.

## Audit (repeatable)

`scripts/layout-audit.snippet.js`: paste it into the browser console (or the page via the browser tool) at each viewport, then run `await auditAll()`. It returns one row per menu position: content width, left edge, horizontal scroll, longest prose line in characters, tile count and widths, overlapping tiles. Pass: `noH` true, `overlaps` 0, `maxChars` at most 90 (small header text may reach 100), tiles one width.
Note: an `eval` of the snippet is blocked by the CSP on some apps (scroll-lab, market); paste it as code.

## Token layers and theming (how every app uses the library)

Three layers, used in this order, never skipped:
1. Primitive: raw values in `design/tokens.css` and the theme files (`--space-1..6`, palette steps, `--radius`). Apps never read a hex colour or a rem value directly.
2. Semantic: what a value means (`--bg --panel --border --fg --muted --accent --accent-ink --good --warn --bad --link`, `--frame-max --measure --gutter --tile-min`). Components and apps use only these.
3. Component: a component sets its own variable from a semantic one (`.tile-surface { --tile-pad: ... }`) so a section can adjust one thing without a new rule.

One documented way per component is in `COMPONENTS.md`; an app css file holds only app-specific rules and never restyles a shared component, sets `--frame-max` or hard-codes a colour or breakpoint. Focus rings, contrast (themes are checked in dark and light), `prefers-reduced-motion` and keyboard use are part of the shared parts, not per app.

### Three suite themes, one override layer

| Suite | Stylesheet | Theme file | Apps |
|---|---|---|---|
| MSClassic | `design/ui.css` | `themes/msclassic.css` | Sin Builder, Scroll Lab, NX Portfolio, Market, Hub |
| Personal | `design/ui-personal.css` | `themes/personal.css` | Planner, Resume, Invoices, Expense Splitter, Inventory |
| Monoframe | `design/ui-monoframe.css` | `themes/monoframe.css` | Monoframe site |

A suite picks its theme by loading its one stylesheet (or `<html data-suite="...">`). The look of each suite is then **configured in code by the owner**, in one committed file, `shared/js/suite-config.mjs`. There is no setting, button or panel for a visitor, and nothing about the theme is stored in the browser (the visitor's own light/dark and menu Layout choices are separate). `initShell` calls `applySuiteSettings`, which puts the suite's config on `<html>`.

| Setting (per suite) | Values | Effect |
|---|---|---|
| `colors.light` / `colors.dark`: `accent, accentInk, background, surface, text, muted, good, warn, bad` | `#rgb`, `#rrggbb`, `#rrggbbaa` | sets `--accent --accent-ink --bg --panel --fg --muted --good --warn --bad` in that mode, after the theme file, so it wins |
| `density` | `comfortable`, `compact` | `data-density`: spacing scale and control height (`design/behaviors.css`) |
| `motion` | `on`, `off`, `system` | `data-motion`: transitions removed; the system "reduce motion" setting always wins |
| `nav` | `left`, `top`, `right`, `null` | default menu position on a first visit (the visitor's Layout choice wins); `null` = the app's own default |
| `widthMode` | `text`, `default`, `wide`, `full` | `data-width-mode`: the page cap `--frame-max` |

### How to theme a suite

Edit `shared/js/suite-config.mjs`, then run `node scripts/check.mjs`. Example, an MSClassic accent in dark mode:

```js
msclassic: { /* ... */ colors: { dark: { accent: "#f7a84a", /* the other eight tokens stay */ } } }
```

The defaults equal the shipped themes, so the look only changes when you edit them. `shared/js/suite-settings.test.mjs` fails the check when a token is missing, a colour is not valid hex, or text/background, text/surface or accentInk/accent is below WCAG AA 4.5:1 (`js/contrast.mjs`). One shipped pair is below AA today (monoframe light, white on #0ea5a4, 3.03:1) and is listed as a known exception in that test; it can only be removed, never added to.

## Loading and caching

Rule: `UI-RULES.md` section 3 (Loading and caching rule). Parts: `js/data-cache.mjs` (`cached(key, fetcher, { version, ttl, onFresh })`, stale-while-revalidate over IndexedDB, size cap, expiry, versioned keys), `js/prefetch-queue.mjs` (`pagePrefetch().add(id, task)`: idle time, one at a time, pauses on input, abortable), `js/lazy-section.mjs` (`lazySection({ section, status, host, load, render, prefetch: "idle" })`: loads on first open or in idle time, progress line with percent and time left, retry) and the `.ui-progress` look in `design/components-feedback.css`. Example: `msclassic/apps/sin-builder` (Items to scan, Where you train, pre-scrolled variants). Measure with `performance.mark` (`sin:main`, `sin:ready`).

## Vertical space between sections (U5)
One token, `--section-gap` (layout-tokens.css, 12 px), is the space between page-level blocks (source bar, info bar, main, tab stacks). Blocks inside a bento grid or `.tile-surface` stack touch (square design, 1 px shared border). Apps never set their own margin between sections.

## Layout settle and shifts (T15)
Cause first, hold last. (1) A host that appears after load (preview, tab host) is in its final shown/hidden state from the first paint or has its settled height reserved with `min-height` (Maple Watch: `#frameHost` 5.75rem; it used to push every card down 92 px at ~600 ms). (2) `makeBento` fires `bento-packed` on the grid after its first pack. (3) `settleLayout` (`shared/js/layout-settle.mjs`) hides the grid content (tabs stay, `data-settle-keep`) only until that signal plus <= 150 ms of quiet, so the first big paint is not delayed by a long hold (Maple Watch LCP ~950 ms with a 300 ms quiet period, ~500 ms now, CLS ~0).

## Header tools, narrow menus and section frames (owner request 2026-12-22)
- Tool buttons in the menu (Report, Arrange, Layout, corner style, theme) are icon only: class `hdr-icon` (a 2 rem square, 32 px hit area, 1.1 rem glyph), with `aria-label` and `title` carrying the name. `report-bug.mjs` follows the same size in a header.
- Rows: `.hdr-row--buttons` (icons), `.hdr-row--cursor` (slider), `.hdr-row--status`. Menu on top or phone (<= 900 px): the icons are a grid of 2 rem cells that wraps (2 x 2 at 390 px), the slider keeps 5 rem. Menu left/right expanded: one wrapped row. Collapsed (> 900 px): a single column, one icon per row, the slider shrinks to 2.4 rem, status lights hidden. The saved collapsed state is ignored below 900 px (the menu is a top strip there).
- Section frame: a legacy `.tile-surface.ms-window` (NX Portfolio Inventory and Cash items) got `border: var(--border-w) solid var(--line)` with `--line` undefined, so the border dropped and its header ran 4 px wider than other sections; now it takes the same 2 px `--ms-frame` as every MSClassic section (`maple-ui.css`).
- Section body padding: one inset (`--tile-pad`) on `.tile__body`; a nested section, tabs panel or table wrap directly inside adds none (end of `shell.css`).
- Bento tiles overlap the grid's right edge by 1 px by design (shared border); a section outside a grid (math panel) is 1 px narrower. Not changed.
