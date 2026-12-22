/* Sets <html lang> and data-theme from the suite cookies before first paint. Head of every page, before the stylesheets:
   <script src="/shared/js/boot-prefs.js" data-lang="en|system" data-langs="en,nl" data-theme="system|dark|light"></script> */
(function () {
  var d = document, r = d.documentElement, s = (d.currentScript && d.currentScript.dataset) || {};
  function get(n) { var m = d.cookie.match("(?:^|; )" + n + "=([^;]*)"); return m ? decodeURIComponent(m[1]) : null; }
  var l = get("suite_lang"), t = get("suite_theme");
  var o = "," + (s.langs || "en,nl") + ",";
  if (o.indexOf("," + l + ",") < 0) l = s.lang === "system" && /^nl/i.test(navigator.language) && o.indexOf(",nl,") >= 0 ? "nl" : "en";
  if (t !== "dark" && t !== "light") t = s.theme === "light" ? "light" : s.theme === "dark" ? "dark" : matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  r.lang = l; r.setAttribute("data-theme", t);
})();
