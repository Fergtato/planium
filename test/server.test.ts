import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server/app.ts";
import { throughProxy } from "../server/auth.ts";
import { thin } from "../server/plans.ts";
import { emptyPlan } from "../shared/plan.ts";
import { start } from "./help.ts";

let s: Awaited<ReturnType<typeof start>>, ben: string;
before(async () => { s = await start(); ben = await s.addUser("ben@example.com"); });
after(() => s.stop());
const make = async (cookie: string, name = "House") => (await s.call("/api/plans", { cookie, json: { name } })).body;

test("the first account is the admin, and sign-up then closes", async () => {
  assert.equal(s.signUp.status, 200);
  const me = await s.call("/api/auth/get-session", { cookie: s.admin });
  assert.equal(me.body.user.role, "admin");
  const r = await s.call("/api/auth/sign-up/email", { json: { name: "Eve", email: "eve@example.com", password: "letmein-please" } });
  assert.equal(r.status, 403);
  assert.equal((await s.call("/api/instance")).body.needsSetup, false);
  assert.equal((await s.call("/api/instance")).body.version, JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version);
});

test("the first account can't be made through a public tunnel", async () => {
  const dir = mkdtempSync(join(tmpdir(), "planium-test-"));
  const a = await createApp({ dir, secret: "y".repeat(40) });
  const r = await a.app.request("http://p.test/api/auth/sign-up/email", { method: "POST", headers: { "content-type": "application/json", origin: "http://p.test", host: "p.test", "cf-connecting-ip": "203.0.113.9" }, body: JSON.stringify({ name: "Eve", email: "eve@example.com", password: "letmein-please" }) });
  assert.equal(r.status, 403);
  for (const h of ["cf-connecting-ip", "x-forwarded-for", "forwarded", "x-real"]) assert.equal(throughProxy(new Headers({ [h]: "203.0.113.9" }), { dir, secret: "", ipHeader: "x-real" }), true, h);
  assert.equal(throughProxy(new Headers({ host: "p.test" }), { dir, secret: "" }), false);
  a.close();
  rmSync(dir, { recursive: true });
});

test("signed out, every route answers 401", async () => {
  const p = await make(s.admin);
  for (const [method, path] of [["GET", "/api/plans"], ["POST", "/api/plans"], ["GET", `/api/plans/${p.id}`], ["PUT", `/api/plans/${p.id}`], ["PATCH", `/api/plans/${p.id}`], ["DELETE", `/api/plans/${p.id}`], ["GET", `/api/plans/${p.id}/versions`], ["POST", `/api/plans/${p.id}/restore`], ["POST", `/api/plans/${p.id}/duplicate`], ["GET", "/api/items"], ["PUT", "/api/items/my:x"], ["GET", "/api/ai"], ["POST", "/api/ai/item"], ["GET", "/api/nothing"]] as const)
    assert.equal((await s.call(path, { method, ...(method === "GET" || method === "DELETE" ? {} : { json: {} }) })).status, 401, `${method} ${path}`);
});

test("someone else's plan looks like none at all", async () => {
  const p = await make(s.admin);
  await s.call(`/api/plans/${p.id}/versions`, { cookie: s.admin, json: { name: "First" } });
  const v = (await s.call(`/api/plans/${p.id}/versions`, { cookie: s.admin })).body[0];
  const tries: [string, string, unknown?][] = [["GET", ""], ["PUT", "", { base: 1, doc: emptyPlan() }], ["PATCH", "", { name: "Mine" }], ["DELETE", ""], ["GET", "/versions"], ["POST", "/versions", { name: "x" }], ["GET", `/versions/${v.id}`], ["DELETE", `/versions/${v.id}`], ["POST", "/restore", { version: v.id }], ["POST", "/duplicate", {}], ["POST", "/undelete", {}]];
  for (const [method, path, json] of tries) assert.equal((await s.call(`/api/plans/${p.id}${path}`, { method, cookie: ben, json })).status, 404, `${method} ${path}`);
  assert.equal((await s.call("/api/plans", { cookie: ben })).body.length, 0);
  assert.equal((await s.call(`/api/plans/${p.id}`, { cookie: s.admin })).body.name, "House");
  // A version id from one plan can't be reached through another.
  const own = await make(ben);
  assert.equal((await s.call(`/api/plans/${own.id}/versions/${v.id}`, { cookie: ben })).status, 404);
});

