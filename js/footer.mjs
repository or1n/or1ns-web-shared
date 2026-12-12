// Shared footer for every MSClassic app. It sits inside the page frame, so it is exactly as wide as the header and the
// content. Columns: About this app, Data sources (with how old each one is), Apps (switch between them), Credits.
// Bottom bar: the legal note and a link to the top. CSS: design/shell.css (.footer).
//
//   renderFooter(host, { appId, about, sources: [{ name, url, used, age?: ISO time }], note, sourcesId })
// `host` is an element inside .frame (or the frame's child); apps come from /shared/apps.json.
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const MAKER = { name: "or1n", github: "https://github.com/or1n" };
const GITHUB_SVG = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8a8 8 0 0 0 5.47 7.59c.4.07.55-.17.55-.38v-1.34c-2.23.48-2.7-.95-2.7-.95-.36-.92-.89-1.17-.89-1.17-.73-.5.06-.49.06-.49.8.06 1.23.83 1.23.83.72 1.23 1.88.87 2.34.67.07-.52.28-.87.5-1.07-1.78-.2-3.65-.89-3.65-3.96 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.08-1.87 3.75-3.66 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>`;

import { html, render } from "./view.mjs";
let appsCache = null;
export async function loadApps() {
  if (appsCache) return appsCache;
  try { appsCache = await (await fetch("/shared/apps.json", { cache: "no-store" })).json(); }
  catch { appsCache = { apps: [], maker: MAKER }; }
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
    return `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>${s.used ? ` · ${esc(s.used)}` : ""}${age ? `<span class="age age--${age.level}" title="Newest data from this source in the hub">${esc(age.text)}</span>` : ""}</li>`;
  }).join("");
  const mySuite = ((reg.apps || []).find((a) => a.id === config.appId)?.suite) || "msclassic";
  const apps = (reg.apps || []).filter((a) => (a.suite || "msclassic") === mySuite).map((a) => a.id === config.appId
    ? `<li><span class="is-here" aria-current="page"><span class="footer__glyph">${esc(a.glyph)}</span>${esc(a.name)}<small>${esc(a.tagline)} · you are here</small></span></li>`
    : `<li><a href="${esc(a.url)}"><span class="footer__glyph">${esc(a.glyph)}</span>${esc(a.name)}<small>${esc(a.tagline)}</small></a></li>`).join("");
  host.innerHTML = `<footer class="footer">
    <div class="footer__grid">
      <section class="footer__col" aria-label="About">
        <h2>About</h2>
        <p class="small" style="margin:0">${esc(config.about || "A MapleStory Classic tool that runs on your PC. Your data stays on your computer.")}</p>
      </section>
      <section class="footer__col" aria-label="Data sources">
        <h2>Data sources</h2>
        <ul class="footer__list"${config.sourcesId ? ` id="${esc(config.sourcesId)}"` : ""}>${sources || "<li>No external sources</li>"}</ul>
      </section>
    </div>
    <div class="footer__bar">
      <span>Created by <a href="${esc(maker.github)}" target="_blank" rel="noopener">${esc(maker.name)}</a> · ${esc(config.note || "Not affiliated with Nexon. MapleStory is a trademark of Nexon Corporation. Prices are market asks read from the sources above and can change at any time.")}</span>
      <span><a href="#" data-storage>Where my data is saved</a> · <a href="#" data-jump="top">Back to top ↑</a></span>
    </div>
  </footer>`;
  host.querySelector('[data-storage]')?.addEventListener("click", async (e) => { e.preventDefault(); const m = await import("./suite-bar.mjs"); const mine = ((await loadApps()).apps || []).find((a) => a.id === config.appId); m.storageDialog(null, mine?.suite === "personal" ? "" : "http://127.0.0.1:8770"); });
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
    const b = e.target.closest("[data-jump]");
    if (!b) return;
    if (b.dataset.jump === "top") window.scrollTo({ top: 0, behavior: "smooth" });
    else (document.querySelector("footer.footer") || document.body.lastElementChild).scrollIntoView({ behavior: "smooth", block: "start" });
  });
  document.body.appendChild(nav);
}
