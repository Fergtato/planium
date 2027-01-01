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
  // Agents: their keys, who last changed a plan, and versions kept for them that can thin out like automatic ones.
  `CREATE TABLE agent_keys (
     id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL, start TEXT NOT NULL, hash TEXT NOT NULL UNIQUE,
     edit INTEGER NOT NULL, created_at INTEGER NOT NULL, used_at INTEGER);
   CREATE INDEX agent_keys_user ON agent_keys (user_id);
   ALTER TABLE plans ADD COLUMN by TEXT;
   ALTER TABLE versions ADD COLUMN auto INTEGER NOT NULL DEFAULT 0;
   ALTER TABLE ai_uses ADD COLUMN what TEXT NOT NULL DEFAULT 'item';`,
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
