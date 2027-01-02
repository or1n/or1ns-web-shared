// Live reload for every local app: the page asks its own server for a build token every 1.5 seconds. When the token
// changes (a code file was saved, or the server was restarted by the tray) and then stays the same for a few seconds, the
// page refreshes itself, so what you see is always the current version. Typed input is not thrown away: while a field you
// typed in differs from what it held, or the page says it is busy (window.__holdReload), a note with a button waits instead.
// A server without /__build (404) is not asked again. Switch off with localStorage "msclassic.livereload" = "off".

const SKIP_TYPES = new Set(["search", "checkbox", "radio", "button", "submit", "range", "file", "hidden", "color"]);
const valueOf = (el) => (el.isContentEditable ? el.textContent : el.value);

/** True while a field the user typed in is still on the page, is not empty and differs from what it held before. */
export function hasTypedInput(edited) {
  for (const [el, before] of edited) {
    if (el.isConnected === false) { edited.delete(el); continue; }
    const now = valueOf(el);
    if (now !== "" && now !== before) return true;
  }
  return false;
}

/** Decides from the tokens seen when to reload: a new token must stay the same for `settle` ms (the server may still restart). */
export function createReloadGate(settle = 5000) {
  let first = null, next = null, since = 0;
  return (token, now) => {
    if (first === null) { first = token; return false; }
    if (token === first) { next = null; return false; }
    if (token !== next) { next = token; since = now; }
    return now - since >= settle;
  };
}

function trackInput(edited) {
  const remember = (e) => {
    const el = /** @type {any} */ (e.target);
    if (!el || edited.has(el) || SKIP_TYPES.has(el.type) || !(el.isContentEditable || "value" in el)) return;
    edited.set(el, el.isContentEditable ? el.textContent : (el.defaultValue ?? ""));
  };
  document.addEventListener("focusin", remember, true);
  document.addEventListener("input", remember, true);
  // a sent form is saved: its fields no longer hold the page back
  document.addEventListener("submit", (e) => { for (const el of edited.keys()) if (/** @type {any} */ (e.target).contains(el)) edited.delete(el); }, true);
}

function note(text, button, onClick) {
  const nl = (document.documentElement.lang || "").startsWith("nl");
  const box = document.createElement("div");
  box.setAttribute("role", "status");
  box.textContent = text[nl ? 1 : 0];
  box.style.cssText = "position:fixed;right:12px;bottom:12px;z-index:99999;padding:6px 12px;border-radius:8px;background:#1b1f2a;color:#fff;font:13px system-ui;box-shadow:0 2px 10px #0006";
  if (button) {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = button[nl ? 1 : 0]; b.style.cssText = "margin-left:10px;font:inherit;cursor:pointer";
    b.addEventListener("click", onClick);
    box.appendChild(b);
  }
  document.body.appendChild(box);
  return box;
}

let started = false;
export function initLiveReload({ interval = 1500, path = "/__build", settle = 5000 } = {}) {
  if (started) return;
  started = true;
  try { if (localStorage.getItem("msclassic.livereload") === "off") return; } catch { /* storage blocked */ }
  const edited = new Map(), gate = createReloadGate(settle);
  trackInput(edited);
  const busy = () => !!(/** @type {any} */ (window).__holdReload?.()) || hasTypedInput(edited);
  let held = false, /** @type {any} */ timer = 0;
  const reload = () => {
    note(["Updated, refreshing…", "Bijgewerkt, vernieuwen…"]);
    setTimeout(() => location.reload(), 350);
  };
  const ready = () => {
    clearInterval(timer);
    if (!busy()) return reload();
    held = true;
    const box = note(["An update is ready: it loads when you are done", "Er staat een update klaar: die laadt als je klaar bent"], ["Reload now", "Nu herladen"], () => location.reload());
    const wait = setInterval(() => { if (!busy()) { clearInterval(wait); box.remove(); reload(); } }, 1000);
  };
  const tick = async () => {
    if (held || globalThis.document?.hidden) return;   // checked again the moment the tab is looked at
    try {
      const resp = await fetch(path, { cache: "no-store" });
      if (resp.status === 404) return clearInterval(timer);   // this server has no build token
      if (!resp.ok) return;
      if (gate((await resp.json()).token, Date.now()) && !held) ready();
    } catch { /* server restarting: ask again */ }
  };
  // the first check waits until the page has loaded and gone quiet, so it never competes with the page's own first requests
  const start = () => { timer = setInterval(tick, interval); tick(); globalThis.document?.addEventListener("visibilitychange", tick); };
  if (document.readyState === "complete") setTimeout(start, interval);
  else addEventListener("load", () => setTimeout(start, interval), { once: true });
}
