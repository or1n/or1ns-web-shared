// Page parts that a view moves into itself: the next view takes them out of the document again. A part left outside is not found by
// getElementById, so code that still reads or writes it breaks. The keeper remembers each part and parks the ones no view shows in a
// hidden box, so every part is always in the document. Call node(id) inside the view, park() after each render.
export function createKeeper(doc = document) {
  const held = new Map(); let box = null;
  return {
    /** The part with this id, shown (the view decides where it goes). null when the page has no such part. */
    node(id) { let n = held.get(id); if (!n) { n = doc.getElementById(id); if (n) held.set(id, n); } if (n) n.hidden = false; return n || null; },
    /** Puts every part the last render left outside the document into the hidden box. */
    park() {
      for (const n of held.values()) {
        if (n.isConnected) continue;
        if (!box) { box = doc.createElement("div"); box.hidden = true; doc.body.append(box); }
        box.append(n);
      }
    },
  };
}
