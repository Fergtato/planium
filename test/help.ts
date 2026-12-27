import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server/app.ts";
import type { Config } from "../server/config.ts";

/** A throwaway Planium with its own folder, and people to use it. */
export async function start(over: Partial<Config> = {}) {
  const dir = mkdtempSync(join(tmpdir(), "planium-test-"));
  let now = Date.now();
  const it = await createApp({ dir, secret: "x".repeat(40), ...over }, () => now);
  const call = async (path: string, o: { method?: string; json?: unknown; cookie?: string; headers?: Record<string, string> } = {}) => {
    const r = await it.app.request(`http://planium.test${path}`, {
      method: o.method ?? (o.json === undefined ? "GET" : "POST"),
      headers: { host: "planium.test", ...(o.json === undefined ? {} : { "content-type": "application/json" }), ...(o.cookie ? { cookie: o.cookie } : {}), origin: "http://planium.test", ...o.headers },
      body: o.json === undefined ? undefined : JSON.stringify(o.json),
    });
    const text = await r.text();
    let body: any = text;
    try { body = JSON.parse(text); } catch { /* not JSON */ }
    return { status: r.status, body, text, headers: r.headers, cookie: r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ") };
  };
  const admin = await call("/api/auth/sign-up/email", { json: { name: "Ada", email: "ada@example.com", password: "correct-horse" } });
  const addUser = async (email: string) => {
    const r = await call("/api/auth/admin/create-user", { cookie: admin.cookie, json: { name: "Ben", email, password: "battery-staple", role: "user" } });
    if (r.status !== 200) throw new Error(r.text);
    return (await call("/api/auth/sign-in/email", { json: { email, password: "battery-staple" } })).cookie;
  };
  return { ...it, dir, call, admin: admin.cookie, signUp: admin, addUser, tick: (ms: number) => { now += ms; }, stop: () => { it.close(); rmSync(dir, { recursive: true, force: true }); } };
}
