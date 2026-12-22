// Site kit: the behaviour for front pages that are websites (with /shared/design/site.css).
//   import { initSite } from "/shared/js/site-kit.mjs";
//   initSite({ key: "monoframe", langs: ["en", "nl"], render: (lang) => { ...draw the page in that language... } });
//
// What it does
//   theme     dark / light, stored in localStorage (<key>.theme); the first visit is dark.
//   language  stored in localStorage (<key>.lang); <html lang> is kept in sync; switching re-renders without a reload.
//             The first visit follows the browser language when it is one of `langs`.
//   dock      buttons with [data-sk-theme], [data-sk-lang="xx"] anywhere in the page are wired up.
//   menu      the dock sits at the bottom (default), on the left or on the right: a button with [data-sk-dock="bottom|left|right"] sets it,
//             [data-sk-dock-cycle] steps through the three; stored in localStorage (<key>.dock), set as <html data-dock>.
//   spotlight .sk-card follows the cursor (--mx / --my), one requestAnimationFrame per move.
//   reveal    .sk-reveal fades in when scrolled into view (IntersectionObserver), staggered per row.
//   copy      [data-sk-copy="text"] copies the text and shows a short toast.
// Every storage call is wrapped: a blocked storage only means the choice is not remembered.

const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } };

/** Shows a short message at the bottom of the page. */
let toastTimer = /** @type {ReturnType<typeof setTimeout> | 0} */ (0);
export function toast(text) {
  let t = document.querySelector(".sk-toast");
  if (!t) { t = document.createElement("div"); t.className = "sk-toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
  t.textContent = text; t.classList.add("is-on");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("is-on"), 1800);
}

/** Saves a file made in the page (a vCard, a text) without a server. */
export function download(name, text, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** A vCard 3.0 for a person or a business. Fields: name, org, title, email, phone, url, note, city, country. */
export function vcard({ name = "", first = "", last = "", org = "", title = "", email = "", phone = "", url = "", urls = [], note = "", city = "", country = "" }) {
  const e = (s) => String(s).replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");
  const lines = ["BEGIN:VCARD", "VERSION:3.0", `N:${e(last)};${e(first)};;;`, `FN:${e(name || [first, last].filter(Boolean).join(" "))}`];
  if (org) lines.push(`ORG:${e(org)}`);
  if (title) lines.push(`TITLE:${e(title)}`);
  if (email) lines.push(`EMAIL;TYPE=INTERNET,WORK:${email}`);
  if (phone) lines.push(`TEL;TYPE=WORK,VOICE:${phone}`);
  for (const u of [url, ...urls].filter(Boolean)) lines.push(`URL:${u}`);
  if (city || country) lines.push(`ADR;TYPE=WORK:;;;${e(city)};;;${e(country)}`);
  if (note) lines.push(`NOTE:${e(note)}`);
  lines.push("END:VCARD");
  return lines.join("\r\n") + "\r\n";
}

/** @param {{ key?: string, langs?: string[], render?: (lang: string) => void }} [o] */
export function initSite({ key = "site", langs = ["en"], render = () => {} } = {}) {
  const root = document.documentElement;

  // ---- theme ----
  const applyTheme = (t) => {
    root.dataset.theme = t;
    document.querySelectorAll("[data-sk-theme]").forEach((b) => { b.setAttribute("aria-pressed", String(t === "dark")); /** @type {HTMLElement} */ (b).dataset.state = t; });
    set(key + ".theme", t);
  };
  applyTheme(get(key + ".theme") || "dark");   // default: dark; a stored choice wins

  // ---- menu (dock) position ----
  const DOCKS = ["bottom", "left", "right"];
  const applyDock = (d) => {
    if (!DOCKS.includes(d)) d = "bottom";
    root.dataset.dock = d; set(key + ".dock", d);
    document.querySelectorAll("[data-sk-dock]").forEach((b) => b.setAttribute("aria-pressed", String(/** @type {HTMLElement} */ (b).dataset.skDock === d)));
  };
  applyDock(get(key + ".dock") || "bottom");

  // ---- language ----
  const browser = (navigator.language || "en").slice(0, 2).toLowerCase();
  let lang = get(key + ".lang") || (langs.includes(browser) ? browser : langs[0]);
  if (!langs.includes(lang)) lang = langs[0];
  const applyLang = (l) => {
    lang = l; root.lang = l; set(key + ".lang", l);
    render(l);
    document.querySelectorAll("[data-sk-lang]").forEach((b) => b.setAttribute("aria-pressed", String(/** @type {HTMLElement} */ (b).dataset.skLang === l)));
    applyTheme(root.dataset.theme);   // newly drawn theme buttons get their state
    reveal();
  };

  // ---- clicks: theme, language, copy ----
  document.addEventListener("click", (e) => {
    const dk = /** @type {Element} */ (e.target).closest("[data-sk-dock], [data-sk-dock-cycle]");
    if (dk) { applyDock(/** @type {HTMLElement} */ (dk).dataset.skDock || DOCKS[(DOCKS.indexOf(root.dataset.dock) + 1) % DOCKS.length]); return; }
    const t = /** @type {Element} */ (e.target).closest("[data-sk-theme]"); if (t) { applyTheme(root.dataset.theme === "dark" ? "light" : "dark"); return; }
    const l = /** @type {Element} */ (e.target).closest("[data-sk-lang]"); if (l) { if (/** @type {HTMLElement} */ (l).dataset.skLang !== lang) applyLang(/** @type {HTMLElement} */ (l).dataset.skLang); return; }
    const c = /** @type {Element} */ (e.target).closest("[data-sk-copy]");
    if (c) { e.preventDefault(); navigator.clipboard?.writeText(/** @type {HTMLElement} */ (c).dataset.skCopy).then(() => toast(/** @type {HTMLElement} */ (c).dataset.skCopied || "Copied"), () => toast(/** @type {HTMLElement} */ (c).dataset.skCopy)); }
  });

  // ---- spotlight: the card under the cursor gets the cursor position ----
  let frame = 0, last = null;
  document.addEventListener("pointermove", (e) => {
    last = e; if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0; const card = last.target.closest?.(".sk-card"); if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${last.clientX - r.left}px`); card.style.setProperty("--my", `${last.clientY - r.top}px`);
    });
  }, { passive: true });

  // ---- reveal on scroll, a short stagger for tiles that arrive together ----
  const io = "IntersectionObserver" in window ? new IntersectionObserver((list) => {
    let n = 0;
    for (const en of list) if (en.isIntersecting) { /** @type {HTMLElement} */ (en.target).style.setProperty("--sk-delay", `${Math.min(n++, 6) * 60}ms`); en.target.classList.add("is-in"); io.unobserve(en.target); }
  }, { rootMargin: "0px 0px -8% 0px" }) : null;
  function reveal() { document.querySelectorAll(".sk-reveal:not(.is-in)").forEach((el) => (io ? io.observe(el) : el.classList.add("is-in"))); }

  applyLang(lang);
  return { get lang() { return lang; }, setLang: applyLang, setTheme: applyTheme };
}
