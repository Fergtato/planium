import type { DatabaseSync } from "node:sqlite";
import { Hono } from "hono";
import type { Config } from "./config.ts";
import type { Env } from "./plans.ts";

export function aiRoutes(_db: DatabaseSync, _config: Config, _clock: () => number) {
  return new Hono<Env>().get("/ai", (c) => c.json({ available: false }));
}
