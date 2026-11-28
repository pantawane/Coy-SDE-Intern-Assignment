import { lstatSync, realpathSync, rmSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { defaultPath, getDb, closeDb } from "../lib/server/db";
const path = resolve(process.env.COY_DB_PATH || defaultPath);
if (path !== defaultPath) throw new Error("Reset is limited to data/demo.db");
const dir = dirname(path);
if (existsSync(dir) && realpathSync(dir) !== dir)
  throw new Error("Unexpected data directory");
const files = [path, path + "-wal", path + "-shm"];
for (const file of files) {
  if (existsSync(file) && !lstatSync(file).isFile())
    throw new Error("Unexpected database file");
}
for (const file of files) rmSync(file, { force: true });
getDb(path);
closeDb(path);
console.log("Fresh demo database ready.");
