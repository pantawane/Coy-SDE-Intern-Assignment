import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { seedDemo } from "../../scripts/seed-data";
export const viewer = "viewer";
export const defaultPath = resolve("data", "demo.db");
const state = globalThis as typeof globalThis & {
  coyConnections?: Map<string, Database.Database>;
};
const handles = (state.coyConnections ??= new Map());
export function getDb(path = process.env.COY_DB_PATH || defaultPath) {
  const file = resolve(path);
  const existing = handles.get(file);
  if (existing) return existing;
  mkdirSync(dirname(file), { recursive: true });
  const db = new Database(file);
  try {
    db.pragma("foreign_keys = ON");
    if (db.pragma("journal_mode = WAL", { simple: true }) !== "wal")
      throw new Error("WAL unavailable");
    db.pragma("synchronous = NORMAL");
    db.pragma("busy_timeout = 5000");
    db.transaction(() => {
      const version = db.pragma("user_version", { simple: true });
      if (version === 1) return;
      if (version !== 0) throw new Error("Unsupported database schema");
      db.exec(`
        CREATE TABLE profiles (id TEXT PRIMARY KEY, name TEXT NOT NULL, age INTEGER NOT NULL CHECK(age >= 18),
          bio TEXT NOT NULL, city TEXT NOT NULL, photos TEXT NOT NULL, interests TEXT NOT NULL, sort_order INTEGER NOT NULL);
        CREATE TABLE swipes (actor TEXT NOT NULL REFERENCES profiles(id), target TEXT NOT NULL REFERENCES profiles(id),
          decision TEXT NOT NULL CHECK(decision IN ('pass','like')), request_id TEXT NOT NULL UNIQUE,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(actor,target), CHECK(actor <> target));
        CREATE TABLE matches (id TEXT PRIMARY KEY, a TEXT NOT NULL REFERENCES profiles(id), b TEXT NOT NULL REFERENCES profiles(id),
          request_id TEXT NOT NULL UNIQUE REFERENCES swipes(request_id), created_at TEXT NOT NULL,
          UNIQUE(a,b), CHECK(a < b));
        CREATE INDEX matches_a ON matches(a,created_at DESC,id DESC);
        CREATE INDEX matches_b ON matches(b,created_at DESC,id DESC);
      `);
      seedDemo(db, viewer);
      db.pragma("user_version = 1");
    }).immediate();
    handles.set(file, db);
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}
export function closeDb(path: string) {
  const file = resolve(path);
  handles.get(file)?.close();
  handles.delete(file);
}
