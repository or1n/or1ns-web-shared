// The name to show for something the user named (a room, a piece of furniture, a place) in English or Dutch. Pure: no DOM.
// Order: the name given for that language (nameEn / nameNl), else a common room name from the glossary, else the name itself.
//   displayName({ name: "Attic" }, "nl")  // "Zolder"

/** Common room names, [English, Dutch]. Only a whole name matches (a number behind it is kept). */
export const GENERIC = [
  ["Storage", "Berging"], ["Storage room", "Berging"], ["Attic", "Zolder"], ["Walk-in closet", "Inloopkast"], ["Hall", "Hal"], ["Hallway", "Gang"],
  ["Kitchen", "Keuken"], ["Bathroom", "Badkamer"], ["Living room", "Woonkamer"], ["Bedroom", "Slaapkamer"], ["Balcony", "Balkon"],
  ["Toilet", "Toilet"], ["Utility room", "Wasruimte"], ["Laundry room", "Washok"], ["Study", "Studeerkamer"], ["Office", "Werkkamer"],
  ["Dining room", "Eetkamer"], ["Garage", "Garage"], ["Shed", "Schuur"], ["Cellar", "Kelder"], ["Garden", "Tuin"], ["Guest room", "Logeerkamer"],
  ["Children's room", "Kinderkamer"], ["Entrance", "Entree"], ["Meter cupboard", "Meterkast"], ["Stairs", "Trap"],
];
// The first pair of a word wins, so "Berging" reads "Storage".
const table = (from, to) => GENERIC.reduce((m, pair) => (m.has(pair[from].toLowerCase()) ? m : m.set(pair[from].toLowerCase(), pair[to])), new Map());
const TO = { nl: table(0, 1), en: table(1, 0) };

/** The property that holds the name in this language. @param {string} lang */
export const nameKey = (lang) => (String(lang).startsWith("nl") ? "nameNl" : "nameEn");

/** @param {{ name?: string, nameEn?: string, nameNl?: string } | null | undefined} thing @param {string} lang "nl" or "en" (a locale works too) */
export function displayName(thing, lang) {
  const own = thing?.[nameKey(lang)];
  if (own) return own;
  const name = String(thing?.name ?? "");
  const [, base = name, number = ""] = /^(.*?)( \d+)?$/.exec(name) ?? [];
  const known = TO[String(lang).startsWith("nl") ? "nl" : "en"].get(base.trim().toLowerCase());
  return known ? known + number : name;
}
