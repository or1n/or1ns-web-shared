// The small line icons of icon-only buttons (24 x 24, current colour). One set for every app: add a shape here, not inline in an app.
import { html, svg } from "./view.mjs";

const P = (d) => svg`<path d=${d}/>`;
const SHAPES = {
  sound: P("M4 9v6h4l5 4V5L8 9zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"),
  voice: P("M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3"),
  overlay: P("M3 5h18v12H3zM8 21h8M13 8h5v4h-5z"),
  count: P("M12 8v5l3 2M12 5a8 8 0 1 0 0 16 8 8 0 0 0 0-16M9 2h6"),
  stopAfter: P("M8 3h8l5 5v8l-5 5H8l-5-5V8zM9 9h6v6H9z"),
  cast: P("M9 3l1 6M3 9l6 1M5 5l4 4M11 11l9 4-4 1-1 4z"),
  chevron: P("M6 9l6 6 6-6"),
  play: P("M7 4l13 8-13 8z"),
  stop: P("M6 6h12v12H6z"),
  film: P("M3 7a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM16 10l5-3v10l-5-3z"),
  target: P("M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6M12 1v4M12 19v4M1 12h4M19 12h4"),
  folder: P("M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"),
  trash: P("M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"),
};
export const ICON_NAMES = Object.keys(SHAPES);
/** A decorative icon: the button around it carries the title and aria-label. */
export const uiIcon = (name, size = 16) => html`<svg viewBox="0 0 24 24" width=${size} height=${size} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SHAPES[name]}</svg>`;
