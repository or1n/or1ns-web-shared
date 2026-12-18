// Opt-in MapleStory-style pixel font (Galmuri11, SIL OFL). Off by default: dense text always stays on the system font.
// setGameFont(true) preloads the one critical file once and sets <html data-font="game">; setGameFont(false) reverts.
const FILE = "/shared/design/fonts/galmuri11-latin-700.woff2";

export function setGameFont(on, doc = document) {
  const root = doc.documentElement;
  if (!on) { delete root.dataset.font; return; }
  if (!doc.querySelector('link[data-game-font-preload]')) {
    const l = doc.createElement("link");
    l.rel = "preload"; l.as = "font"; l.type = "font/woff2"; l.crossOrigin = "anonymous"; l.href = FILE; l.dataset.gameFontPreload = "";
    doc.head.append(l);
  }
  root.dataset.font = "game";
}
export const gameFontOn = (doc = document) => doc.documentElement.dataset.font === "game";
