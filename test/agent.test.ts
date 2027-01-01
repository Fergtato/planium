import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { runSteps, StepError, stepSchema, type Step } from "../src/agent/steps.ts";
import { problems, tell } from "../src/agent/tell.ts";
import { STARTERS } from "../src/starters.ts";
import { emptyPlan, planSchema } from "../shared/plan.ts";
import { start } from "./help.ts";

const steps = (...s: object[]) => s.map((x) => stepSchema.parse(x)) as Step[];

test("an agent can build a house: rooms, doors, items, stairs, a mezzanine, a roof", () => {
  const p = emptyPlan(), r = runSteps(p, steps(
    { do: "add_room", from: [0, 0], to: [6000, 5000], name: "Workshop", finish: "epoxy", wall: 200 },
    { do: "add_room", from: [6200, 0], to: [9000, 5000], name: "Office" },
    { do: "add_opening", kind: "single", at: [6100, 2500], opens_towards: [7000, 2500] },
    { do: "add_item", item: "bench-2000", x: 1500, y: 500 },
    { do: "add_floor", mezzanine_in: "Ground floor", name: "Loft", points: [[0, 3000], [6000, 3000], [6000, 5000], [0, 5000]] },
    { do: "add_stairs", kind: "straight", x: 5400, y: 1500, to: "Loft", handrails: true },
    { do: "add_roof", kind: "gable", x: 4500, y: 2500, width: 5400, depth: 9400, turn: 90 },
  ));
  assert.ok(planSchema.safeParse(r.plan).success);
  assert.equal(p.floors[0].walls.length, 0);
  const t = tell(r.plan), g = t.floors[0];
  assert.deepEqual(g.rooms.map((x) => [x.name, x.area_m2]).sort(), [["Office", 14], ["Workshop", 30]]);
  assert.equal(g.openings.length, 1);
  // Its back went to the wall: half its depth out from the inside face.
  assert.equal(g.items[0].y, g.items[0].depth / 2);
  assert.equal(t.floors[1].mezzanine, true);
  assert.equal(r.plan.floors[0].stairs[0].to, r.ids[4][0]);
  const back = runSteps(r.plan, steps({ do: "remove", ids: [r.ids[3][0], r.ids[6][0], r.ids[4][0]] })).plan;
  assert.deepEqual([back.floors.length, back.roofs.length, back.floors[0].items.length, back.floors[0].stairs[0].to], [1, 0, 0, undefined]);
});

