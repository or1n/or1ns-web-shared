// Copy / paste style: pick the keys of one style object to copy (by group name), paste them onto another without touching other keys. Pure.
// `groups` maps a group name to its keys, e.g. { text: ["font","size","color"], effects: ["glow","anim"] }.
/** The copied style: only the keys of the chosen groups that exist on `src` (deep-cloned, so later edits of src do not change the clipboard). */
export function copyStyle(src, groups, names) {
  const out = {};
  for (const n of names) for (const k of groups[n] || []) if (src && k in src) out[k] = structuredClone(src[k]);
  return out;
}
/** A new object: target with the clipboard keys applied (the target is not mutated). */
export const pasteStyle = (target, clip) => ({ ...target, ...structuredClone(clip) });
