import type { DatabaseSync } from "node:sqlite";
import { Hono } from "hono";
import { z } from "zod";
import { emptyPlan, itemDefSchema, newId, planSchema, thumbSchema, type PlanFull, type PlanInfo, type VersionInfo } from "../shared/plan.ts";
import { tx } from "./db.ts";

/** Something to tell the person, with its status. */
export class Stop extends Error {
  status: 400 | 401 | 403 | 404 | 409 | 413 | 429 | 502 | 504;
  extra?: object;
  constructor(message: string, status: Stop["status"] = 400, extra?: object) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

export type Env = { Variables: { userId: string; admin: boolean } };
export const MAX_PLANS = 200;
const AUTO_EVERY = 10 * 60_000;
const HOUR = 3_600_000, DAY = 24 * HOUR;

export interface Row { id: string; user_id: string; name: string; rev: number; created_at: number; updated_at: number; thumb: string | null; doc: string; by?: string | null }
const info = (r: Row): PlanInfo => ({ id: r.id, name: r.name, rev: r.rev, createdAt: r.created_at, updatedAt: r.updated_at, thumb: r.thumb ? JSON.parse(r.thumb) : null });
const full = (r: Row): PlanFull => ({ ...info(r), doc: JSON.parse(r.doc) });

const Name = z.string().trim().min(1).max(100);
const Create = z.object({ name: Name, doc: planSchema.optional(), thumb: thumbSchema.nullish() });
const Save = z.object({ base: z.number().int(), doc: planSchema, thumb: thumbSchema.nullish() });

export async function body<T>(c: { req: { json: () => Promise<unknown> } }, schema: z.ZodType<T>): Promise<T> {
  let raw: unknown;
  try { raw = await c.req.json(); } catch { throw new Stop("That request couldn't be read."); }
  const r = schema.safeParse(raw);
  if (!r.success) throw new Stop(`Not valid: ${r.error.issues.slice(0, 3).map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
  return r.data;
}

/**
 * Which automatic versions to drop: all are kept for a day, then one an hour
 * for a month, then one a day. Named ones are never listed here.
 */
export function thin(autos: { id: string; at: number }[], now: number): string[] {
  const seen = new Set<string>(), drop: string[] = [];
  for (const v of [...autos].sort((a, b) => b.at - a.at)) {
    const age = now - v.at;
    if (age < DAY) continue;
    const slot = age < 30 * DAY ? `h${Math.floor(v.at / HOUR)}` : `d${Math.floor(v.at / DAY)}`;
    if (seen.has(slot)) drop.push(v.id);
    seen.add(slot);
  }
  return drop;
}

/** Keeps a plan as it is now. `auto` ones have a name but still thin out with age. */
export function keepVersion(db: DatabaseSync, r: Row, name: string | null, at: number, auto = false): string {
  const id = newId();
  db.prepare("INSERT INTO versions (id, plan_id, at, name, thumb, doc, auto) VALUES (?, ?, ?, ?, ?, ?, ?)").run(id, r.id, at, name, r.thumb, r.doc, auto ? 1 : 0);
  return id;
}
export function thinOut(db: DatabaseSync, plan: string, now: number): void {
  const autos = db.prepare("SELECT id, at FROM versions WHERE plan_id = ? AND (name IS NULL OR auto = 1)").all(plan) as { id: string; at: number }[], drop = db.prepare("DELETE FROM versions WHERE id = ? AND plan_id = ?");
  for (const v of thin(autos, now)) drop.run(v, plan);
}

export function planRoutes(db: DatabaseSync, clock: () => number = Date.now) {
  const app = new Hono<Env>();
  const q = {
    list: db.prepare("SELECT id, name, rev, created_at, updated_at, thumb FROM plans WHERE user_id = ? AND deleted_at IS NULL ORDER BY updated_at DESC"),
    one: db.prepare("SELECT * FROM plans WHERE id = ? AND user_id = ? AND deleted_at IS NULL"),
    count: db.prepare("SELECT count(*) AS n FROM plans WHERE user_id = ? AND deleted_at IS NULL"),
    add: db.prepare("INSERT INTO plans (id, user_id, name, rev, created_at, updated_at, thumb, doc) VALUES (?, ?, ?, 1, ?, ?, ?, ?)"),
    save: db.prepare("UPDATE plans SET rev = rev + 1, updated_at = ?, thumb = ?, doc = ?, by = NULL WHERE id = ?"),
    lastV: db.prepare("SELECT at FROM versions WHERE plan_id = ? ORDER BY at DESC LIMIT 1"),
    listV: db.prepare("SELECT id, at, name, thumb FROM versions WHERE plan_id = ? ORDER BY at DESC, rowid DESC"),
    oneV: db.prepare("SELECT * FROM versions WHERE id = ? AND plan_id = ?"),
    dropV: db.prepare("DELETE FROM versions WHERE id = ? AND plan_id = ?"),
  };
  /** The person's own plan, or 404: another person's plan looks exactly like none at all. */
  const mine = (id: string, uid: string): Row => {
    const r = q.one.get(id, uid) as unknown as Row | undefined;
    if (!r) throw new Stop("That plan doesn't exist, or it isn't yours.", 404);
    return r;
  };
  const room = (uid: string) => {
    if ((q.count.get(uid) as { n: number }).n >= MAX_PLANS) throw new Stop(`You have ${MAX_PLANS} plans, which is the most there can be. Delete one first.`);
  };
  const keep = (r: Row, name: string | null, at = clock()) => keepVersion(db, r, name, at);

  app.get("/plans", (c) => c.json((q.list.all(c.get("userId")) as unknown as Row[]).map(info)));
  app.post("/plans", async (c) => {
    const uid = c.get("userId"), b = await body(c, Create), id = newId(), now = clock();
    room(uid);
    q.add.run(id, uid, b.name, now, now, b.thumb ? JSON.stringify(b.thumb) : null, JSON.stringify(b.doc ?? emptyPlan()));
    return c.json(full(mine(id, uid)), 201);
  });
  app.get("/plans/:id", (c) => c.json(full(mine(c.req.param("id"), c.get("userId")))));
  /** Cheap enough to ask every few seconds: has it changed, and was it an agent? */
  app.get("/plans/:id/rev", (c) => { const r = mine(c.req.param("id"), c.get("userId")); return c.json({ rev: r.rev, by: r.by ?? null }); });
  app.put("/plans/:id", async (c) => {
    const uid = c.get("userId"), b = await body(c, Save);
    return c.json(tx(db, () => {
      const r = mine(c.req.param("id"), uid), now = clock();
      if (r.rev !== b.base) throw new Stop("This plan was changed somewhere else since you opened it.", 409, { rev: r.rev });
      const last = (q.lastV.get(r.id) as { at: number } | undefined)?.at ?? r.created_at;
      if (now - last >= AUTO_EVERY) {
        keep(r, null, now);
        thinOut(db, r.id, now);
      }
      q.save.run(now, b.thumb ? JSON.stringify(b.thumb) : r.thumb, JSON.stringify(b.doc), r.id);
      return info(mine(r.id, uid));
    }));
  });
  app.patch("/plans/:id", async (c) => {
    const uid = c.get("userId"), r = mine(c.req.param("id"), uid), b = await body(c, z.object({ name: Name }));
    db.prepare("UPDATE plans SET name = ? WHERE id = ?").run(b.name, r.id);
    return c.json(info(mine(r.id, uid)));
  });
  // Deleting hides the plan for 30 days, so Undo can bring it back whole, history and all.
  app.delete("/plans/:id", (c) => {
    const r = mine(c.req.param("id"), c.get("userId")), now = clock();
    db.prepare("UPDATE plans SET deleted_at = ? WHERE id = ?").run(now, r.id);
    db.prepare("DELETE FROM plans WHERE deleted_at < ?").run(now - 30 * DAY);
    return c.json({ ok: true });
  });
  app.post("/plans/:id/undelete", (c) => {
    const uid = c.get("userId");
    room(uid);
    db.prepare("UPDATE plans SET deleted_at = NULL WHERE id = ? AND user_id = ?").run(c.req.param("id"), uid);
    return c.json(info(mine(c.req.param("id"), uid)));
  });
  app.post("/plans/:id/duplicate", async (c) => {
    const uid = c.get("userId"), r = mine(c.req.param("id"), uid), b = await body(c, z.object({ name: Name.optional(), version: z.string().optional() }));
    room(uid);
    const from = b.version ? (q.oneV.get(b.version, r.id) as unknown as Row | undefined) : r;
    if (!from) throw new Stop("That version is gone.", 404);
    const id = newId(), now = clock();
    q.add.run(id, uid, b.name ?? `${r.name} copy`.slice(0, 100), now, now, from.thumb, from.doc);
    return c.json(info(mine(id, uid)), 201);
  });

  app.get("/plans/:id/versions", (c) => {
    const r = mine(c.req.param("id"), c.get("userId"));
    return c.json((q.listV.all(r.id) as unknown as { id: string; at: number; name: string | null; thumb: string | null }[])
      .map((v): VersionInfo => ({ id: v.id, at: v.at, name: v.name, auto: v.name === null, thumb: v.thumb ? JSON.parse(v.thumb) : null })));
  });
  app.get("/plans/:id/versions/:v", (c) => {
    const r = mine(c.req.param("id"), c.get("userId")), v = q.oneV.get(c.req.param("v"), r.id) as unknown as Row | undefined;
    if (!v) throw new Stop("That version is gone.", 404);
    return c.json({ doc: JSON.parse(v.doc) });
  });
  app.post("/plans/:id/versions", async (c) => {
    const r = mine(c.req.param("id"), c.get("userId")), b = await body(c, z.object({ name: Name }));
    return c.json({ id: keep(r, b.name) }, 201);
  });
  app.patch("/plans/:id/versions/:v", async (c) => {
    const r = mine(c.req.param("id"), c.get("userId")), b = await body(c, z.object({ name: Name }));
    db.prepare("UPDATE versions SET name = ?, auto = 0 WHERE id = ? AND plan_id = ?").run(b.name, c.req.param("v"), r.id);
    return c.json({ ok: true });
  });
  app.delete("/plans/:id/versions/:v", (c) => {
    const r = mine(c.req.param("id"), c.get("userId"));
    q.dropV.run(c.req.param("v"), r.id);
    return c.json({ ok: true });
  });
  app.post("/plans/:id/restore", async (c) => {
    const uid = c.get("userId"), b = await body(c, z.object({ version: z.string() }));
    return c.json(tx(db, () => {
      const r = mine(c.req.param("id"), uid), v = q.oneV.get(b.version, r.id) as unknown as Row | undefined;
      if (!v) throw new Stop("That version is gone.", 404);
      keep(r, "Before restoring");
      q.save.run(clock(), v.thumb, v.doc, r.id);
      return full(mine(r.id, uid));
    }));
  });

  /* The person's own items. */
  app.get("/items", (c) => c.json((db.prepare("SELECT def FROM items WHERE user_id = ? ORDER BY updated_at DESC").all(c.get("userId")) as { def: string }[]).map((r) => JSON.parse(r.def))));
  app.put("/items/:id", async (c) => {
    const uid = c.get("userId"), def = await body(c, itemDefSchema);
    if (def.id !== c.req.param("id") || !def.id.startsWith("my:")) throw new Stop("That item's id doesn't match.");
    if ((db.prepare("SELECT count(*) AS n FROM items WHERE user_id = ?").get(uid) as { n: number }).n >= 1000) throw new Stop("You have 1,000 items of your own, which is the most there can be.");
    db.prepare("INSERT INTO items (id, user_id, updated_at, def) VALUES (?, ?, ?, ?) ON CONFLICT (user_id, id) DO UPDATE SET def = excluded.def, updated_at = excluded.updated_at").run(def.id, uid, clock(), JSON.stringify(def));
    return c.json(def);
  });
  app.delete("/items/:id", (c) => {
    db.prepare("DELETE FROM items WHERE user_id = ? AND id = ?").run(c.get("userId"), c.req.param("id"));
    return c.json({ ok: true });
  });
  return app;
}
