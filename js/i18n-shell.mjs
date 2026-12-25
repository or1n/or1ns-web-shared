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
    personal: "Personal", planner: "Planner", resume: "Resume Builder", invoices: "Invoices", splitter: "Expense Splitter", finance: "Finance", bookkeeping: "Bookkeeping", tipBookkeeping: "Bookkeeping: Invoices, purchases and your income tax figures",
    themeTip: "Light or dark, the same in every app", langTip: "Language of the apps: English or Dutch", langNow: "Language: English (click for Dutch)",
    appInventory: "App Inventory", homeInventory: "Home Inventory", monoframe: "Monoframe", shape: "Shape", monoframeApps: "Monoframe apps", moreSettingsLabel: "More settings",
    dotsOnLines: "Dots on graph lines", dotsTip: "Off: graphs are drawn as plain lines (hovering still shows each value)",
    tipPlanner: "Planner: Tasks, lists and calendar", tipResume: "Resume Builder: CV in one or more pages", tipInvoices: "Invoices: Invoices, ready to send",
    tipSplitter: "Expense Splitter: Trip and event costs, split fairly", tipAppInventory: "App Inventory: Installed programs, sizes and updates", tipHomeInventory: "Home Inventory: Where everything is, room by room", tipMonoframe: "Monoframe: Design and photography",
    loading: "Loading…", empty: "Nothing here yet.", error: "Something went wrong. Try again.", retry: "Try again", saved: "Saved", copied: "Copied",
  },
  nl: {
    apps: "Apps", arrange: "Indelen", layout: "Indeling", arrangeBlocks: "Blokken indelen", menuPosition: "Plek van het menu", onTop: "Bovenaan", onLeft: "Links", onRight: "Rechts",
    collapse: "Menu in- of uitklappen", cursorSize: "Grootte van de cursor", cornersSwitch: "Scherpe of ronde hoeken", corners: "Hoeken: scherp of rond",
    layoutTip: "Indeling: waar het menu staat, en blokken indelen", arrangeTip: "Indelen: sleep blokken en maak ze groter of kleiner (de indeling wordt onthouden)",
    pagePosition: "Plek op de pagina", toTop: "Naar boven", top: "↑ Boven", toFooter: "Naar de voettekst (bronnen en links)", footer: "↓ Voettekst",
    toLight: "Naar licht", toDark: "Naar donker", personalApps: "Persoonlijke apps", storage: "Opslag", storageTip: "Waar je gegevens staan",
    moreSettings: "Meer instellingen: thema, automatisch verversen", light: "Licht", dark: "Donker", theme: "Thema", look: "Uiterlijk", sharp: "Scherp", soft: "Rond",
    personal: "Persoonlijk", planner: "Planner", resume: "Cv-bouwer", invoices: "Facturen", splitter: "Kosten delen", finance: "Financiën", bookkeeping: "Boekhouding", tipBookkeeping: "Boekhouding: Facturen, inkopen en je cijfers voor de aangifte",
    themeTip: "Licht of donker, in elke app hetzelfde", langTip: "Taal van de apps: Engels of Nederlands", langNow: "Taal: Nederlands (klik voor Engels)",
    appInventory: "Appoverzicht", homeInventory: "Huisinventaris", monoframe: "Monoframe", shape: "Vorm", monoframeApps: "Monoframe-apps", moreSettingsLabel: "Meer instellingen",
    dotsOnLines: "Stippen op grafieklijnen", dotsTip: "Uit: grafieken zijn gewone lijnen (de waarde verschijnt nog steeds bij aanwijzen)",
    tipPlanner: "Planner: Taken, lijsten en agenda", tipResume: "Cv-bouwer: Cv op een of meer pagina's", tipInvoices: "Facturen: Facturen, klaar om te versturen",
    tipSplitter: "Kosten delen: Reis- en evenementkosten, eerlijk verdeeld", tipAppInventory: "Appoverzicht: Geïnstalleerde programma's, grootte en updates", tipHomeInventory: "Huisinventaris: Waar alles staat, kamer voor kamer", tipMonoframe: "Monoframe: Ontwerp en fotografie",
    loading: "Laden…", empty: "Hier staat nog niets.", error: "Er ging iets mis. Probeer het opnieuw.", retry: "Opnieuw proberen", saved: "Opgeslagen", copied: "Gekopieerd",
  },
};
/** English text -> Dutch text for every shell string (what i18n-dom.mjs swaps in the page). */
/** @returns {[string, string][]} */
export const shellPairs = () => Object.keys(SHELL.en).map((k) => /** @type {[string, string]} */ ([SHELL.en[k], SHELL.nl[k]]));
/** A translator for the shell strings in the given language. */
export const shellT = (lang) => createI18n({ lang, dicts: SHELL }).t;
export const shellGaps = () => diffKeys(SHELL.en, SHELL.nl);
