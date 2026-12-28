// Existing PDFs in the page: pick one, read it, print it or download it. The file is shown as it is (the browser's own viewer),
// never remade. Only same-origin addresses are accepted. CSS: .ui-pdf in design/components-media.css.
//   draw(pdfView({ files: [{ name, url, download }], current, onPick, labels }), host)
import { html, nothing, ref, createRef } from "./view.mjs";

export const PDF_LABELS = { pick: "Documents", print: "Print", download: "Download", open: "Open in a new tab", hint: "" };

/** A relative address on this site, or "" for anything with a scheme or another host. */
export const localUrl = (url) => (/^(?!\/\/)(?![a-z][a-z0-9+.-]*:)/i.test(String(url)) ? String(url) : "");

/** @param {{ files: { name: string, url: string, download: string }[], current: number, onPick: (i: number) => void, labels?: Partial<typeof PDF_LABELS> }} o */
export function pdfView({ files, current, onPick, labels = {} }) {
  const t = { ...PDF_LABELS, ...labels }, file = files[current] ?? files[0];
  if (!file) return nothing;
  const frame = createRef();
  const print = () => {
    const el = /** @type {HTMLIFrameElement | undefined} */ (frame.value);
    try { el?.contentWindow?.focus(); el?.contentWindow?.print(); } catch { window.open(localUrl(file.url), "_blank", "noopener"); }
  };
  return html`<div class="ui-pdf">
    <div class="cluster" role="group" aria-label=${t.pick}>
      ${files.map((f, i) => html`<button type="button" class="btn btn--sm" aria-pressed=${String(f === file)} @click=${() => onPick(i)}>${f.name}</button>`)}
      <span class="cluster--push"></span>
      <button type="button" class="btn btn--sm btn--primary" @click=${print}>${t.print}</button>
      <a class="btn btn--sm" href=${localUrl(file.download)} download>${t.download}</a>
      <a class="btn btn--sm btn--ghost" href=${localUrl(file.url)} target="_blank" rel="noopener">${t.open}</a>
    </div>
    ${t.hint ? html`<p class="small muted">${t.hint}</p>` : nothing}
    <iframe ${ref(frame)} src=${localUrl(file.url)} title=${file.name}></iframe>
  </div>`;
}
