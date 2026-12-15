// Node 26 exports `Database` from node:sqlite; the installed @types/node only knows DatabaseSync. Remove when @types/node catches up.
import { DatabaseSync } from "node:sqlite";
declare module "node:sqlite" {
  export class Database extends DatabaseSync {}
}
