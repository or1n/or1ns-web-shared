// THE per-suite theme configuration, edited in code by the owner (never by a visitor in the browser).
// How to theme a suite: edit the suite's block below, then run `node scripts/check.mjs`
// (suite-config.test.mjs fails on a missing token, a bad colour or text that misses WCAG AA 4.5:1).
//
// Each suite has:
//   colors.light / colors.dark  the nine colour tokens for that mode (accent, accentInk, background, surface, text, muted, good, warn, bad)
//   defaultTheme "dark" | "light" | "system"     first-visit theme; system follows the operating system until the visitor chooses
//   defaultLang  "en" | "nl" | "system"          first-visit language; system follows the browser language when offered
//   langs        ["en","nl"]                      languages the suite offers (the language toggle shows these)
//   density   "comfortable" | "compact"          spacing scale and control height
//   motion    "on" | "off" | "system"            system = the visitor's reduce-motion setting decides
//   nav       "left" | "top" | "right" | null    default menu position for a first visit (null = the app's own default); the visitor's Layout choice still wins
//   widthMode "text" | "default" | "wide" | "full"   page content cap
// The values below equal the shipped themes (design/tokens/maple.tokens.json, themes/personal.css, themes/monoframe.css), so editing them is the only way the look changes.
// Example: an MSClassic accent in dark mode: change msclassic.colors.dark.accent to a new hex.
export const SUITE_CONFIG = Object.freeze({
  msclassic: {
    defaultTheme: "dark", defaultLang: "en", langs: ["en"],
    density: "comfortable", motion: "on", nav: null, widthMode: "default",
    colors: {
      light: { accent: "#e0761f", accentInk: "#1a1206", background: "#f3e7cf", surface: "#fffaf0", text: "#3b2410", muted: "#6b4f2f", good: "#2f7a3b", warn: "#6b592f", bad: "#b53a2a" },
      dark: { accent: "#f0952e", accentInk: "#1a1206", background: "#151718", surface: "#202325", text: "#e6e3de", muted: "#9b968f", good: "#7ee787", warn: "#e3b341", bad: "#ff8b82" },
    },
  },
  personal: {
    defaultTheme: "system", defaultLang: "en", langs: ["en", "nl"],
    density: "comfortable", motion: "on", nav: null, widthMode: "default",
    colors: {
      light: { accent: "#0c7a6d", accentInk: "#ffffff", background: "#eef1f4", surface: "#ffffff", text: "#1c232c", muted: "#5c6878", good: "#2f7a3b", warn: "#6b592f", bad: "#b53a2a" },
      dark: { accent: "#5fd4c4", accentInk: "#06201c", background: "#12151a", surface: "#1d2229", text: "#e3e8ee", muted: "#95a0ae", good: "#7ee787", warn: "#e3b341", bad: "#ff8b82" },
    },
  },
  monoframe: {
    // The colours below do not reach the Monoframe page: it is drawn with the site kit's own --sk-* tokens (design/site.css). Theme and language defaults do apply.
    defaultTheme: "system", defaultLang: "system", langs: ["en", "nl"],
    density: "comfortable", motion: "on", nav: null, widthMode: "default",
    colors: {
      light: { accent: "#0b8281", accentInk: "#ffffff", background: "#f2f2f2", surface: "#ffffff", text: "#121212", muted: "#6b7280", good: "#2f7a3b", warn: "#6b592f", bad: "#b53a2a" },
      dark: { accent: "#34d399", accentInk: "#0b0b0b", background: "#121212", surface: "#1c1c1c", text: "#f2f2f2", muted: "#9ca3af", good: "#7ee787", warn: "#e3b341", bad: "#ff8b82" },
    },
  },
});
