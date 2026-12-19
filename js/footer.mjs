// Shared footer for every MSClassic app. It sits inside the page frame, so it is exactly as wide as the header and the
// content. Columns: About this app, Data sources (with how old each one is), Apps (switch between them), Credits.
// Bottom bar: the legal note and a link to the top. CSS: design/shell.css (.footer).
//
//   renderFooter(host, { appId, about, sources: [{ name, url, used, age?: ISO time }], note, sourcesId })
// `host` is an element inside .frame (or the frame's child); apps come from /shared/apps.json.

export const MAKER = { name: "or1n", github: "https://github.com/or1n" };

import { html, render, nothing, fresh, sty } from "./view.mjs";
let appsCache = null;
export async function loadApps() {
  if (appsCache) return appsCache;
  try { appsCache = await (await fetch("/shared/apps.json")).json(); }
  catch { appsCache = { apps: [], maker: MAKER }; }
  // B1: an app's address uses this page's own machine name (127.0.0.1, localhost or later a NAS name) with the app's suite port
  for (const a of appsCache.apps || []) {
    try { const u = new URL(a.url); if (/^(127\.0\.0\.1|localhost)$/.test(u.hostname)) { u.protocol = location.protocol; u.hostname = location.hostname; a.url = u.href; } } catch { /* no url */ }
  }
  return appsCache;
}

const ageOf = (iso) => {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  const h = (Date.now() - t) / 3600000;
  const text = h < 1 ? `${Math.max(1, Math.round(h * 60))} min ago` : h < 48 ? `${Math.round(h)} h ago` : `${Math.round(h / 24)} d ago`;
  return { text, level: h <= 6 ? "fresh" : h <= 48 ? "aging" : "stale" };
};

export async function renderFooter(host, config = {}) {
  if (!host) return;
  const reg = await loadApps();
  const maker = reg.maker || MAKER;
  const sources = (config.sources || []).map((s) => {
    const age = s.age ? ageOf(s.age) : null;
    return html`<li><a href=${s.url} target="_blank" rel="noopener">${s.name}</a>${s.used ? ` · ${s.used}` : ""}${age ? html`<span class=${"age age--" + age.level} title="Newest data from this source in the hub">${age.text}</span>` : nothing}</li>`;
  });
  fresh(html`<footer class="footer">
    <div class="footer__grid">
      <section class="footer__col" aria-label="About">
        <h2>About</h2>
        <p class="small" ${sty("margin:0")}>${config.about || "A MapleStory Classic tool that runs on your PC. Your data stays on your computer."}</p>
      </section>
      <section class="footer__col" aria-label="Data sources">
        <h2>Data sources</h2>
        <ul class="footer__list" id=${config.sourcesId || nothing}>${sources.length ? sources : html`<li>No external sources</li>`}</ul>
      </section>
    </div>
    <div class="footer__bar">
      <span>Created by <a href=${maker.github} target="_blank" rel="noopener">${maker.name}</a> · ${config.note || "MapleStory and all its art, sprites, icons and game data are by Nexon (originally Wizet). Not affiliated with Nexon. Prices are market asks read from the sources above and can change at any time."}</span>
      <span><a href="#" data-storage>Where my data is saved</a> · <a href="#" data-jump="top">Back to top ↑</a></span>
    </div>
  </footer>`, host);
  host.querySelector('[data-storage]')?.addEventListener("click", async (e) => { e.preventDefault(); const m = await import("./suite-bar.mjs"); m.storageDialog(null, ""); });
  host.querySelector('[data-jump="top"]')?.addEventListener("click", (e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); });
}

/** Jump buttons: "Top" and "Footer" in the bottom-left corner of any page. Call once per page. */
export function initJumpButtons() {
  if (document.querySelector(".jump-nav")) return;
  const nav = document.createElement("nav");
  nav.className = "jump-nav";
  nav.setAttribute("aria-label", "Page position");
  render(html`<button type="button" class="jump-nav__btn" data-jump="top" title="Go to the top of the page">↑ Top</button>
    <button type="button" class="jump-nav__btn" data-jump="footer" title="Go to the footer (sources and links)">↓ Footer</button>`, nav);
  nav.addEventListener("click", (e) => {
    const b = /** @type {Element} */ (e.target).closest("[data-jump]");
    if (!b) return;
    if (/** @type {HTMLElement} */ (b).dataset.jump === "top") window.scrollTo({ top: 0, behavior: "smooth" });
    else (document.querySelector("footer.footer") || document.body.lastElementChild).scrollIntoView({ behavior: "smooth", block: "start" });
  });
  document.body.appendChild(nav);
}
