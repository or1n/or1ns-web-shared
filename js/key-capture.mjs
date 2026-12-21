// Generic key capture for a .ui-keycap box: click the box, press a key or a combo, get the text "Ctrl+Shift+R".
// Pure part (comboFromEvent) is tested; keyCaptureHandler wires it to a keydown event. Used by every "press the key you want" setting.
const NAMES = { " ": "Space", Esc: "Escape", Del: "Delete", Up: "ArrowUp", Down: "ArrowDown", Left: "ArrowLeft", Right: "ArrowRight" };
const MOD_KEYS = new Set(["Control", "Shift", "Alt", "Meta", "AltGraph"]);

/** The combo text of a keydown event, "" for a bare modifier press (still waiting for the real key). Letters upper-case, order Ctrl, Shift, Alt. */
export function comboFromEvent(e) {
  if (!e || MOD_KEYS.has(e.key)) return "";
  const k = NAMES[e.key] || (e.key.length === 1 ? e.key.toUpperCase() : e.key);
  return [e.ctrlKey && "Ctrl", e.shiftKey && "Shift", e.altKey && "Alt", k].filter(Boolean).join("+");
}
/** A keydown handler for a read-only box: Tab leaves, Escape or Backspace clear (onCombo("")), anything else is reported as a combo. */
export function keyCaptureHandler(onCombo) {
  return (e) => {
    if (e.key === "Tab") return;
    e.preventDefault();
    if (!e.ctrlKey && !e.shiftKey && !e.altKey && (e.key === "Escape" || e.key === "Backspace")) return onCombo("");
    const c = comboFromEvent(e); if (c) onCombo(c);
  };
}
