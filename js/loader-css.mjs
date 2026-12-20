// Styles of the one page loader (loader.mjs). Added through adoptCss so every app and theme (MSClassic, Personal, Monoframe) gets the
// same look without linking a stylesheet; colours come from each theme's variables, with system colours as the fallback.
export const LOADER_CSS = `
html[data-page-loading] body > :not(.page-loader):not(.sprite-cursor) { opacity: .45; filter: blur(2px); pointer-events: none; user-select: none; }
.page-loader { position: fixed; inset: 0; z-index: 2100; display: grid; place-items: center; cursor: progress; }
.page-loader__box { display: grid; gap: var(--space-2, .5rem); min-width: min(22rem, 90vw); padding: var(--space-4, 1rem); background: var(--panel, Canvas); color: var(--ink, CanvasText); border: 3px solid var(--accent, Highlight); box-shadow: 0 8px 32px rgb(0 0 0 / .5); }
.page-loader__title { text-align: center; font-size: 1.05rem; }
.page-loader__ring { position: relative; display: grid; place-items: center; justify-self: center; }
.page-loader__ring svg { display: block; }
.page-loader__pct { position: absolute; font-size: 1.5rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.page-loader__meta { display: flex; justify-content: center; font-variant-numeric: tabular-nums; font-weight: 700; }
.page-loader__now { margin: 0; text-align: center; color: var(--muted, GrayText); font-size: var(--text-sm, .85rem); }
.page-loader__backend { margin: 0; text-align: center; color: var(--muted, GrayText); font-size: var(--text-xs, .75rem); font-style: italic; }
.page-loader__box.is-failed { border-color: var(--ms-bad, var(--bad, LinkText)); }
.page-loader .loading-track { fill: none; stroke: var(--panel-2, GrayText); stroke-opacity: .35; stroke-width: 7; }
.page-loader .loading-fill { fill: none; stroke: var(--accent, Highlight); stroke-width: 7; stroke-linecap: round; transition: stroke-dashoffset .25s ease; }
@media (prefers-reduced-motion: reduce) { .page-loader .loading-fill { transition: none; } html[data-page-loading] body > :not(.page-loader) { filter: none; } }
`;
