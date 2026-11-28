import { closeDb, defaultPath, getDb } from "../lib/server/db";
const path = process.env.COY_DB_PATH || defaultPath;
getDb(path);
closeDb(path);
console.log("Coy demo database ready.");
