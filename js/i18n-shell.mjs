// The shell's own words (menu, buttons, tooltips, the language / theme / storage controls) in English and Dutch, keyed by id.
// shell.mjs, suite-bar.mjs and i18n-dom.mjs read them from here; an app keeps its page words in its own dictionary file.
// i18n-shell.test.mjs: every key in both languages, no unused keys.
import { createI18n, diffKeys } from "./i18n.mjs";
export const SHELL = {
  en: {
    apps: "Apps", arrange: "Arrange", layout: "Layout", arrangeBlocks: "Arrange blocks", menuPosition: "Menu position", onTop: "On top", onLeft: "On the left", onRight: "On the right",
    collapse: "Collapse or expand the menu", cursorSize: "Cursor size", cornersSwitch: "Switch between sharp and round corners", corners: "Corners: sharp or round",
    layoutTip: "Layout: where the menu sits, and arranging the blocks", arrangeTip: "Arrange: drag and resize the blocks of this page (the layout is remembered)",
    pagePosition: "Page position", toTop: "Go to the top of the page", top: "↑ Top", toFooter: "Go to the footer (sources and links)", footer: "↓ Footer",
    toLight: "Switch to light mode", toDark: "Switch to dark mode", personalApps: "Personal apps", storage: "Storage", storageTip: "Where your data is saved",
    moreSettings: "More settings: theme, auto refresh", light: "Light", dark: "Dark", theme: "Theme", look: "Look", sharp: "Sharp", soft: "Soft",
    personal: "Personal", planner: "Planner", resume: "Resume Builder", invoices: "Invoices", splitter: "Expense Splitter", finance: "Finance", bookkeeping: "Year overview", books: "Bookkeeping", workFloor: "Work floor", tipWorkFloor: "Work floor: Your sessions and agents at a glance", monoEquipment: "Equipment", tipMonoEquipment: "Equipment: Cameras, lenses and computers", monoLicences: "Licences", tipMonoLicences: "Licences: Licences and subscriptions", monoProfile: "Studio profile", tipMonoProfile: "Studio profile: One page to send with a quote", monoHub: "Overview", tipMonoHub: "Overview: The business at a glance", documents: "Documents", tipDocuments: "Documents: Your private archive with search and cases", tipFinance: "Finance: Your bank export: income, spending and fixed costs", tipBookkeeping: "Year overview: Your income tax for one year", tipBooks: "Bookkeeping: Invoices, purchases, profit and KOR",
    themeTip: "Light or dark, the same in every app", langTip: "Language of the apps: English or Dutch", langNow: "Language: English (click for Dutch)",
    appInventory: "App Inventory", homeInventory: "Home Inventory", workshop: "Workshop", health: "Health", tipHealth: "Health: Medicines, order dates and your other apps", monoframe: "Monoframe", shape: "Shape", monoframeApps: "Monoframe apps", moreSettingsLabel: "More settings",
    dotsOnLines: "Dots on graph lines", dotsTip: "Off: graphs are drawn as plain lines (hovering still shows each value)",
    tipPlanner: "Planner: Tasks, lists and calendar", tipResume: "Resume Builder: CV in one or more pages", tipInvoices: "Invoices: Invoices, ready to send",
    tipSplitter: "Expense Splitter: Trip and event costs, split fairly", tipAppInventory: "App Inventory: Installed programs, sizes and updates", tipHomeInventory: "Home Inventory: Where everything is, room by room", tipWorkshop: "Workshop: Constructions and 3D print designs", tipMonoframe: "Monoframe: Design and photography",
    loading: "Loading…", empty: "Nothing here yet.", error: "Something went wrong. Try again.", retry: "Try again", saved: "Saved", copied: "Copied",
  },
  nl: {
    apps: "Apps", arrange: "Indelen", layout: "Indeling", arrangeBlocks: "Blokken indelen", menuPosition: "Plek van het menu", onTop: "Bovenaan", onLeft: "Links", onRight: "Rechts",
    collapse: "Menu in- of uitklappen", cursorSize: "Grootte van de cursor", cornersSwitch: "Scherpe of ronde hoeken", corners: "Hoeken: scherp of rond",
    layoutTip: "Indeling: waar het menu staat, en blokken indelen", arrangeTip: "Indelen: sleep blokken en maak ze groter of kleiner (de indeling wordt onthouden)",
    pagePosition: "Plek op de pagina", toTop: "Naar boven", top: "↑ Boven", toFooter: "Naar de voettekst (bronnen en links)", footer: "↓ Voettekst",
    toLight: "Naar licht", toDark: "Naar donker", personalApps: "Persoonlijke apps", storage: "Opslag", storageTip: "Waar je gegevens staan",
    moreSettings: "Meer instellingen: thema, automatisch verversen", light: "Licht", dark: "Donker", theme: "Thema", look: "Uiterlijk", sharp: "Scherp", soft: "Rond",
    personal: "Persoonlijk", planner: "Planner", resume: "Cv-bouwer", invoices: "Facturen", splitter: "Kosten delen", finance: "Financiën", bookkeeping: "Jaaroverzicht", books: "Boekhouding", workFloor: "Werkvloer", tipWorkFloor: "Werkvloer: Je sessies en agents in één oogopslag", monoEquipment: "Apparatuur", tipMonoEquipment: "Apparatuur: Camera's, lenzen en computers", monoLicences: "Licenties", tipMonoLicences: "Licenties: Licenties en abonnementen", monoProfile: "Studioprofiel", tipMonoProfile: "Studioprofiel: Eén pagina om bij een offerte te sturen", monoHub: "Overzicht", tipMonoHub: "Overzicht: De onderneming in één oogopslag", documents: "Documenten", tipDocuments: "Documenten: Je eigen archief met zoeken en dossiers", tipFinance: "Financiën: Je bankexport: inkomsten, uitgaven en vaste lasten", tipBookkeeping: "Jaaroverzicht: Je inkomstenbelasting over een jaar", tipBooks: "Boekhouding: Facturen, inkopen, winst en KOR",
    themeTip: "Licht of donker, in elke app hetzelfde", langTip: "Taal van de apps: Engels of Nederlands", langNow: "Taal: Nederlands (klik voor Engels)",
    appInventory: "Appoverzicht", homeInventory: "Huisinventaris", workshop: "Werkplaats", health: "Gezondheid", tipHealth: "Gezondheid: Medicijnen, besteldata en je andere apps", monoframe: "Monoframe", shape: "Vorm", monoframeApps: "Monoframe-apps", moreSettingsLabel: "Meer instellingen",
    dotsOnLines: "Stippen op grafieklijnen", dotsTip: "Uit: grafieken zijn gewone lijnen (de waarde verschijnt nog steeds bij aanwijzen)",
    tipPlanner: "Planner: Taken, lijsten en agenda", tipResume: "Cv-bouwer: Cv op een of meer pagina's", tipInvoices: "Facturen: Facturen, klaar om te versturen",
    tipSplitter: "Kosten delen: Reis- en evenementkosten, eerlijk verdeeld", tipAppInventory: "Appoverzicht: Geïnstalleerde programma's, grootte en updates", tipHomeInventory: "Huisinventaris: Waar alles staat, kamer voor kamer", tipWorkshop: "Werkplaats: Constructies en 3D-printontwerpen", tipMonoframe: "Monoframe: Ontwerp en fotografie",
    loading: "Laden…", empty: "Hier staat nog niets.", error: "Er ging iets mis. Probeer het opnieuw.", retry: "Opnieuw proberen", saved: "Opgeslagen", copied: "Gekopieerd",
  },
};
/** An app of /shared/apps.json in the given language: { name, tagline }. Apps without words here keep their own. */
export function appWords(app, lang) {
  const words = SHELL[lang === "nl" ? "nl" : "en"];
  const key = String(app.words ?? app.id).replace(/-(\w)/g, (_, c) => c.toUpperCase());
  const name = words[key], tip = words["tip" + key.charAt(0).toUpperCase() + key.slice(1)];
  return { name: name || app.name, tagline: name && tip ? tip.slice(tip.indexOf(": ") + 2) : app.tagline };
}
/** English text -> Dutch text for every shell string (what i18n-dom.mjs swaps in the page). */
/** @returns {[string, string][]} */
export const shellPairs = () => Object.keys(SHELL.en).flatMap((k) => {
  const en = SHELL.en[k], nl = SHELL.nl[k], pairs = /** @type {[string, string][]} */ ([[en, nl]]);
  // an app's tooltip is also shown without the app's name in front of it
  if (/^tip[A-Z]/.test(k) && en.includes(": ")) pairs.push([en.slice(en.indexOf(": ") + 2), nl.slice(nl.indexOf(": ") + 2)]);
  return pairs;
});
/** A translator for the shell strings in the given language. */
export const shellT = (lang) => createI18n({ lang, dicts: SHELL }).t;
export const shellGaps = () => diffKeys(SHELL.en, SHELL.nl);