test("steps are all or nothing and say what was wrong", () => {
  const p = emptyPlan(), bad = (s: object, why: RegExp) => assert.throws(() => runSteps(p, steps({ do: "add_room", from: [0, 0], to: [3000, 3000] }, s)), (e) => e instanceof StepError && why.test(e.message) && /Step 2/.test(e.message));
  bad({ do: "add_item", item: "no-such", x: 0, y: 0 }, /search_library/);
  bad({ do: "add_opening", kind: "single", at: [9000, 9000] }, /no wall within/);
  bad({ do: "set_room", at: [9000, 9000], name: "x" }, /isn't inside a room/);
  bad({ do: "set_item", item: "nope", x: 1 }, /no item/);
  bad({ do: "remove", ids: [p.floors[0].id] }, /can't be removed/);
  assert.throws(() => stepSchema.parse({ do: "add_room", from: [0, 0], to: [1, 1], colour: "red" }));
});

test("a locked item stays put until it's unlocked", () => {
  const a = runSteps(emptyPlan(), steps({ do: "add_item", item: "sofa-3", x: 0, y: 0, turn: 0, locked: true })), i = a.ids[0][0];
  for (const s of [{ do: "set_item", item: i, x: 900 }, { do: "remove", ids: [i] }]) assert.throws(() => runSteps(a.plan, steps(s)), /locked/);
  assert.equal(runSteps(a.plan, steps({ do: "set_item", item: i, x: 900, locked: false })).plan.floors[0].items[0].x, 900);
});

test("problems are found, and the starter plans have none that matter", () => {
  const a = runSteps(emptyPlan(), steps({ do: "add_room", from: [0, 0], to: [6000, 6000] }, { do: "add_opening", kind: "single", at: [3000, 6050] }, { do: "add_item", item: "sofa-3", x: 3000, y: 3000, turn: 0 })).plan;
  assert.deepEqual(problems(a), []);
  const put = (x: number, y: number) => problems(runSteps(a, steps({ do: "add_item", item: "sofa-3", x, y, turn: 0 })).plan).join();
  assert.match(put(3100, 3100), /same place/);
  assert.match(put(0, 3000), /goes into wall/);
  assert.match(put(3000, 5500), /way of door/);
  for (const s of STARTERS) assert.deepEqual(problems(s.make()).filter((x) => /same place|into wall/.test(x)), [], s.id);
});

/* ---------------------------------------------------------------- over http */

let s: Awaited<ReturnType<typeof start>>, ben: string, key: string, looker: string, bens: string, plan: string;
const bearer = (k: string) => ({ authorization: `Bearer ${k}` });
/** The older protocol, as most agents speak it. */
const old = (k: string, method: string, params: object = {}, id: number | undefined = 1) => s.call("/mcp", { json: { jsonrpc: "2.0", id, method, params }, headers: { ...bearer(k), "mcp-protocol-version": "2025-06-18" } });
const meta = { "io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientCapabilities": {} };
const now = (k: string, method: string, params: Record<string, unknown> = {}, headers: Record<string, string> = {}) => s.call("/mcp", { json: { jsonrpc: "2.0", id: "a", method, params: { ...params, _meta: meta } }, headers: { ...bearer(k), "mcp-protocol-version": "2026-07-28", "mcp-method": method, ...(params.name ? { "mcp-name": String(params.name) } : {}), ...headers } });
const tool = async (k: string, name: string, args: object = {}) => { const r = (await old(k, "tools/call", { name, arguments: args })).body.result; return { bad: r.isError as boolean, text: r.content[0].text as string, content: r.content[0] }; };
const newKey = async (cookie: string, name: string, edit: boolean) => (await s.call("/api/keys", { cookie, json: { name, edit } })).body.key as string;
before(async () => {
  s = await start(); ben = await s.addUser("ben@example.com");
  key = await newKey(s.admin, "VISION", true); looker = await newKey(s.admin, "Looker", false); bens = await newKey(ben, "Ben's", true);
  plan = (await s.call("/api/plans", { cookie: s.admin, json: { name: "House" } })).body.id;
});
after(() => s.stop());

test("no key, a wrong key or a session cookie gets nowhere", async () => {
  const ask = { jsonrpc: "2.0", id: 1, method: "tools/list" };
  assert.equal((await s.call("/mcp", { json: ask })).status, 401);
  assert.equal((await s.call("/mcp", { json: ask, cookie: s.admin })).status, 401);
  assert.equal((await s.call("/mcp", { json: ask, headers: bearer("planium_wrong") })).status, 401);
  assert.equal((await s.call("/mcp", { json: ask, headers: { ...bearer(key), origin: "http://evil.test" } })).status, 403);
  assert.equal((await s.call("/mcp", { headers: bearer(key) })).status, 405);
  // And a key is no use as a session.
  assert.equal((await s.call("/api/plans", { headers: bearer(key) })).status, 401);
  assert.equal((await s.call("/api/keys", { headers: bearer(key) })).status, 401);
});

test("the key itself is shown once and never kept", async () => {
  const list = await s.call("/api/keys", { cookie: s.admin });
  assert.equal(list.body.length, 2);
  assert.ok(!list.text.includes(key) && !JSON.stringify(s.db.prepare("SELECT * FROM agent_keys").all()).includes(key));
  assert.equal((await s.call("/api/keys", { cookie: ben })).body.length, 1);
});

test("both the current protocol and the older ones work", async () => {
  const hi = (await old(key, "initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } })).body.result;
  assert.equal(hi.protocolVersion, "2025-06-18");
  assert.equal((await s.call("/mcp", { json: { jsonrpc: "2.0", method: "notifications/initialized" }, headers: bearer(key) })).status, 202);
  const tools = (await old(key, "tools/list")).body.result.tools;
  assert.ok(tools.length === 11 && tools.every((t: { inputSchema: { type: string } }) => t.inputSchema.type === "object"));
  const d = await now(key, "server/discover");
  assert.equal(d.body.result.resultType, "complete");
  assert.ok(d.body.result.supportedVersions.includes("2026-07-28"));
  assert.equal((await now(key, "tools/call", { name: "list_plans" })).body.result.isError, false);
  assert.equal((await now(key, "tools/call", { name: "list_plans" }, { "mcp-name": "edit_plan" })).body.error.code, -32020);
  assert.deepEqual([(await now(key, "no/such")).status, (await now(key, "tools/list", {}, { "mcp-protocol-version": "2025-06-18" })).body.error.code], [404, -32020]);
  const odd = await s.call("/mcp", { json: { jsonrpc: "2.0", id: 1, method: "tools/list", params: { _meta: { ...meta, "io.modelcontextprotocol/protocolVersion": "1999-01-01" } } }, headers: { ...bearer(key), "mcp-protocol-version": "1999-01-01", "mcp-method": "tools/list" } });
  assert.deepEqual([odd.status, odd.body.error.code], [400, -32022]);
});

test("an agent's change lands, is kept in history under its name, and can be undone", async () => {
  const r = await tool(key, "edit_plan", { plan, summary: "a garage", steps: [{ do: "add_room", from: [0, 0], to: [3600, 6000], name: "Garage" }, { do: "add_item", item: "sofa-3", x: 0, y: 3000, turn: 0 }] });
  assert.equal(r.bad, false, r.text);
  assert.match(JSON.parse(r.text).new_problems[0], /goes into wall/);
  const full = (await s.call(`/api/plans/${plan}`, { cookie: s.admin })).body;
  assert.equal(full.rev, 2);
  assert.ok(full.thumb.walls.length > 10);
  assert.deepEqual((await s.call(`/api/plans/${plan}/rev`, { cookie: s.admin })).body, { rev: 2, by: "VISION" });
  // A browser that had the plan open can't write over it.
  assert.equal((await s.call(`/api/plans/${plan}`, { method: "PUT", cookie: s.admin, json: { base: 1, doc: emptyPlan() } })).status, 409);
  const v = (await s.call(`/api/plans/${plan}/versions`, { cookie: s.admin })).body;
  assert.equal(v[0].name, "Before VISION: a garage");
  const bad = await tool(key, "edit_plan", { plan, summary: "oops", steps: [{ do: "add_label", x: 0, y: 0, text: "hi" }, { do: "remove", ids: ["nothing"] }] });
  assert.ok(bad.bad && /Nothing was changed/.test(bad.text));
  assert.equal((await s.call(`/api/plans/${plan}/rev`, { cookie: s.admin })).body.rev, 2);
  assert.equal((await tool(key, "restore_version", { plan, version: v[0].id })).bad, false);
  assert.equal((await s.call(`/api/plans/${plan}`, { cookie: s.admin })).body.doc.floors[0].walls.length, 0);
});

test("a key reaches its owner's plans only, and a look-only key changes nothing", async () => {
  for (const [name, args] of [["get_plan", { plan }], ["see_plan", { plan }], ["check_plan", { plan }], ["list_versions", { plan }], ["copy_plan", { plan, name: "Mine" }], ["edit_plan", { plan, summary: "x", steps: [{ do: "add_label", x: 0, y: 0, text: "x" }] }], ["restore_version", { plan, version: "x" }]] as const) { const r = await tool(bens, name, args); assert.ok(r.bad && /no plan with that id/.test(r.text), name); }
  assert.deepEqual(JSON.parse((await tool(bens, "list_plans")).text), []);
  const offered = (await old(looker, "tools/list")).body.result.tools.map((t: { name: string }) => t.name);
  assert.ok(offered.includes("get_plan") && !offered.includes("edit_plan"));
  assert.ok((await tool(looker, "edit_plan", { plan, summary: "x", steps: [{ do: "add_label", x: 0, y: 0, text: "x" }] })).bad);
  assert.ok((await tool(looker, "create_plan", { name: "x" })).bad);
});

test("an agent can search, make an item, place it and look at the plan", async () => {
  assert.match((await tool(key, "search_library", { text: "bambu" })).text, /bambu-p1s/);
  const item = JSON.parse((await tool(key, "make_item", { name: "Crate", w: 400, d: 300, h: 200, parts: [{ s: "box", x: 0, y: 0, z: 0, w: 400, d: 300, h: 200 }] })).text).item;
  const made = JSON.parse((await tool(key, "create_plan", { name: "Try", starter: "home" })).text);
  assert.equal((await tool(key, "edit_plan", { plan: made.id, summary: "crate", steps: [{ do: "add_item", item, x: 13500, y: 6000, turn: 0 }] })).bad, false);
  assert.ok((await s.call(`/api/plans/${made.id}`, { cookie: s.admin })).body.doc.custom[item]);
  const pic = (await tool(key, "see_plan", { plan: made.id })).content, b = Buffer.from(pic.data, "base64");
  assert.deepEqual([pic.mimeType, b.subarray(1, 4).toString()], ["image/png", "PNG"]);
  assert.ok(b.readUInt32BE(16) > 1000);
});

test("a removed key and a turned-off person stop working; the limit holds", async () => {
  const k = await newKey(ben, "Gone", true), id = (await s.call("/api/keys", { cookie: ben })).body.find((x: { name: string }) => x.name === "Gone").id;
  assert.equal((await old(k, "ping")).status, 200);
  // Someone else can't remove it.
  await s.call(`/api/keys/${id}`, { method: "DELETE", cookie: s.admin });
  assert.equal((await old(k, "ping")).status, 200);
  await s.call(`/api/keys/${id}`, { method: "DELETE", cookie: ben });
  assert.equal((await old(k, "ping")).status, 401);
  const codes = await Promise.all(Array.from({ length: 125 }, () => old(bens, "ping").then((r) => r.status)));
  assert.ok(codes.includes(429));
  s.tick(61_000);
  assert.equal((await old(bens, "ping")).status, 200);
  const uid = (s.db.prepare(`SELECT id FROM "user" WHERE email = 'ben@example.com'`).get() as { id: string }).id;
  await s.call("/api/auth/admin/ban-user", { cookie: s.admin, json: { userId: uid } });
  assert.equal((await old(bens, "ping")).status, 401);
  await s.call("/api/auth/admin/remove-user", { cookie: s.admin, json: { userId: uid } });
  assert.equal((s.db.prepare("SELECT count(*) AS n FROM agent_keys WHERE user_id = ?").get(uid) as { n: number }).n, 0);
});

test("AI pictures: sent with the key, the shape and the words, and never without being set up", async () => {
  const seen: { url: string; key: unknown; body: any }[] = [], dot = "iVBORw0KGgo=";
  let fussy = true, empty = false;
  const fake = createServer((q, a) => { let t = ""; q.on("data", (d) => (t += d)); q.on("end", () => {
    const b = t ? JSON.parse(t) : null;
    seen.push({ url: q.url!, key: q.headers["x-goog-api-key"], body: b });
    a.setHeader("content-type", "application/json");
    if (!b) return a.end(JSON.stringify({ models: ["gemini-4-neon", "gemini-nano-banana-3", "gemini-2.5-flash-image"].map((n) => ({ name: `models/${n}`, supportedGenerationMethods: ["generateContent"] })) }));
    if (fussy && b.generationConfig.imageConfig.imageSize) { a.statusCode = 400; return a.end(JSON.stringify({ error: { message: "imageSize not supported, key secret-1" } })); }
    a.end(JSON.stringify({ candidates: [{ content: { parts: empty ? [{ text: "no" }] : [{ text: "Here" }, { inlineData: { mimeType: "image/png", data: dot } }] } }] }));
  }); });
  await new Promise<void>((r) => fake.listen(0, "127.0.0.1", r));
  try {
    const url = `http://127.0.0.1:${(fake.address() as AddressInfo).port}/v1beta`, ask = { picture: { type: "image/jpeg", data: "AAAA" }, shape: "16:9", size: "2K", light: "golden", notes: "oak floors", things: ["Bambu Lab P1S"] };
    assert.equal((await s.call("/api/ai/render", { cookie: s.admin, json: ask })).status, 400);
    assert.equal((await s.call("/api/ai/render", { json: ask })).status, 401);
    assert.deepEqual((await s.call("/api/ai/models", { cookie: s.admin, json: { kind: "gemini", baseUrl: url, key: "secret-1", pictures: true } })).body.models, ["gemini-2.5-flash-image", "gemini-nano-banana-3"]);
    const set = await s.call("/api/ai/render-settings", { method: "PUT", cookie: s.admin, json: { kind: "gemini", baseUrl: url, key: "secret-1", model: "gemini-nano-banana-3", everyone: false, perHour: 3 } });
    assert.equal(set.status, 200);
    assert.ok(!set.text.includes("secret-1"));
    // Setting up pictures doesn't switch on the item maker.
    assert.equal((await s.call("/api/ai", { cookie: s.admin })).body.available, false);
    const r = await s.call("/api/ai/render", { cookie: s.admin, json: ask });
    assert.deepEqual(r.body, { type: "image/png", data: dot });
    const last = seen.at(-1)!;
    assert.equal(last.url, "/v1beta/models/gemini-nano-banana-3:generateContent");
    assert.equal(last.key, "secret-1");
    assert.deepEqual(last.body.generationConfig.imageConfig, { aspectRatio: "16:9" });
    assert.match(last.body.contents[0].parts[1].text, /oak floors/);
    fussy = false; empty = true;
    assert.match((await s.call("/api/ai/render", { cookie: s.admin, json: ask })).body.error, /without a picture/);
    await s.call("/api/ai/render", { cookie: s.admin, json: ask });
    assert.equal((await s.call("/api/ai/render", { cookie: s.admin, json: ask })).status, 429);
  } finally { fake.close(); }
});
