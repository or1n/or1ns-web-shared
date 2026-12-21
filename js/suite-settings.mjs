// Per-suite look and behaviour chosen by the owner: colours (accent, surfaces, text, status), density, motion,
// default menu position and content width mode. One helper for every app; apps never write their own.
//   import { applySuiteSettings, saveSuiteSettings } from "/shared/js/suite-settings.mjs";
//   applySuiteSettings("personal");           // reads the stored choice and puts it on <html>
//   saveSuiteSettings("personal", { colors: { accent: "#0c7a6d" }, density: "compact" });
// The three suites each load their own theme file (themes/msclassic|personal|monoframe.css); this layer only overrides tokens.
export const SUITES = ["msclassic", "personal", "monoframe"];
export const DENSITY = ["comfortable", "compact"];
export const MOTION = ["on", "off", "system"];   // system: no override, the visitor's reduce-motion setting decides
export const NAV = ["left", "top", "right"];
export const WIDTH_MODE = ["text", "default", "wide", "full"];   // "default" is shown as "auto" in the settings panel
/** setting name -> the design token it overrides */
export const COLOR_TOKENS = { accent: "--accent", accentInk: "--accent-ink", background: "--bg", surface: "--panel", text: "--fg", muted: "--muted", good: "--good", warn: "--warn", bad: "--bad" };
export const DEFAULTS = Object.freeze({ density: "comfortable", motion: "on", nav: null, widthMode: "default", colors: {} });
const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const pick = (v, list, d) => (list.includes(v) ? v : d);

/** Anything in, a safe settings object out (unknown keys and bad colours are dropped). */
export function normalizeSettings(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const colors = {};
  for (const k of Object.keys(COLOR_TOKENS)) { const v = r.colors?.[k]; if (typeof v === "string" && HEX.test(v.trim())) colors[k] = v.trim().toLowerCase(); }
  return { density: pick(r.density, DENSITY, DEFAULTS.density), motion: pick(r.motion, MOTION, DEFAULTS.motion), nav: pick(r.nav, NAV, null), widthMode: pick(r.widthMode, WIDTH_MODE, DEFAULTS.widthMode), colors };
}
/** What goes on <html>: attributes and custom properties. */
export function toDom(settings) {
  const s = normalizeSettings(settings);
  const attrs = { "data-density": s.density, "data-motion": s.motion, "data-width-mode": s.widthMode };
  const vars = {};
  for (const [k, v] of Object.entries(s.colors)) vars[COLOR_TOKENS[k]] = v;
  return { attrs, vars, nav: s.nav };
}
const keyOf = (suite) => `suite.settings.v1.${pick(suite, SUITES, "msclassic")}`;
export function loadSuiteSettings(suite, storage = globalThis.localStorage) {
  try { return normalizeSettings(JSON.parse(storage.getItem(keyOf(suite)) || "null")); } catch { return normalizeSettings(null); }
}
export function saveSuiteSettings(suite, settings, { storage = globalThis.localStorage, root = globalThis.document?.documentElement } = {}) {
  const s = normalizeSettings(settings);
  try { storage.setItem(keyOf(suite), JSON.stringify(s)); } catch { /* storage blocked */ }
  if (root) applyToRoot(root, s);
  return s;
}
/** Puts a settings object on a root element; removes colours that were cleared. */
export function applyToRoot(root, settings) {
  const { attrs, vars } = toDom(settings);
  for (const [k, v] of Object.entries(attrs)) root.setAttribute(k, v);
  for (const t of Object.values(COLOR_TOKENS)) { if (vars[t]) root.style.setProperty(t, vars[t]); else root.style.removeProperty(t); }
}
export function applySuiteSettings(suite, opts = {}) {
  const s = loadSuiteSettings(suite, opts.storage);
  const root = opts.root ?? globalThis.document?.documentElement;
  if (root) { root.setAttribute("data-suite", pick(suite, SUITES, "msclassic")); applyToRoot(root, s); }
  return s;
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
