// First-paint cache of the user's layout choices. Load it as a plain script in <head> BEFORE the css/modules (no inline script: CSP):
//   <script src="/shared/js/early-ui.js"></script>
// It reads the cache the shell keeps (localStorage "msc.ui.v1": { v:1, nav, shape, collapsed }) plus the theme cookie, and sets
// html[data-theme], html[data-shape] at once and .frame[data-nav|data-collapsed] the moment that element is parsed, so the page
// opens already in the user's layout with no flash. The hub prefs (/api/prefs) stay the truth: the shell refreshes this cache after load.
// Anything missing, broken or of another version is ignored (the page then paints with its defaults, as before).
(function () {
  var root = document.documentElement, ui = {};
  try { var raw = JSON.parse(localStorage.getItem("msc.ui.v1") || "null"); if (raw && raw.v === 1) ui = raw; } catch { /* blocked or broken */ }
  // the shared cookie suite_ui (ui-cookie.mjs) follows the visitor across ports; it fills what this port's cache lacks
  try {
    var cm = document.cookie.match(/(?:^|; )suite_ui=([^;]*)/);
    if (cm) { var q = new URLSearchParams(decodeURIComponent(cm[1])); if (q.get("v") === "1") {
      ["nav", "shape", "collapsed"].forEach(function (k) { if (!ui[k] && q.get(k)) ui[k] = q.get(k); });
      var dn = q.get("density"), mo2 = q.get("motion"), fs2 = Number(q.get("font")), cs = Number(q.get("cursor"));
      if (dn === "compact" || dn === "comfortable") root.dataset.density = dn;
      if (mo2 === "on" || mo2 === "off") root.dataset.motion = mo2;
      if (fs2 >= 10 && fs2 <= 32) root.style.setProperty("--font-base", fs2 + "px");
      if (cs >= 0.5 && cs <= 8) root.style.setProperty("--cursor-scale", String(cs));
    } }
  } catch { /* blocked */ }
  var theme = null;
  try { var m = document.cookie.match(/(?:^|; )suite_theme=([^;]*)/); theme = m ? decodeURIComponent(m[1]) : localStorage.getItem("suite_theme"); } catch { /* blocked */ }
  root.dataset.theme = theme === "light" ? "light" : "dark";   // default: dark; a stored choice wins
  if (ui.shape === "soft" || ui.shape === "sharp") root.dataset.shape = ui.shape;
  // UI style switch: pages that load the MapleStory theme get the pixel look (data-ui-style="maple-pixel"); everything else stays "standard".
  function uiStyle() { if (document.querySelector('link[href*="themes/maplestory.css"], link[href*="design/ui.css"]')) root.dataset.uiStyle = "maple-pixel"; }
  uiStyle(); document.addEventListener("DOMContentLoaded", uiStyle);
  var nav = ui.nav === "left" || ui.nav === "right" || ui.nav === "top" ? ui.nav : "left";   // default: menu on the left; a stored choice wins
  var collapsed = ui.collapsed === "1" ? "1" : ui.collapsed === "0" ? "0" : null;
  if (!nav && !collapsed) return;
  function apply() {
    var f = document.querySelector(".frame");
    if (!f) return false;
    if (nav) f.dataset.nav = nav;
    if (collapsed) f.dataset.collapsed = collapsed;
    return true;
  }
  if (apply()) return;
  var mo = new MutationObserver(function () { if (apply()) mo.disconnect(); });
  mo.observe(root, { childList: true, subtree: true });
  document.addEventListener("DOMContentLoaded", function () { mo.disconnect(); apply(); });
})();
