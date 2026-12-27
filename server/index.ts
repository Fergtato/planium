import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { loadConfig } from "./config.ts";

const config = loadConfig();
const { app, close } = await createApp(config);
const port = Number(process.env.PORT || 8090);
const server = serve({ fetch: app.fetch, port, hostname: process.env.HOST || "0.0.0.0" }, () => console.log(`Planium is on port ${port}`));
for (const s of ["SIGTERM", "SIGINT"] as const) process.on(s, () => { server.close(() => { close(); process.exit(0); }); setTimeout(() => process.exit(0), 3000).unref(); });
