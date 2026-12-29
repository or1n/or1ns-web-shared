// Writes ../index.json (what the apps read) and ../TABLE.md (the owner's overview) from status/, sizes/ and items/.
// Run: node index.mjs
import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { ownProfile } from "../node/active-profile.mjs";

const LIB = process.env.LIBRARY_3D;
if (!LIB) throw new Error("Set LIBRARY_3D to the 3d-library folder in your user data");
const json = (path) => JSON.parse(readFileSync(path, "utf8"));
const jsonFiles = (dir) => (existsSync(join(LIB, dir)) ? readdirSync(join(LIB, dir)).filter((n) => n.endsWith(".json")).sort() : []);

const sizes = {};
for (const name of jsonFiles("sizes")) Object.assign(sizes, json(join(LIB, "sizes", name)));

const pictures = existsSync(join(LIB, "items")) ? readdirSync(join(LIB, "items")).filter((n) => n.endsWith(".png")).sort() : [];
const items = jsonFiles("status").map((name) => {
  const s = json(join(LIB, "status", name));
  const model = `items/${s.id}.model.json`;
  const main = `${s.id}.png`;
  const views = pictures.filter((n) => n.startsWith(`${s.id}-`)).map((n) => `items/${n}`);
  const size = sizes[s.id] ?? {};
  return {
    id: s.id, app: s.app, profile: (s.profile && s.profile !== "main" ? s.profile : process.env.LIBRARY_PROFILE ?? ownProfile(dirname(LIB)) ?? "main"), ref: s.ref, name: s.name, kind: s.kind ?? null,
    model: s.model !== false && existsSync(join(LIB, model)) ? model : null,
    render: pictures.includes(main) ? `items/${main}` : (views[0] ?? null),
    views,
    sizeSource: ["measured", "maker", "estimated"].includes(size.source) ? size.source : "estimated",
    sizeNote: String(size.note ?? "").slice(0, 300),
    triangles: s.triangles ?? null,
    bytes: existsSync(join(LIB, model)) ? statSync(join(LIB, model)).size : 0,
  };
}).sort((a, b) => a.app.localeCompare(b.app) || a.id.localeCompare(b.id));

writeFileSync(join(LIB, "index.json"), `${JSON.stringify({ version: 1, updatedAt: new Date().toISOString(), items }, null, 1)}\n`);
const yes = (v) => (v ? "yes" : "no");
const rows = items.map((i) => `| ${i.app} | ${i.name} | ${i.kind ?? ""} | ${yes(i.model)} | ${yes(i.render)} | ${i.sizeSource} | ${i.sizeNote.replaceAll("|", "/")} |`);
writeFileSync(join(LIB, "TABLE.md"), ["# 3D library: every item (private)", "", "| app | item | kind | model | render | size source | note |", "|---|---|---|---|---|---|---|", ...rows, ""].join("\n"));
const count = (f) => items.filter(f).length;
console.log(`items ${items.length}, models ${count((i) => i.model)}, renders ${count((i) => i.render)}, measured ${count((i) => i.sizeSource === "measured")}, maker ${count((i) => i.sizeSource === "maker")}, estimated ${count((i) => i.sizeSource === "estimated")}`);
