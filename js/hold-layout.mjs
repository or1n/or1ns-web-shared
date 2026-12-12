// Keeps a view the same size while it is redrawn, so columns never shrink and jump back while their content loads.
// Call before replacing the HTML; it returns apply() to call right after, which pins the new grids to the old sizes
// until the content has settled (no size change for `quiet` ms, or `max` ms at most).
export function holdLayout(host, { grids = "[data-hold], .build-top__grid", quiet = 250, max = 3000 } = {}) {
  if (!host || !host.offsetHeight) return () => {};
  const h = host.offsetHeight;
  const cols = [...host.querySelectorAll(grids)].map((g) => getComputedStyle(g).gridTemplateColumns);
  return function apply() {
    host.style.minHeight = h + "px";
    const pinned = [...host.querySelectorAll(grids)];
    pinned.forEach((g, i) => { if (cols[i] && cols[i] !== "none") g.style.gridTemplateColumns = cols[i]; });
    /** @type {ReturnType<typeof setTimeout> | 0} */ let timer = 0;
    const release = () => { ro.disconnect(); clearTimeout(timer); clearTimeout(hard); host.style.minHeight = ""; pinned.forEach((g) => { g.style.gridTemplateColumns = ""; }); };
    const ro = new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(release, quiet); });
    pinned.forEach((g) => ro.observe(g)); ro.observe(host);
    const hard = setTimeout(release, max);
  };
}
