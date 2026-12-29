// Applies the per-suite theme configuration from suite-config.mjs (set in code by the owner; there is no visitor-facing setting
// and nothing is written to localStorage). One helper for every app; apps never write their own.
//   import { applySuiteSettings, suiteCss } from "/shared/js/suite-settings.mjs";
//   applySuiteSettings("personal");   // <html data-suite, data-density, data-motion, data-width-mode> + the suite's colour tokens
// The visitor's own light/dark choice and menu Layout choice are separate and untouched. How to edit: see suite-config.mjs and layout-web-apps-shared.md.
import { SUITE_CONFIG } from "./suite-config.mjs";
import { adoptCss } from "./css-sheet.mjs";
export const SUITES = ["msclassic", "personal", "monoframe"];
export const DENSITY = ["comfortable", "compact"];
export const MOTION = ["on", "off", "system"];   // system: no override, the visitor's reduce-motion setting decides
export const NAV = ["left", "top", "right"];
export const WIDTH_MODE = ["text", "default", "wide", "full"];
export const MODES = ["light", "dark"];
/** setting name -> the design token it sets */
export const COLOR_TOKENS = { accent: "--accent", accentInk: "--accent-ink", background: "--bg", surface: "--panel", text: "--fg", muted: "--muted", good: "--good", warn: "--warn", bad: "--bad" };
export const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const suiteOf = (s) => (SUITES.includes(s) ? s : "msclassic");

export function getSuiteConfig(suite) { return SUITE_CONFIG[suiteOf(suite)]; }
/** The suite's colours as CSS: one rule per mode, loaded after the theme so it wins. Pure. */
export function suiteCss(suite) {
  const c = getSuiteConfig(suite).colors;
  return MODES.map((m) => `:root[data-theme="${m}"]{${Object.entries(COLOR_TOKENS).map(([k, t]) => `${t}:${c[m][k]}`).join(";")}}`).join("\n");
}
/** The attributes that go on <html>. Pure. */
export function suiteAttrs(suite) {
  const c = getSuiteConfig(suite);
  return { "data-suite": suiteOf(suite), "data-density": c.density, "data-motion": c.motion, "data-width-mode": c.widthMode };
}
/** Puts the suite's configuration on the page and returns it ({ density, motion, nav, widthMode, colors }). */
export function applySuiteSettings(suite, opts = {}) {
  const root = opts.root ?? globalThis.document?.documentElement;
  if (root) {
    for (const [k, v] of Object.entries(suiteAttrs(suite))) root.setAttribute(k, v);
    if (opts.root === undefined) adoptCss(suiteCss(suite), document, window, "suite-config");
  }
  return getSuiteConfig(suite);
}
/** Which suite this page belongs to: <html data-suite>, else the shared stylesheet it loaded (ui-personal.css, ui-monoframe.css), else msclassic. */
export function detectSuite(doc = globalThis.document) {
  const d = doc?.documentElement?.dataset?.suite;
  if (SUITES.includes(d)) return d;
  const links = [...(doc?.querySelectorAll?.('link[rel="stylesheet"]') ?? [])].map((l) => l.getAttribute("href") || "");
  if (links.some((h) => h.includes("ui-personal"))) return "personal";
  if (links.some((h) => h.includes("ui-monoframe"))) return "monoframe";
  return "msclassic";
}
