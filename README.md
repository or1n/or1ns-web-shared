# Shared UI and UX (web-hub-shared)

<!-- shared:begin -->
> **How this is made.** I'm a software developer (or1n). I build and learn in the open and use AI coding assistants, mainly Claude (Anthropic), to draft, review and explain code. I design, test and decide every change myself. This is stated openly.
<!-- shared:end -->

<!-- credits:begin -->
## Thanks and credits

Open source, and no credit is taken for any dataset. The apps only gather what players can already see, to help players and to learn. Data and art belong to their makers: [cozy.markets](https://cozy.markets/), meso.watch, [meowdb](https://meowdb.com/msclassic), msclassicfashion.com, [maplestory.io](https://maplestory.io/), kerning.gg, henesys.gg, [OSMLib](https://osmlib.com/), and MapleStory by Nexon. Thank you.
<!-- credits:end -->

The styling, layout and shared behaviour that every web app in this workspace uses: header, side and top layouts, cursors, tables, inputs, feedback, themes and charts.

## Quick start
1. Link the design CSS and the shell script from your app's page.
2. Call `initShell({ appId: "your-app" })`.
3. Use the shared parts (tables, inputs, dialogs) instead of writing your own.

## Parts
- **Design:** `design/*.css` (tokens, layout, components, forms, themes)
- **Behaviour:** `js/*.mjs` (shell, tables, inputs, dialogs, undo, drag, charts)

## More
Full guide (folder map, options, rules for contributing, changes): [docs/GUIDE.md](docs/GUIDE.md)
