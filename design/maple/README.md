# MapleStory UI parts (MSClassic suite only)

Pixel style belongs to the MSClassic web apps, MWatch (and its overlays) and the Chrome extension. Personal and Monoframe apps use their own flat, non-pixel theme and their own loading screen.

The shared library has a style switch on `<html>`: `data-ui-style="maple-pixel"` (set by `js/early-ui.js` for pages that load `themes/maplestory.css`) or unset = standard flat styling. Components (`.ms-btn`, `.ms-tab`, `.ms-window`, `.ms-gauge`, `.ms-check`, `.ms-select`, `.ms-tip`, scrollbars in `maple-ui.css`) work in both; sprites only appear in maple-pixel mode.

Flow: `shared/design/tokens/maple.tokens.json` -> `node scripts/build-tokens.mjs` -> web CSS, extension `ui.generated.js`, MWatch `Theme/MapleTokens.xaml` and `.cs` and `maple.tokens.json`. `scripts/check.mjs` fails when an output is stale and ratchets raw hex colours in the MSClassic app CSS (`rawColors`).

Sprites: `hub/tools/build-ui-atlas.mjs` reads the hub's own extract and writes `atlas.png`, `atlas.json`, `parts/` and `atlas.css` to the private, git-ignored `hub/data/sprites/ui-atlas/`. Sizes are game pixels times `--ms-scale` (any factor, `image-rendering: pixelated`).

Commit policy: no Nexon art in a public repo. `demo/` (`node tools/build-ui-atlas.mjs --demo`) holds flat stand-ins with the same layout, so a clone renders. The extension's `ui.sprites.generated.js` is the demo version; `node scripts/build-tokens.mjs --private` embeds real sprites locally and that file must not be committed.
