// Live reload for every local app: the page asks its own server for a build token every 1.5 seconds. When the token
// changes (a code file was saved, or the server was restarted by the tray) the page refreshes itself, so what you see
// is always the current version. Switch off with localStorage "msclassic.livereload" = "off".
export function initLiveReload({ interval = 1500, path = "/__build" } = {}) {
  try { if (localStorage.getItem("msclassic.livereload") === "off") return; } catch { /* storage blocked */ }
  let token = null, wasDown = false, misses = 0;
  // a page busy with something a reload would end (Maple Watch while it watches a screen share) sets window.__holdReload:
  // the update then waits, with a note, until the page says it is free
  let held = null;
  const reload = () => {
    if (/** @type {any} */ (window).__holdReload?.()) {
      if (!held) { held = document.createElement("div"); held.textContent = "An update is ready: it loads when you stop sharing"; held.style.cssText = "position:fixed;right:12px;bottom:12px;z-index:99999;padding:6px 12px;border-radius:8px;background:#1b1f2a;color:#fff;font:12px system-ui;box-shadow:0 2px 10px #0006;opacity:.85"; document.body.appendChild(held); }
      const wait = setInterval(() => { if (!/** @type {any} */ (window).__holdReload?.()) { clearInterval(wait); location.reload(); } }, 1000);
      return "held";
    }
    const note = document.createElement("div");
    note.textContent = "Updated, refreshing…";
    note.style.cssText = "position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:99999;padding:6px 14px;border-radius:8px;background:#1b1f2a;color:#fff;font:13px system-ui;box-shadow:0 2px 10px #0006";
    document.body.appendChild(note);
    setTimeout(() => location.reload(), 350);
  };
  const tick = async () => {
    if (globalThis.document?.hidden) return;   // checked again the moment the tab is looked at
    try {
      const resp = await fetch(path, { cache: "no-store" });
      if (!resp.ok) throw new Error(String(resp.status));
      const t = (await resp.json()).token;
      misses = 0;
      if (token && t !== token && !held) return reload();
      if (wasDown && token === t) wasDown = false;
      token = t;
    } catch {
      if (++misses > 2) wasDown = true;
    }
  };
  // the first check waits until the page has loaded and gone quiet, so it never competes with the page's own first requests
  const start = () => { tick(); setInterval(tick, interval); globalThis.document?.addEventListener("visibilitychange", tick); };
  if (document.readyState === "complete") setTimeout(start, interval);
  else addEventListener("load", () => setTimeout(start, interval), { once: true });
}