test("a second tab can't overwrite the first", async () => {
  const p = await make(s.admin), one = emptyPlan(), two = emptyPlan();
  one.floors[0].name = "One"; two.floors[0].name = "Two";
  assert.equal((await s.call(`/api/plans/${p.id}`, { method: "PUT", cookie: s.admin, json: { base: p.rev, doc: one } })).body.rev, 2);
  const r = await s.call(`/api/plans/${p.id}`, { method: "PUT", cookie: s.admin, json: { base: p.rev, doc: two } });
  assert.equal(r.status, 409);
  assert.equal(r.body.rev, 2);
  assert.equal((await s.call(`/api/plans/${p.id}`, { cookie: s.admin })).body.doc.floors[0].name, "One");
});

test("versions are kept as you edit, and restoring can itself be undone", async () => {
  const p = await make(s.admin);
  const save = async (name: string) => {
    const doc = emptyPlan(); doc.floors[0].name = name;
    const base = (await s.call(`/api/plans/${p.id}`, { cookie: s.admin })).body.rev;
    assert.equal((await s.call(`/api/plans/${p.id}`, { method: "PUT", cookie: s.admin, json: { base, doc } })).status, 200);
  };
  const versions = async () => (await s.call(`/api/plans/${p.id}/versions`, { cookie: s.admin })).body;
  await save("A");
  assert.equal((await versions()).length, 0);
  s.tick(11 * 60_000);
  await save("B"); // keeps A
  const [a] = await versions();
  assert.equal(a.auto, true);
  const back = await s.call(`/api/plans/${p.id}/restore`, { cookie: s.admin, json: { version: a.id } });
  assert.equal(back.body.doc.floors[0].name, "A");
  const before = (await versions()).find((v: any) => v.name === "Before restoring");
  assert.equal((await s.call(`/api/plans/${p.id}/versions/${before.id}`, { cookie: s.admin })).body.doc.floors[0].name, "B");
});

test("old automatic versions thin out", () => {
  const H = 3_600_000, now = 1000 * 24 * H;
  const at = (h: number, n: number) => Array.from({ length: n }, (_, i) => ({ id: `${h}-${i}`, at: now - h * H - i * 60_000 }));
  assert.equal(thin(at(2, 5), now).length, 0);
  assert.equal(thin(at(48.5, 5), now).length, 4);
  assert.equal(thin([...at(24 * 40.1, 3), ...at(24 * 40.1 + 3, 3)], now).length, 5);
});

test("deleting can be undone, and copies are separate", async () => {
  const p = await make(s.admin, "Shed");
  const copy = (await s.call(`/api/plans/${p.id}/duplicate`, { cookie: s.admin, json: {} })).body;
  assert.equal(copy.name, "Shed copy");
  await s.call(`/api/plans/${p.id}`, { method: "DELETE", cookie: s.admin });
  assert.equal((await s.call(`/api/plans/${p.id}`, { cookie: s.admin })).status, 404);
  assert.equal((await s.call(`/api/plans/${copy.id}`, { cookie: s.admin })).status, 200);
  await s.call(`/api/plans/${p.id}/undelete`, { cookie: s.admin, json: {} });
  assert.equal((await s.call(`/api/plans/${p.id}`, { cookie: s.admin })).status, 200);
});

test("bad plans and other sites are refused", async () => {
  const p = await make(s.admin), doc: any = emptyPlan();
  doc.floors[0].corners = [{ id: "a", x: 1e9, y: 0 }];
  assert.equal((await s.call(`/api/plans/${p.id}`, { method: "PUT", cookie: s.admin, json: { base: 1, doc } })).status, 400);
  const r = await s.call("/api/plans", { cookie: s.admin, json: { name: "x" }, headers: { origin: "https://evil.example" } });
  assert.equal(r.status, 403);
});

test("a person who is turned off is signed out", async () => {
  const cat = await s.addUser("cat@example.com");
  const { id } = (await s.call("/api/auth/get-session", { cookie: cat })).body.user;
  await s.call("/api/auth/admin/ban-user", { cookie: s.admin, json: { userId: id } });
  assert.equal((await s.call("/api/plans", { cookie: cat })).status, 401);
  assert.equal((await s.call("/api/auth/admin/ban-user", { cookie: ben, json: { userId: id } })).status, 403);
});
