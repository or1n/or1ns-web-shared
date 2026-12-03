# MSClassic shared UI/UX library

One design system, one shell and one set of helpers used by every web app in this workspace
(Sin Builder, Scroll Lab, Potion Market, NX Portfolio, and later the personal apps).

## What is in here
| Folder | What | Language |
| --- | --- | --- |
| `design/` | Tokens, layout, components, MapleStory theme (light and dark), shell (sidebar, header, footer), Maple UI parts (item icon, stat chips, equip and stat windows), cursors | CSS |
| `js/` | Shell (`shell.mjs`), hub client, source bar, footer, bento helpers (tables, tiles), equip and stat windows, cursor, live reload | JavaScript (ES modules, no build step) |
| `node/` | Small server helpers: static files, security headers, JSON bodies, build token | Node.js |
| `assets/` | App icons (item sprites) | PNG |
| `apps.json` | The list of apps for the sidebar (name, address, icon) | JSON |
| `UI-DATABASE.md` | Rule: every UI part comes from here, with options | Markdown |

## How apps use it
Each app serves this folder at `/shared/` and links `design/*.css` and `js/shell.mjs`. Theme, menu position, collapsed menu and cursor size are universal: stored in the local hub (`/api/prefs`) and in the browser, read by every app.

## History
The commit list is the build-up of the system: tokens first, then layout and components, theme, shell, helpers, windows, and the sidebar. Private data never lives here (see `.gitignore`).
