// Source bar: says where a set of data came from, how old it is, and gets new data through the Chrome extension.
// One component for every app (Potion Market, NX Portfolio, Sin Builder).
//
//   const bar = mountSourceBar(host, {
//     label: "Prices",
//     source: { name: "cozy.markets · Use", url: "https://cozy.markets/items?cat=Use" },
//     job: { kind: "list-prices", params: { url: "https://cozy.markets/items?cat=Use" } },
//     load: async () => ({ capturedAt, count, note }),     // reads what the hub has now
//     onUpdated: (jobResult) => {},                          // new data arrived: re-read and redraw
//   });
//   bar.refresh()  re-reads the hub and redraws the bar
//
// "Get new prices" makes a job in the hub and opens the right page of the site; the extension does the reading there
// (list pages in a few requests, 100 ms apart, like browsing) and sends you back. Without the extension the bar says so.
import { getNewData, extensionVersion } from "./hub.mjs";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function ageInfo(iso, { freshH = 2, agingH = 24 } = {}) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return { text: "no data yet", level: "stale" };
  const min = Math.max(0, Math.round((Date.now() - t) / 60000));
  const text = min < 2 ? "just now" : min < 90 ? `${min} min ago` : min < 2880 ? `${Math.round(min / 60)} h ago` : `${Math.round(min / 1440)} days ago`;
  const h = min / 60;
  return { text, level: h <= freshH ? "fresh" : h <= agingH ? "aging" : "stale", min };
}

export function mountSourceBar(host, opts) {
  const { label = "Data", source, job, load, onUpdated, getLabel = "Get new data", thresholds } = opts;
  host.classList.add("source-bar");
  let busy = false;

  let seq = 0;
  async function draw(message = "", tone = "") {
    let info = null; const my = ++seq;
    try { info = await load(); } catch (err) { message = message || err.message; tone = tone || "is-bad"; }
    if (my !== seq) return;   /* a newer redraw started meanwhile: its numbers win */
    const age = ageInfo(info?.capturedAt, thresholds);
    const ext = extensionVersion();
    host.innerHTML = `
      <div class="source-bar__main">
        <span class="source-bar__label">${esc(label)}</span>
        <a href="${esc(source.url)}" target="_blank" rel="noopener" title="Open this source">${esc(source.name)}</a>
        <span class="source-bar__age ${age.level}" title="${info?.capturedAt ? esc(new Date(info.capturedAt).toLocaleString("en-GB")) : ""}">${info?.capturedAt ? "read <b>" + esc(age.text.replace(/ ago$/, "")) + "</b> ago" : "not read yet"}</span>
        ${info?.count != null ? `<span><b>${esc(Number(info.count).toLocaleString("en-US"))}</b> ${esc(info.unit || "items")}</span>` : ""}
        ${info?.window ? `<span class="source-bar__window" title="The data covers this period">window <b>${esc(String(info.window).replace(/^listings of the last /i, "").replace(/ hours?$/i, "H").replace(/ minutes?$/i, " min"))}</b></span>` : ""}
        ${info?.note ? `<span class="muted">${esc(info.note)}</span>` : ""}
      </div>
      <div class="source-bar__actions">
        <span class="source-bar__msg ${tone}" role="status" aria-live="polite">${esc(message || (ext ? "" : "Extension not detected on this page: install or enable MSClassic Market Export in Chrome."))}</span>
        ${job ? `<button type="button" class="btn btn--primary btn--sm" ${busy ? "disabled aria-busy=\"true\"" : ""} title="Opens ${esc(source.name)} in a new tab; the extension reads it and sends you back">${busy ? "Waiting for the extension…" : esc(getLabel)}</button>` : ""}
      </div>`;
    host.querySelector("button")?.addEventListener("click", run);
  }

  async function run() {
    if (busy) return;
    busy = true;
    await draw("Opening the source page…");
    try {
      const done = await getNewData(typeof job === "function" ? await job() : job, {   // job can be worked out at the click (which items to scan)
        onProgress: (t) => draw(t) });
      busy = false;
      await draw(`Done: ${done.result?.count ?? "new"} items saved.`, "is-good");
      onUpdated?.(done.result);
    } catch (err) {
      busy = false;
      await draw(err.message, "is-bad");
    }
  }

  draw();
  return { refresh: () => draw() };
}
