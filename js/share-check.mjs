// Checks that what was shared really is the game window. A browser never lets a page choose a window (getDisplayMedia always shows its own
// picker, with hints only), so the page suggests the right one before and judges the picked track after.
// `game` is what a local companion reports: { found, title, hwnd, w, h } (its window number and client size), or null when unknown.

/** The hints a browser accepts: open on the Window tab, hide this tab and whole screens. They preselect no window. */
export const SHARE_HINTS = Object.freeze({ selfBrowserSurface: "exclude", surfaceSwitching: "include", monitorTypeSurfaces: "exclude" });

/** The sentence shown next to the Share button. */
export function shareHint(game) {
  return game?.found && game.title ? `Choose "Window", then "${game.title}".` : 'Choose "Window".';
}

/** Chrome and Edge label a shared window "window:<window number>:<n>" (on Windows the number is the window handle). Null otherwise. */
export function windowNumber(label) {
  const m = /^window:(\d+):/.exec(String(label || ""));
  return m ? Number(m[1]) : null;
}

/** Whether a picture (RGBA bytes) is all but black: a minimised or exclusive-fullscreen window arrives like that. */
export function isBlack(rgba, limit = 10) {
  if (!rgba?.length) return false;
  for (let i = 0; i < rgba.length; i += 4) if (rgba[i] > limit || rgba[i + 1] > limit || rgba[i + 2] > limit) return false;
  return true;
}

// a captured window also has its title bar and borders, more of them at a high Windows display scale
const sizeFits = (shot, game) => {
  const dw = shot.width - game.w, dh = shot.height - game.h;
  return dw >= -4 && dw <= 40 && dh >= -4 && dh <= 100;
};

/**
 * The verdict on a shared track: { level: "ok" | "unsure" | "warn", text }. "ok" only when the window itself is identified.
 * shot: { surface (displaySurface), label, width, height, black }.
 */
export function judgeShare(shot, game) {
  const known = game?.found ? game : null;
  const pick = known?.title ? ` Share again and pick "${known.title}".` : " Share again and pick the game window.";
  const warn = (text) => ({ level: "warn", text: text + pick });
  if (shot.surface === "monitor") return warn("A whole screen is shared, not the game window.");
  if (shot.surface === "browser") return warn("A browser tab is shared, not the game window.");
  const n = windowNumber(shot.label);
  if (n !== null && known?.hwnd) {
    if (n !== known.hwnd) return warn("The shared window is not the game window.");
    return shot.black ? { level: "warn", text: "The game window is shared but its picture is black. Is it minimised or in exclusive fullscreen?" } : { level: "ok", text: "The game window is shared." };
  }
  if (shot.black) return warn("The shared picture is black.");
  if (!known) return { level: "unsure", text: "Could not check which window is shared: MWatch is not running or has not found the game." };
  if (n === null && shot.label && !/^(screen|web-contents-media-stream):/.test(shot.label)) {
    return shot.label === known.title ? { level: "ok", text: "The shared window has the game's title." } : warn("The shared window has another title than the game.");
  }
  if (shot.width && known.w && !sizeFits(shot, known)) return warn(`The shared picture (${shot.width}x${shot.height}) does not have the game window's size (${known.w}x${known.h}).`);
  return { level: "unsure", text: "The size fits the game window, but this browser does not say which window it is." };
}
