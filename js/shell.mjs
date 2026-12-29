// The shell every MSClassic app shares: one header, one View menu, one footer, one way to change settings.
//   - header position: top (centred), left or right sidebar, chosen by the user, remembered, and shared across apps
//   - View menu: theme, shape (sharp / soft), menu position, cursor size, auto refresh
//   - app switcher (apps come from /shared/apps.json) and status dots for the hub and the Chrome extension
//   - footer inside the frame width (sources with their age), jump buttons, live reload when code changes
// One call per page, after the page's own markup exists:
//   await initShell({ appId: "sin-builder", footer: { sources: [...] }, theme: false, cursor: false })
// An app that already starts its own theme or cursor passes theme: false / cursor: false so nothing starts twice.
import "./central-store.mjs";   // first: saved settings come from the hub before anything reads them
import { setUiPref } from "./ui-cookie.mjs";
import { SHELL, appWords } from "./i18n-shell.mjs";
import "./server-log.mjs";
import { html, svg, render, nothing } from "./view.mjs";      // errors on this page go to the suite log (/api/log)
import { autoBento } from "./bento-layout.mjs";
import { initTableScroll } from "./table-scroll.mjs";
import { mountReportBug } from "./report-bug.mjs";
import { initTheme, initMenus } from "./ui.mjs";
import { initMapleCursor, bindCursorSize, setCursorScale, cursorScale, suiteCursor } from "./cursor.mjs";
import { renderFooter, initJumpButtons, loadApps } from "./footer.mjs";
import { initLiveReload } from "./live-reload.mjs";
import { enableCollapse } from "./collapse.mjs";
import { startControls } from "./inputs.mjs";
import { loading } from "./loading.mjs";
import { watchGameStatus } from "./game-status.mjs";
export { loading };
import { hub, hubOnline, hubOverview, hubPrefs, hubSetPref as hubSetPrefRaw, extensionVersion } from "./hub.mjs";
import { getPref, setPref, hasPref, applyPrefs } from "./suite-prefs.mjs";
import { applySuiteSettings, detectSuite, suiteCss } from "./suite-settings.mjs";
import { adoptCss } from "./css-sheet.mjs";
// the personal apps keep their choices in their own (shared) origin, never in the MSClassic hub
let personalSuite = false;
const hubSetPref = (k, v) => (personalSuite ? undefined : hubSetPrefRaw(k, v));
/** A new element; `content` is a lit template (html`...`), never a string of markup. */
const el = (tag, cls, content) => { const e = document.createElement(tag); if (cls) e.className = cls; if (content !== undefined) render(content, e); return e; };
const appIcon = (a) => a.icon ? html`<img src=${a.icon} alt="" class="app-link__ico" width="24" height="24">` : html`<span class="app-link__ico app-link__glyph" aria-hidden="true">${a.glyph || a.name[0]}</span>`;
const store = {
  get(k, d) { try { return localStorage.getItem("msclassic." + k) ?? d; } catch { return d; } },
  set(k, v) {
    try { localStorage.setItem("msclassic." + k, v); } catch { /* storage blocked */ }
    // first-paint copy for /shared/js/early-ui.js (the hub prefs stay the truth; initShell refreshes this after load)
    if (k === "nav" || k === "shape" || k === "collapsed") { try { setUiPref(k, v); } catch { /* cookie blocked */ } try { const c = JSON.parse(localStorage.getItem("msc.ui.v1") || "null"); localStorage.setItem("msc.ui.v1", JSON.stringify({ ...(c?.v === 1 ? c : {}), v: 1, [k]: String(v) })); } catch { /* storage blocked */ } }
  },
};
// ---- structure: .frame > .app-layout > (.topbar + .app-content), then #site-footer ----
function ensureLayout(frame) {
  if (frame.querySelector(":scope > .app-layout")) return frame.querySelector(":scope > .app-layout");
  const topbar = frame.querySelector(":scope > .topbar");
  const kids = [...frame.children];
  const layout = el("div", "app-layout");
  const content = el("div", "app-content");
  if (topbar) layout.appendChild(topbar);
  layout.appendChild(content);
  for (const k of kids) {
    if (k === topbar || k.matches("#site-footer, footer.footer")) continue;
    content.appendChild(k);
  }
  frame.querySelectorAll(":scope > footer.footer").forEach((f) => f.remove());
  let footer = frame.querySelector(":scope > #site-footer");
  if (!footer) { footer = el("div"); footer.id = "site-footer"; }
  frame.append(layout, footer);
  return layout;
}
const NAV = ["top", "left", "right"];
const NAV_LABEL = { top: "Top bar", left: "Left menu", right: "Right menu" };

