// Lets node:test import screen modules: lit-html reads `document` when it loads. In a browser this does nothing.
// Only what lit-html touches at load time is stubbed; drawing still needs a real page.
if (typeof globalThis.document === "undefined") {
  /** @type {any} */ (globalThis).document = {
    createTreeWalker: () => ({ currentNode: null, nextNode: () => null }),
    createComment: () => ({}),
    createElement: () => ({ content: {} }),
    importNode: (n) => n,
    // modules that set page-wide listeners when they load (bento's table sorting) get a no-op here
    addEventListener: () => {},
    removeEventListener: () => {},
    querySelector: () => null,
    querySelectorAll: () => [],
  };
}
