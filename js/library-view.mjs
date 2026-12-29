// One record of the 3D library (made in Blender, shared/blender/): its renders, where its size comes from, and on request the light model in
// model-viewer. The element is its own, so the page may redraw around it without resetting the view. CSS: design/components-model3d.css.
//   const lib = libraryView({ labels, lang });  lib.show(entry, { pictureUrl, loadModel });  lib.el;  lib.destroy();
import { html, draw, nothing, ref } from "./view.mjs";
import { modelViewer } from "./model-viewer.mjs";

export const LIBRARY_LABELS = {
  turn: "Turn it in 3D", loading: "Loading the model", failed: "The model could not be loaded", views: "Views", picture: "Render of {name}",
  measured: "Sizes: measured", maker: "Sizes: from the maker", estimated: "Sizes: estimated",
};

// The viewer's own texts in Dutch (its English ones are its defaults).
const VIEWER_NL = {
  view: "3D-weergave. Sleep of gebruik de pijltjes om te draaien, plus en min om te zoomen, Shift en slepen om te verschuiven.", model: "Model", explode: "Uit elkaar",
  zoomIn: "Inzoomen", zoomOut: "Uitzoomen", reset: "Beginbeeld", parts: "Onderdelen", all: "Alles", none: "Niets", cube: "Kijkrichting", cubeTop: "Boven", cubeFront: "Voor", cubeBack: "Achter", cubeLeft: "Links", cubeRight: "Rechts",
};

/** @param {{ labels?: Partial<typeof LIBRARY_LABELS>, lang?: string, viewerLabels?: Record<string, string> }} [options] */
export function libraryView({ labels = {}, lang = "en", viewerLabels = {} } = {}) {
  const t = { ...LIBRARY_LABELS, ...labels };
  const el = document.createElement("div");
  el.className = "ui-library";
  const S = { entry: null, from: null, picture: null, state: "", stage: null, viewer: null };
  const drop = () => { S.viewer?.destroy(); S.viewer = null; S.stage = null; S.state = ""; };

  async function turn() {
    const entry = S.entry;
    S.state = "loading"; render();
    try {
      const model = await S.from.loadModel(entry.model);
      if (S.entry !== entry) return;
      S.stage = document.createElement("div");
      S.viewer = modelViewer(S.stage, model, { labels: { ...(lang === "nl" ? VIEWER_NL : {}), ...viewerLabels }, lang });
      S.state = "";
    } catch { if (S.entry === entry) S.state = "failed"; }
    render();
  }

  function render() {
    const e = S.entry;
    if (!e) return draw(html`${nothing}`, el);
    const pictures = [e.render, ...e.views.filter((v) => v !== e.render)].filter(Boolean);
    const shown = pictures.includes(S.picture) ? S.picture : pictures[0];
    draw(html`${shown ? html`<img class="ui-library__picture" loading="lazy" decoding="async" src=${S.from.pictureUrl(shown)} alt=${t.picture.replace("{name}", e.name)}>` : nothing}
      ${pictures.length > 1 ? html`<div class="ui-library__views" role="group" aria-label=${t.views}>${pictures.map((v, i) => html`<button type="button" class="ui-library__view" aria-pressed=${v === shown ? "true" : "false"} aria-label="${t.views} ${i + 1}" @click=${() => { S.picture = v; render(); }}><img loading="lazy" decoding="async" src=${S.from.pictureUrl(v)} alt=""></button>`)}</div>` : nothing}
      <p class="small muted" title=${e.sizeNote}>${t[e.sizeSource]}</p>
      ${e.model && !S.viewer ? html`<div class="cluster"><button type="button" class="btn btn--sm" ?disabled=${S.state === "loading"} @click=${turn}>${S.state === "loading" ? t.loading : t.turn}</button></div>` : nothing}
      ${S.state === "failed" ? html`<p class="small muted" role="alert">${t.failed}</p>` : nothing}
      <div ${ref((slot) => { if (slot && S.stage && slot.firstElementChild !== S.stage) slot.replaceChildren(S.stage); else if (slot && !S.stage) slot.replaceChildren(); })}></div>`, el);
  }

  return {
    el,
    /** @param {any} entry one card of the library, or null  @param {{ pictureUrl: (name: string) => string, loadModel: (name: string) => Promise<any> }} [from] */
    show(entry, from) {
      if ((entry?.id ?? null) === (S.entry?.id ?? null)) return;
      drop();
      S.entry = entry ?? null; S.from = from ?? null; S.picture = null;
      render();
    },
    destroy() { drop(); S.entry = null; render(); },
  };
}
