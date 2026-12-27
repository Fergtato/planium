import { DatabaseSync } from "node:sqlite";

/** Steps are only ever added, never edited: a saved database has already run the earlier ones. */
const STEPS = [
  `CREATE TABLE plans (
     id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL, rev INTEGER NOT NULL,
     created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER, thumb TEXT, doc TEXT NOT NULL);
   CREATE INDEX plans_user ON plans (user_id, updated_at);
   CREATE TABLE versions (
     id TEXT PRIMARY KEY, plan_id TEXT NOT NULL REFERENCES plans (id) ON DELETE CASCADE, at INTEGER NOT NULL,
     name TEXT, thumb TEXT, doc TEXT NOT NULL);
   CREATE INDEX versions_plan ON versions (plan_id, at);
   CREATE TABLE items (
     id TEXT NOT NULL, user_id TEXT NOT NULL, updated_at INTEGER NOT NULL, def TEXT NOT NULL, PRIMARY KEY (user_id, id));
   CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
   CREATE TABLE ai_uses (user_id TEXT NOT NULL, at INTEGER NOT NULL);
   CREATE INDEX ai_uses_user ON ai_uses (user_id, at);`,
];

export function openDb(file: string): DatabaseSync {
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  const at = (db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version;
  for (let i = at; i < STEPS.length; i++) tx(db, () => db.exec(`${STEPS[i]} PRAGMA user_version = ${i + 1};`));
  return db;
}

/** All of it or none of it. */
export function tx<T>(db: DatabaseSync, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const r = fn();
    db.exec("COMMIT");
    return r;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
