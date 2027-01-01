import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getConnInfo } from "@hono/node-server/conninfo";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { Instance } from "../shared/plan.ts";
import { aiRoutes } from "./ai.ts";
import { countUsers, createAuth, migrateAuth } from "./auth.ts";
import type { Config } from "./config.ts";
import { openDb } from "./db.ts";
import { keyRoutes, mcpRoutes } from "./mcp.ts";
import { planRoutes, Stop, type Env } from "./plans.ts";
import { headers, httpsOnly, originCheck } from "./security.ts";
import pkg from "../package.json" with { type: "json" };

export async function createApp(config: Config, clock: () => number = Date.now) {
  const db = openDb(join(config.dir, "planium.db"));
  const auth = createAuth(db, config);
  await migrateAuth(auth);

  const app = new Hono<Env>();
  app.use(headers());
  app.use(httpsOnly(config));
  app.get("/healthz", (c) => c.text("ok"));
  app.use("/api/*", originCheck(config));
  app.onError((e, c) => {
    if (e instanceof Stop) return c.json({ error: e.message, ...e.extra }, e.status);
    console.error(e);
    return c.json({ error: "Something went wrong on the server." }, 500);
  });

  app.use("/api/auth/*", bodyLimit({ maxSize: 64 * 1024 }));
  app.on(["GET", "POST"], "/api/auth/*", (c) => {
    const h = new Headers(c.req.raw.headers);
    let ip = "";
    try { ip = getConnInfo(c).remote.address ?? ""; } catch { /* tests call the app without a socket */ }
    h.set("x-planium-ip", (config.ipHeader && h.get(config.ipHeader)) || ip || "127.0.0.1");
    return auth.handler(new Request(c.req.raw, { headers: h }));
  });
  app.get("/api/instance", (c) => c.json({ needsSetup: countUsers(db) === 0, version: pkg.version } satisfies Instance));

  // Everything below needs a session. The person always comes from it, never from the request.
  const api = new Hono<Env>();
  api.use(async (c, next) => {
    const s = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!s || (s.user as { banned?: boolean | null }).banned) throw new Stop("Sign in first.", 401);
    c.set("userId", s.user.id);
    c.set("admin", (s.user as { role?: string | null }).role === "admin");
    await next();
  });
  api.use("/ai/*", bodyLimit({ maxSize: 30 * 1024 * 1024, onError: () => { throw new Stop("Those pictures are too big. Use up to four, 5 MB each.", 413); } }));
  api.use("/plans/*", bodyLimit({ maxSize: 5 * 1024 * 1024, onError: () => { throw new Stop("This plan is over 5 MB, which is the most there can be.", 413); } }));
  api.use("/plans", bodyLimit({ maxSize: 5 * 1024 * 1024 }));
  api.use("/items/*", bodyLimit({ maxSize: 256 * 1024 }));
  api.route("/", planRoutes(db, clock));
  api.route("/", aiRoutes(db, config, clock));
  api.route("/", keyRoutes(db, clock));
  api.all("*", (c) => c.json({ error: "Not found." }, 404));
  app.route("/api", api);

  // For AI agents. A session isn't enough here and a key isn't enough above: each way in has its own.
  app.use("/mcp", originCheck(config));
  app.route("/mcp", mcpRoutes(db, clock));

  if (config.web) {
    const web = config.web, page = (c: Context) => { c.header("cache-control", "no-cache"); return c.html(readFileSync(join(web, "index.html"), "utf8")); }; // read each time, so an update shows without a restart
    app.use("/assets/*", async (c, next) => { await next(); if (c.res.ok) c.res.headers.set("cache-control", "public, max-age=31536000, immutable"); });
    app.get("/index.html", page);
    // The models are asked for by what's in them, so a changed one has a new address. They are kept squeezed beside the originals.
    app.use("/models/*", async (c, next) => { await next(); if (c.res.ok) c.res.headers.set("cache-control", "public, max-age=31536000, immutable"); });
    app.get("*", async (c, next) => (c.req.path === "/" ? page(c) : next()), serveStatic({ root: web, precompressed: true }));
    app.get("/models/*", (c) => c.text("Not found", 404));
    app.get("/assets/*", (c) => c.text("Not found", 404)); // never answer a missing script with the page
    app.get("*", page);
  }
  return { app, db, auth, close: () => db.close() };
}
