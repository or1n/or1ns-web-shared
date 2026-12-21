# Diagrams and schematics: how we make them

Every schematic in a README or doc is **generated from a small spec and checked by a linter**; nobody hand-draws or hand-edits an SVG. This keeps them readable, consistent and in step with the code.

## The system
| Step | Command | What it does |
|---|---|---|
| Write | `<folder>/docs/diagrams/<name>.diagram.json` | the spec: title, subtitle, columns of boxes (title, up to 3 short lines, role), arrows (from, to, optional label and style), optional notes panel |
| Build | `node scripts/diagram-build.mjs [spec or folder]` | lays out the boxes, routes every arrow through the free lanes between columns and rows (never through a box), writes `<name>.svg`, then lints it |
| Lint | `node scripts/diagram-lint.mjs [svg or folder]` | errors: text wider than its box, line through a box, boxes or labels overlapping, text off the canvas; warnings: line crossings, curves it cannot check, fonts under 11 px |
| Import | `node scripts/diagram-import.mjs <old.svg>` | turns an older SVG into a spec (boxes, arrows, styles, labels); look at the result once |
| Gate | `node scripts/check.mjs diagrams` (part of every full check) | fails on any lint error and on an SVG that is out of date with its spec |
Look at every new or changed diagram in the browser (dark background, full width) before you commit; the linter finds geometry faults, not unclear thinking.

## Rules for a good schematic
1. **One diagram answers one question** (how data gets in, how the layers fit, how a request is checked). The title says which; the subtitle is one sentence. More than about 12 boxes or 6 columns: split it.
2. **Flow reads left to right**: input, checks, logic, storage, output. Name the columns (Inputs, Check, Hub item, Linked data, Readers). Show who writes and who reads each store.
3. **Boxes**: a bold title (what it is) and up to three short lines (how or with what, under 40 characters each). No sentences, no paragraphs.
4. **Colour means a role**, the same in every diagram: component (blue), input or source (pink), code that does the work (purple), stored data (orange), reference data (teal), output or consumer (green), outside system (grey). A legend is always drawn. Colour is never the only signal: dashed = optional or read only, dotted red = never or refused.
5. **Lines**: square corners, only in the gaps between boxes, never through a box, as few crossings as possible, every line ends in an arrow at a box. A label on a line is 2 to 3 words (protocol, route, status), never a sentence.
6. **Type and contrast**: 11 px minimum, light text on the dark card (screenshots are dark too), `<title>` and an `alt` text that says what the diagram shows.
7. **Stack and data diagrams** show: ports and protocols, the trust boundary (where captured data is hostile and gets checked), the single owner of the database, the key that links records (game item id), and the dedup key where two sources meet.
8. **Truth**: the diagram changes in the same commit as the code it describes; a README embeds it as `![what it shows](docs/diagrams/<name>.svg)` next to the text that explains it.
9. **Profile and public READMEs**: the same tool and rules; no personal data, nothing secret, no internal paths beyond what the README already shows.

10. **Rows are searched, not hand-placed**: unless a spec sets `"fixedRows": true`, the builder tries row swaps and permutations inside each column and keeps the layout with the fewest crossings and faults (`layoutCost`). A bidirectional pair between two boxes is one edge with a combined label, not two lines. If a crossing remains, move a box to another row in the spec (for example a source that skips a column), never edit the SVG.
11. **Linter errors beyond geometry**: `label-near-box` (an edge label within 4 px of a box), `label-stacked` (two labels closer than their height) and `arrow-overlap` (two arrowheads within 7 px). The builder places a label on the first spot along its line that keeps 6 px from every box and from other labels. Tests: `scripts/diagram.test.mjs`.

Roles, line styles and layout constants live in `scripts/diagram-build.mjs` (`ROLES`, `STYLES`); a new role or rule is added there and here in the same change.
