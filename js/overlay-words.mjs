// The words the overlay UI and code use for its things (docs/overlay-ux-msclassic-maple-watch.md section 0). ONE place: change NOUN to rename them everywhere.
// The same words as JSON for C# (msclassic/apps/hub/formulas/overlay-words.json; a test keeps the two equal). "aura" lives only in migration code.
export const NOUN = Object.freeze({
  alert: "Alert", alerts: "Alerts", panel: "Panel", panels: "Panels", element: "element", elements: "elements", group: "Group", groups: "Groups",
  watchArea: "watch area", buffArea: "Buff watch area", vitalsArea: "Vitals watch area", hpArea: "HP watch area", mpArea: "MP watch area", expArea: "EXP watch area", mapArea: "Map watch area",
});
export const AREA_LABEL = Object.freeze({ buff: NOUN.buffArea, vitals: NOUN.vitalsArea, hp: NOUN.hpArea, mp: NOUN.mpArea, exp: NOUN.expArea, map: NOUN.mapArea });
