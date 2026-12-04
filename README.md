# Shared UI and UX

> One design system, one shell and one set of helpers used by every web app: tokens, components, forms, tables, loading screen, shell, game formulas.

Part of [or1n's web hub](https://github.com/or1n/or1ns-web-hub) · repo `or1ns-web-hub-shared` · library

## What it does

- `design/` tokens, layout, components, forms (styled inputs, steppers, sliders, dropdowns), decision-tree and loading styles, the MapleStory theme, cursors.
- `js/` the shell (`shell.mjs`: sidebar, header, footer, loading screen), the controls layer (`inputs.mjs`: steppers, sliders, wheel support), `pickers.mjs` (styled dropdowns), tables and tiles (`bento.mjs`), piece picker, decision tree, hub client.
- `js/game-formulas.mjs` and `js/game-tables.mjs`: MapleStory Classic combat, EXP, growth, citizenship, spawn and pet maths, with tests in `node/`.
- `apps.json` the list of apps shown in every header (Sin Builder, Scroll Lab, Potion Market, NX Portfolio, Wiki).

## Built with

HTML, CSS and JavaScript (ES modules, no build step); Node.js for the tests.

## Related repos

| Repo | Relation |
| --- | --- |
| [or1ns-web-hub](https://github.com/or1n/or1ns-web-hub) | umbrella: links every repo as a submodule |
| [or1ns-web-hub-msclassic-hub](https://github.com/or1n/or1ns-web-hub-msclassic-hub) | uses this repo |
| [or1ns-web-hub-msclassic-sin-builder](https://github.com/or1n/or1ns-web-hub-msclassic-sin-builder) | uses this repo |
| [or1ns-web-hub-msclassic-scroll-lab](https://github.com/or1n/or1ns-web-hub-msclassic-scroll-lab) | uses this repo |
| [or1ns-web-hub-msclassic-nx-portfolio](https://github.com/or1n/or1ns-web-hub-msclassic-nx-portfolio) | uses this repo |
| [or1ns-web-hub-msclassic-potions](https://github.com/or1n/or1ns-web-hub-msclassic-potions) | uses this repo |

## Data and privacy

This repo holds methods (code, algorithms, parsers, tests) and game data. Personal data (saved profiles, holdings, databases, raw captures of other sites) stays on the PC and is never committed.

## Saving changes

From the umbrella repo: `node scripts/sync.mjs "what changed"` checks only the changed files, runs the tests (`node node/game-formulas.test.mjs && node node/game-tables.test.mjs`), refuses private-looking files, commits and pushes.