/** @param {{ appId?: string, liveInputs?: boolean, footer?: { sources?: any[], [k: string]: any }, theme?: boolean, cursor?: boolean, liveReload?: boolean, defaultShape?: string, defaultNav?: string, themeKey?: string, arrange?: (string | { at: string, flatten?: string[], block?: string })[] }} [o] */
export async function initShell({ appId, liveInputs = false, footer = {}, theme = true, cursor = true, liveReload = true, defaultShape = "sharp", defaultNav = "left", themeKey = "msclassic.theme", arrange = [] } = {}) {
  autoBento(appId, arrange);
  try { initTableScroll(); } catch { /* hints are optional */ }   // every scrolling table says there is more, and when it ends   // blocks (tiles) in every view can be moved and resized by the user: one shared mechanism for every app
  try { loading.start("Starting…"); } catch { /* optional */ }
  const frame = document.querySelector(".frame");
  if (!frame) return null;
  const reg = await loadApps();
  const layout = ensureLayout(frame);
  const topbar = layout.querySelector(":scope > .topbar");

  // ---- stored choices ----
  const suiteSettings = applySuiteSettings(detectSuite());   // owner choices per suite (colours, density, motion, width, default menu)
  let nav = store.get("nav", suiteSettings.nav ?? defaultNav);
  let shape = store.get("shape", defaultShape);
  let collapsed = store.get("collapsed", "0") === "1";
  const setCollapsed = (v, push = true) => { collapsed = !!v; /** @type {HTMLElement} */ (frame).dataset.collapsed = collapsed ? "1" : "0"; store.set("collapsed", collapsed ? "1" : "0"); const t = frame.querySelector(".nav-toggle span"); if (t) t.textContent = collapsed ? "»" : "«"; if (push) hubSetPref("collapsed", collapsed ? "1" : "0"); };
  const setNav = (v, push = true) => { nav = NAV.includes(v) ? v : "top"; /** @type {HTMLElement} */ (frame).dataset.nav = nav; store.set("nav", nav); sync(); if (push) hubSetPref("nav", nav); };
  const setShape = (v, push = true) => { shape = v === "soft" ? "soft" : "sharp"; document.documentElement.dataset.shape = shape; store.set("shape", shape); sync(); if (push) hubSetPref("shape", shape); };
  /** @type {HTMLElement} */ (frame).dataset.nav = NAV.includes(nav) ? nav : "top";
  /** @type {HTMLElement} */ (frame).dataset.collapsed = collapsed ? "1" : "0";
  document.documentElement.dataset.shape = shape === "soft" ? "soft" : "sharp";

  // ---- header: apps as links with their own item icon, sections with icons, collapse button, maker button ----
  const here = (reg.apps || []).find((a) => a.id === appId);
  const own = reg.suites?.[here?.suite || "msclassic"];
  document.documentElement.dataset.suite = own?.look || here?.suite || "msclassic"; applyPrefs();   // re-read lang now the suite is known (English-only suites ignore a Dutch cookie)
  // the suite decides the section look (shell.css: MSClassic sections have the orange window header)
  const suiteLabel = reg.suites?.[here?.suite || "msclassic"]?.label || "MSClassic";
  const suiteApps = (reg.apps || []).filter((a) => (a.suite || "msclassic") === (here?.suite || "msclassic"));   // each suite lists only its own apps
  const brand = topbar?.querySelector(".brand");
  brand?.querySelector(":scope > div")?.classList.add("brand__text");
  // Same title block in every app: row 1 "MSClassic" (the game), row 2 the app's own name, then a description that always keeps two lines of room.
  const h1 = brand?.querySelector("h1, .brand__title");
  if (h1 && !brand.querySelector(".brand__game")) {
    h1.textContent = h1.textContent.replace(/^MSClassic\s+/i, "").trim();
    // a suite that renames a borrowed app (suites.<name>.own) heads the page with its own name for it, as its menu does
    if (own?.own?.[appId]) h1.textContent = appWords(here, document.documentElement.lang.startsWith("nl") ? "nl" : "en").name;
    const g = document.createElement("span"); g.className = "brand__game"; g.textContent = reg.suites?.[here?.suite || "msclassic"]?.game || suiteLabel; h1.before(g);
    if (!brand.querySelector(".brand__sub")) { const p = document.createElement("p"); p.className = "brand__sub"; h1.after(p); }
  }
  const titled = here && (document.documentElement.lang.startsWith("nl") ? appWords(here, "nl").name : here.title); // the tab is named in the language of the page
  if (here && document.title.indexOf(titled) < 0) document.title = titled;
  topbar?.querySelectorAll(".tab").forEach((t) => {
    if (t.querySelector(".tab__ico")) return;
    const label = t.textContent.trim();
    t.title = label;
    t.replaceChildren();
    render(html`<span class="tab__ico" aria-hidden="true">${t.dataset.iconImg ? html`<img src=${t.dataset.iconImg} alt="" width="24" height="24">` : t.dataset.icon || label.charAt(0)}</span><span class="tab__txt">${label}</span>`, t);
  });
  if (topbar && !topbar.querySelector(".app-links")) {
    const nav = el("nav", "app-links");
    nav.setAttribute("aria-label", `${suiteLabel} apps`);
    // names follow the suite language (appWords), drawn again when it changes
    const drawLinks = () => render(html`<span class="app-links__label">Apps</span>${suiteApps.map((a) => { const w = appWords(a, document.documentElement.lang); return html`<a class="app-link" href=${a.url} title=${`${w.name}: ${w.tagline}`} aria-current=${a.id === appId ? "page" : nothing}>${appIcon(a)}<span class="app-link__txt">${w.name}</span></a>`; })}`, nav);
    drawLinks();
    addEventListener("suite:prefs", drawLinks);
    const tabs = topbar.querySelector(".tabs");
    if (tabs) tabs.after(nav); else topbar.appendChild(nav);
  }
  if (topbar && !topbar.querySelector(".nav-toggle")) {
    const tg = el("button", "nav-toggle", html`<span aria-hidden="true">«</span>`);
    tg.type = "button";
    tg.setAttribute("aria-label", "Collapse or expand the menu");
    tg.addEventListener("click", () => setCollapsed(!collapsed));
    (brand || topbar).appendChild(tg);
  }

  // ---- drag and drop: reorder the sections and the apps in the header; the order is remembered ----
  const sortable = (container, itemSel, idOf, key) => {
    if (!container) return;
    let saved = []; try { saved = JSON.parse(store.get(key, "[]")); } catch { saved = []; }
    const items = () => [...container.querySelectorAll(itemSel)];
    for (const id of saved) { const el = items().find((i) => idOf(i) === id); if (el) container.appendChild(el); }
    let drag = null;
    items().forEach((i) => { i.draggable = true; i.dataset.sortId = idOf(i); });
    container.addEventListener("dragstart", (e) => { const t = e.target.closest?.(itemSel); if (!t) return; drag = t; t.classList.add("is-dragging"); container.classList.add("is-sorting"); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", idOf(t)); });
    container.addEventListener("dragover", (e) => {
      if (!drag) return; e.preventDefault();
      const t = e.target.closest?.(itemSel); items().forEach((i) => i.classList.remove("drop-before", "drop-after"));
      if (!t || t === drag) return;
      const r = t.getBoundingClientRect(), vertical = container.scrollHeight > container.clientHeight + 4 || getComputedStyle(container).display === "grid" || /** @type {HTMLElement} */ (frame).dataset.nav !== "top";
      const after = vertical ? e.clientY > r.top + r.height / 2 : e.clientX > r.left + r.width / 2;
      t.classList.add(after ? "drop-after" : "drop-before");
    });
    container.addEventListener("drop", (e) => {
      if (!drag) return; e.preventDefault();
      const t = e.target.closest?.(itemSel);
      if (t && t !== drag) t.classList.contains("drop-after") ? t.after(drag) : t.before(drag);
      store.set(key, JSON.stringify(items().map(idOf)));
    });
    container.addEventListener("dragend", () => { drag?.classList.remove("is-dragging"); items().forEach((i) => i.classList.remove("drop-before", "drop-after")); container.classList.remove("is-sorting"); drag = null; });
  };
  sortable(topbar?.querySelector(".tabs"), ".tab", (t) => t.dataset.view || t.id || t.textContent.trim(), "order.tabs." + appId);
  // the app order is fixed for every app (shared/apps.json); an order dragged in an older version is dropped here, so all apps match
  try { localStorage.removeItem("msclassic.order.apps"); } catch { /* storage blocked */ }

  // ---- header: tools (status dots, View menu) ----
  let actions = topbar?.querySelector(".topbar__actions");
  if (topbar && !actions) { actions = el("div", "topbar__actions"); topbar.appendChild(actions); }
  queueMicrotask(() => { try { mountReportBug(appId, actions || null); } catch { /* optional */ } });   // first in the header tools, after they are drawn
  const dots = el("span", "dots");
  // the personal suite has no hub or extension: its status row holds the language switch and the storage button instead
  // every suite except MSClassic (Personal, Monoframe) works without the hub; only Personal has the Storage button
  const personal = !!here?.suite && here.suite !== "msclassic"; personalSuite = personal;
  const storage = here?.suite === "personal" || own?.look === "personal";
  if (own?.colors) adoptCss(suiteCss(own.colors), document, window, "suite-colors");   // a suite that borrows another's look keeps its own colours
  if (personal) {
    const drawPersonal = () => { const nl = getPref("lang") === "nl"; render(html`<button type="button" class="btn btn--ghost btn--sm" data-lang-toggle title=${SHELL[nl ? "nl" : "en"].langNow} aria-label=${`${nl ? "NL EN" : "EN NL"}: ${SHELL[nl ? "nl" : "en"].langNow}`}><b>${nl ? "NL" : "EN"}</b> <span class="muted" aria-hidden="true">${nl ? "EN" : "NL"}</span></button>${storage ? html`<button type="button" class="btn btn--ghost btn--sm" data-storage title=${SHELL[nl ? "nl" : "en"].storageTip}>${SHELL[nl ? "nl" : "en"].storage}</button>` : nothing}`, dots); };
    drawPersonal(); addEventListener("suite:prefs", drawPersonal); import("./profile-switch.mjs").then((m) => m.mountProfileSwitch(actions)).catch(() => {}); import("./i18n-chrome.mjs").then((m) => m.startChrome()).catch(() => {});
    dots.addEventListener("click", async (e) => {
      if (e.target.closest("[data-lang-toggle]")) setPref("lang", getPref("lang") === "nl" ? "en" : "nl");
      if (e.target.closest("[data-storage]")) (await import("./suite-bar.mjs")).storageDialog(here.header ? [here.header, "1"] : null);
    });
  } else render(html`<span class="dot" id="dot-hub" title="The MSClassic hub (your local database)">Hub</span><span class="dot" id="dot-ext" title="The Chrome extension that reads the markets">Extension</span><span class="dot dot--warn" id="dot-rate" hidden>Slowed</span>`, dots);
  const view = el("details", "menu view-menu");
  render(html`<summary class="btn btn--ghost btn--sm" title="More settings: theme, auto refresh" aria-label="More settings">⚙</summary>
    <div class="menu__list">
      <div class="view-menu__group"><span class="view-menu__label">Menu position</span>
        <div class="seg" role="group" aria-label="Menu position">${NAV.map((n) => html`<button type="button" class="seg__btn" data-nav=${n} aria-pressed="false">${n[0].toUpperCase() + n.slice(1)}</button>`)}</div></div>
      <div class="view-menu__group"><span class="view-menu__label">Look</span>
        <div class="seg" role="group" aria-label="Shape"><button type="button" class="seg__btn" data-shape="sharp" aria-pressed="false">Sharp</button><button type="button" class="seg__btn" data-shape="soft" aria-pressed="false">Soft</button></div></div>
      <div class="view-menu__group" id="vm-theme"><span class="view-menu__label">Theme</span>
        <div class="seg" role="group" aria-label="Theme"><button type="button" class="seg__btn" data-theme-set="light" aria-pressed="false">Light</button><button type="button" class="seg__btn" data-theme-set="dark" aria-pressed="false">Dark</button></div></div>
      <div class="view-menu__group" id="vm-cursor"><span class="view-menu__label">Cursor size</span></div>
      <label class="view-menu__check"><input type="checkbox" id="vm-live"> Refresh the page when the app changes</label>
      <label class="view-menu__check" title="Off: graphs are drawn as plain lines (hovering still shows each value)"><input type="checkbox" id="vm-dots"> Dots on graph lines</label>
    </div>`, view);
  const maker = el("a", "btn btn--ghost btn--sm by-maker", html`<span aria-hidden="true">★</span> by ${(reg.maker || {}).name || "or1n"}`);
  maker.href = (reg.maker || {}).github || "https://github.com/or1n"; maker.target = "_blank"; maker.rel = "noopener"; maker.title = "Created by or1n: opens GitHub";
  // compact controls: menu position (3 icons), shape (square or round), cursor size (small slider); theme button is added below
  const ico = (shapes) => html`<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">${shapes}</svg>`;
  const ctrl = el("div", "hdr-controls");
  render(html`<details class="menu layout-menu"><summary class="btn btn--ghost btn--sm hdr-icon" title="Layout: where the menu sits, and arranging the blocks" aria-label="Layout">${ico(svg`<rect x="2" y="3" width="16" height="14" rx="2"/><path d="M7 3v14"/>`)}</summary><div class="menu__list" role="menu">
      <p class="menu__h">Menu position</p>
      <button type="button" role="menuitemradio" data-nav="top" aria-pressed="false">${ico(svg`<rect x="2" y="3" width="16" height="14" rx="2"/><path d="M2 7h16"/>`)} On top</button>
      <button type="button" role="menuitemradio" data-nav="left" aria-pressed="false">${ico(svg`<rect x="2" y="3" width="16" height="14" rx="2"/><path d="M7 3v14"/>`)} On the left</button>
      <button type="button" role="menuitemradio" data-nav="right" aria-pressed="false">${ico(svg`<rect x="2" y="3" width="16" height="14" rx="2"/><path d="M13 3v14"/>`)} On the right</button>
</div></details>
    <button type="button" class="btn btn--ghost btn--sm hdr-icon hdr-arrange" title="Arrange: drag and resize the blocks of this page (the layout is remembered)" aria-label="Arrange blocks" aria-pressed="false">${ico(svg`<rect x="2" y="2" width="7" height="7" rx="1"/><rect x="11" y="2" width="7" height="7" rx="1"/><rect x="2" y="11" width="16" height="7" rx="1"/>`)}</button>
    <button type="button" class="seg__btn hdr-icon hdr-shape" title="Corners: sharp or round" aria-label="Switch between sharp and round corners">${ico(svg`<rect class="sq" x="3" y="3" width="14" height="14" rx="1"/>`)}</button>`, ctrl);
  try { if (localStorage.getItem("bento.arrange") === "1") ctrl.querySelector(".hdr-arrange")?.setAttribute("aria-pressed", "true"); } catch { /* ignore */ }
  ctrl.querySelector(".hdr-arrange")?.addEventListener("click", (e) => { const on = e.currentTarget.getAttribute("aria-pressed") !== "true"; e.currentTarget.setAttribute("aria-pressed", String(on)); try { localStorage.setItem("bento.arrange", on ? "1" : "0"); } catch { /* ignore */ } window.dispatchEvent(new CustomEvent("msc-arrange", { detail: { on } })); });
  ctrl.querySelector(".hdr-shape").addEventListener("click", () => setShape(shape === "soft" ? "sharp" : "soft"));
  ctrl.querySelectorAll("[data-nav]").forEach((b) => b.addEventListener("click", () => setNav(b.dataset.nav)));
  const appsMenu = el("details", "menu apps-menu");
  render(html`<summary class="btn btn--ghost btn--sm" title=${`${suiteLabel} apps`} aria-label=${`${suiteLabel} apps`}><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14"/></svg></summary><div class="menu__list" role="menu">${suiteApps.map((a) => html`<a class="app-link" role="menuitem" href=${a.url} aria-current=${a.id === appId ? "page" : nothing}>${appIcon(a)}<span class="app-link__txt">${a.name}<small class="muted"> ${a.tagline}</small></span></a>`)}</div>`, appsMenu);
  // Same header in every app: [brand] [sections] ... [apps] [controls] [status]. Page-specific buttons (import, export...) move into the page.
  if (actions) {
    const own = [...actions.children];
    const pageActions = el("div", "page-actions");
    own.filter((c) => c.id !== "theme-btn" && !c.querySelector?.("#cursor-size") && !c.matches?.(".cursor-size, .dots, .hdr-controls")).forEach((c) => pageActions.appendChild(c));
    if (pageActions.children.length) { const sb = document.getElementById("source-bar"); (sb ? sb.before(pageActions) : layout.querySelector(".app-content")?.prepend(pageActions)); }
    actions.append(ctrl);
    actions.append(dots);
    actions.append(appsMenu);
    const tb0 = document.getElementById("theme-btn"); if (tb0 && actions.contains(tb0)) dots.before(tb0);
  }
  setCollapsed(collapsed, false); store.set("nav", nav); store.set("shape", shape);

  /** @type {HTMLElement | null} */ let slider = null;   // stays null without a game cursor
  // only a suite with a game cursor (MSClassic) gets the cursor and its size slider; the others keep the system cursor
  if (suiteCursor(document.documentElement.dataset.suite)) {
    // cursor size: reuse the app's own slider when it has one, else make one
    const group = view.querySelector("#vm-cursor");
    slider = document.getElementById("cursor-size");
    if (slider) group.appendChild(slider.closest("label") || slider);
    else {
      const lab = el("label", "cursor-size", html`<input id="cursor-size" type="range" min="1" max="3" step="0.1" aria-label="Cursor size"><output id="cursor-size-out" class="small"></output>`);
      group.appendChild(lab);
      slider = lab.querySelector("input");
    }
    const lab = slider.closest("label");
    lab?.querySelector("span.small.muted")?.remove();
    if (lab) { lab.classList.add("cursor-size"); lab.title = "Cursor size"; ctrl.appendChild(lab); }   // the cursor size slider lives in the header
    if (cursor) { initMapleCursor(); bindCursorSize(slider, document.getElementById("cursor-size-out")); }
    slider.addEventListener("change", () => hubSetPref("cursorScale", String(/** @type {HTMLInputElement} */ (slider).value)));
  } else view.querySelector("#vm-cursor")?.remove();

  // theme: a quick toggle button stays in the header; the View menu has the same choice
  let themeBtn = document.getElementById("theme-btn");
  if (!themeBtn && actions) {
    themeBtn = el("button", "icon-btn", html`<span id="theme-icon" aria-hidden="true">☾</span>`);
    themeBtn.id = "theme-btn"; /** @type {HTMLInputElement} */ (themeBtn).type = "button";
    (actions.querySelector(".dots") ? actions.querySelector(".dots").before(themeBtn) : actions.appendChild(themeBtn));
  }
  if (theme) initTheme({ button: themeBtn, icon: document.getElementById("theme-icon"), key: themeKey });
  // the header controls are three fixed rows in every app: buttons, cursor size, status lights (they do not move around between apps)
  try {
    const row = (cls) => { const r = el("div", "hdr-row " + cls); return r; };
    const r1 = row("hdr-row--buttons"), r2 = row("hdr-row--cursor"), r3 = row("hdr-row--status");
    ctrl.querySelectorAll(":scope > .layout-menu, :scope > .hdr-arrange, :scope > .hdr-shape").forEach((x) => r1.appendChild(x));
    if (themeBtn) { themeBtn.classList.add("hdr-icon"); if (!themeBtn.getAttribute("aria-label")) themeBtn.setAttribute("aria-label", "Switch between light and dark"); if (!themeBtn.title) themeBtn.title = "Light or dark"; r1.appendChild(themeBtn); }
    const cur = ctrl.querySelector(".cursor-size"); if (cur) r2.appendChild(cur);
    r3.appendChild(dots);
    ctrl.append(r1, r2, r3);
  } catch { /* the old layout still works */ }
  const applyTheme = (t, push = true) => {
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem(themeKey, t); } catch { /* storage blocked */ }
    if (getPref("theme") !== t) setPref("theme", t);   // the shared suite_theme cookie: the same choice on every page, set before first paint by boot-prefs.js
    const icon = document.getElementById("theme-icon"); if (icon) icon.textContent = t === "dark" ? "☾" : "☀";
    sync();
    if (push) hubSetPref("theme", t);
  };
  new MutationObserver(() => { const t = document.documentElement.dataset.theme; sync(); if (t) hubSetPref("theme", t); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  // ---- View menu wiring ----
  const sync = () => {
    view.querySelectorAll("[data-nav]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.nav === nav)));
    ctrl.querySelectorAll("[data-nav]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.nav === nav)));
    const sq = ctrl.querySelector(".sq"); if (sq) sq.setAttribute("rx", shape === "soft" ? "7" : "1");
    view.querySelectorAll("[data-shape]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.shape === shape)));
    const t = document.documentElement.dataset.theme || "dark";
    view.querySelectorAll("[data-theme-set]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.themeSet === t)));
    const sm = view.querySelector("summary"); if (sm) sm.title = `Menu: ${NAV_LABEL[nav]} · ${shape} look · ${t} theme`;
  };
  view.addEventListener("click", (e) => {
    const n = e.target.closest("[data-nav]"), s = e.target.closest("[data-shape]"), t = e.target.closest("[data-theme-set]");
    if (n) setNav(n.dataset.nav);
    if (s) setShape(s.dataset.shape);
    if (t) applyTheme(t.dataset.themeSet);
  });
  const dotsBox = view.querySelector("#vm-dots");
  try { dotsBox.checked = localStorage.getItem("ui.chartDots") === "on"; } catch { /* storage blocked */ }
  dotsBox.addEventListener("change", () => { try { localStorage.setItem("ui.chartDots", dotsBox.checked ? "on" : "off"); } catch { /* */ } document.documentElement.dataset.chartDots = dotsBox.checked ? "on" : "off"; });
  document.documentElement.dataset.chartDots = dotsBox.checked ? "on" : "off";
  const liveBox = view.querySelector("#vm-live");
  liveBox.checked = store.get("livereload", "on") !== "off";
  try { if (localStorage.getItem("msclassic.livereload") === "off") liveBox.checked = false; } catch { /* storage blocked */ }
  liveBox.addEventListener("change", () => { const v = liveBox.checked ? "on" : "off"; store.set("livereload", v); try { localStorage.setItem("msclassic.livereload", v === "off" ? "off" : "on"); } catch { /* */ } hubSetPref("livereload", v); });
  initMenus();
  // Menus never hide behind the page or run off the screen: they are placed beside the button and clamped to the window.
  const place = (d) => {
    const list = d.querySelector(".menu__list"); if (!list || !d.open) return;
    list.style.position = "fixed"; list.style.right = "auto"; list.style.bottom = "auto"; list.style.zIndex = "1000"; list.style.maxHeight = (innerHeight - 16) + "px"; list.style.overflow = "auto";
    const r = d.querySelector("summary").getBoundingClientRect(), w = list.offsetWidth, h = list.offsetHeight;
    const side = /** @type {HTMLElement} */ (frame).dataset.nav === "left" && r.right + w + 12 < innerWidth;
    let left = side ? r.right + 8 : r.left, top = side ? r.top : r.bottom + 4;
    if (/** @type {HTMLElement} */ (frame).dataset.nav === "right" && r.left - w - 12 > 0) { left = r.left - w - 8; top = r.top; }
    left = Math.max(8, Math.min(left, innerWidth - w - 8));
    top = Math.max(8, Math.min(top, innerHeight - h - 8));
    list.style.left = left + "px"; list.style.top = top + "px";
  };
  document.addEventListener("toggle", (e) => { if (e.target instanceof HTMLDetailsElement && e.target.classList.contains("menu")) place(e.target); }, true);
  addEventListener("resize", () => document.querySelectorAll("details.menu[open]").forEach(place));
  sync();

  // ---- status dots ----
  const dotHub = dots.querySelector("#dot-hub"), dotExt = dots.querySelector("#dot-ext");
  const paintDots = async () => {
    const online = await hubOnline();
    dotHub.className = `dot ${online ? "dot--on" : "dot--off"}`;
    dotHub.title = online ? "The hub is running: data is read from and saved to your local database" : "The hub is off. Switch it on in the tray menu (bottom right of the taskbar).";
    try {
      const rl = await hub("/api/rate-limits", { ttl: 0 });
      const recent = (rl.recent || []).filter((r) => Date.now() - Date.parse(r.at) < 15 * 60000);
      const dotRate = dots.querySelector("#dot-rate");
      dotRate.hidden = recent.length === 0;
      if (recent.length) dotRate.title = `A site asked us to slow down (HTTP 429) ${recent.length} time(s) in the last 15 minutes: ${[...new Set(recent.map((r) => r.host))].join(", ")}. The extension waits and goes slower; nothing is lost.`;
    } catch { /* hub off */ }
    const v = extensionVersion();
    dotExt.className = `dot ${v ? "dot--on" : "dot--warn"}`;
    dotExt.title = v ? `Chrome extension ${v} is active on this page` : "Extension not detected on this page. Install or enable MSClassic Market Export in Chrome.";
  };
  if (!personal) {
    watchGameStatus();
    paintDots();
    const dotsIfSeen = () => { if (!document.hidden) paintDots(); };   // a tab nobody sees asks nothing
    setInterval(dotsIfSeen, 8000);
    document.addEventListener("visibilitychange", dotsIfSeen);
    new MutationObserver(paintDots).observe(document.documentElement, { attributes: true, attributeFilter: ["data-msc-extension"] });
  }

  // ---- footer (sources get their age from the hub) ----
  const host = document.getElementById("site-footer");
  const sources = (footer.sources || []).map((s) => ({ ...s }));
  if (!personal) await renderFooter(host, { appId, ...footer, sources });
  if (!personal) hubOverview().then((o) => {
    const cozy = [o.price_points?.newest, o.scans?.newest].filter(Boolean).sort().pop();
    const ages = { cozy, meowdb: o.cards?.newest };
    const filled = sources.map((s) => ({ ...s, age: s.ageFrom ? ages[s.ageFrom] || s.age : s.age }));
    renderFooter(host, { appId, ...footer, sources: filled });
  }).catch(() => { /* hub off: no ages */ });

  // order in every app: brand, sections, apps, then the site controls and status at the very bottom
  { const al = topbar?.querySelector(".app-links"), ac = topbar?.querySelector(".topbar__actions"); if (al && ac) ac.before(al); }
  initJumpButtons();
  if (liveReload) initLiveReload();
  if (liveInputs) startLiveInputs();

  // ---- settings that follow you across apps: the hub keeps the last choice ----
  if (!personal) hubPrefs(["theme", "nav", "shape", "collapsed", "cursorScale"]).then((p) => {
    if (p.collapsed && (p.collapsed.value === "1") !== collapsed) setCollapsed(p.collapsed.value === "1", false);
    if (p.cursorScale && Number(p.cursorScale.value) > 0 && Number(p.cursorScale.value) !== cursorScale()) { const v = setCursorScale(Number(p.cursorScale.value)); if (slider) /** @type {HTMLInputElement} */ (slider).value = String(v); const out = document.getElementById("cursor-size-out"); if (out) out.textContent = Math.round(v * 100) + "%"; }
    if (p.nav && NAV.includes(p.nav.value) && p.nav.value !== nav) setNav(p.nav.value, false);
    if (p.shape && p.shape.value !== shape) setShape(p.shape.value, false);
    if (!hasPref("theme") && p.theme && (p.theme.value === "light" || p.theme.value === "dark") && p.theme.value !== document.documentElement.dataset.theme) applyTheme(p.theme.value, false);
  }).catch(() => { /* hub off: this app's own choices stay */ });

  try { enableCollapse(); } catch { /* optional */ }
  try { startControls(); } catch { /* optional */ }
  loading.step("Page ready", 0.35);
  // An app that loads data after this sets window.__appLoading = true and calls loading.done() when its first draw is finished.
  if (!/** @type {any} */ (window).__appLoading) setTimeout(() => loading.done(), 900);
  return { frame, layout, topbar, setNav, setShape };
}

// Live inputs: a number, search or text box applies shortly after you stop typing (and on the arrows and the wheel),
// without clicking away. The box keeps its focus and caret when the page redraws around it.
function startLiveInputs() {
  let timer = null;
  const signature = (el) => ({ id: el.id, tag: el.tagName, cls: String(el.className || "").split(" ")[0], data: [...el.attributes].filter((a) => a.name.startsWith("data-")).map((a) => [a.name, a.value]), pos: el.selectionStart ?? null, label: el.getAttribute("aria-label") });
  const find = (sg) => {
    if (sg.id) return document.getElementById(sg.id);
    const list = [...document.querySelectorAll(sg.tag + (sg.cls ? "." + CSS.escape(sg.cls) : ""))].filter((e) => sg.data.every(([n, v]) => e.getAttribute(n) === v));
    return list[0] || null;
  };
  document.addEventListener("input", (e) => {
    const el = e.target;
    if (!(el instanceof HTMLInputElement) || !["number", "search", "text"].includes(el.type) || el.closest(".statw") || el.dataset.live === "off" || e.isTrusted === false) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      const sg = signature(el);
      el.dispatchEvent(new Event("change", { bubbles: true }));
      let tries = 0;
      const restore = () => {
        const now = find(sg);
        if (now && document.activeElement !== now) { /** @type {HTMLElement} */ (now).focus(); try { if (sg.pos != null) /** @type {HTMLInputElement} */ (now).setSelectionRange(sg.pos, sg.pos); } catch { /* number boxes have no caret */ } }
        if (++tries < 6) setTimeout(restore, 150);
      };
      setTimeout(restore, 60);
    }, 350);
  }, true);
}
