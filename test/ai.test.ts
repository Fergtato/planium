import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { itemDefSchema } from "../shared/plan.ts";
import { parseItemReply, ReplyError, sizeOfParts } from "../src/ai/reply.ts";
import { start } from "./help.ts";

const table = { name: "Side table", w: 500, d: 400, h: 550, parts: [{ s: "box", x: 0, y: 0, z: 520, w: 500, d: 400, h: 30 }, ...[-1, 1].flatMap((i) => [-1, 1].map((j) => ({ s: "cyl", x: i * 220, y: j * 170, z: 0, w: 40, d: 40, h: 520, tone: "dim" })))] };
const bad = (x: unknown, why: RegExp) => assert.throws(() => parseItemReply(typeof x === "string" ? x : JSON.stringify(x), {}), (e: Error) => e instanceof ReplyError && why.test(e.message), String(why));

test("typed dimensions win, exactly", () => {
  const d = parseItemReply("Here you go:\n```json\n" + JSON.stringify(table) + "\n```", { w: 612, h: 700 });
  assert.deepEqual([d.w, d.d, d.h], [612, 400, 700]);
  const s = sizeOfParts(d.parts);
  assert.ok(Math.abs(s.w - 612) < 0.5 && Math.abs(s.d - 400) < 0.5 && Math.abs(s.h - 700) < 0.5, JSON.stringify(s));
  assert.ok(itemDefSchema.safeParse(d).success);
  assert.ok(d.id.startsWith("my:") && d.group === "My items");
});
test("turned and leaning parts still come out at the size asked for", () => {
  const d = parseItemReply(JSON.stringify({ ...table, parts: [{ s: "box", x: 0, y: 0, z: 300, w: 400, d: 400, h: 30, turn: 45 }, { s: "box", x: 100, y: 0, z: 0, w: 40, d: 40, h: 320, lean: 12 }, { s: "box", x: -100, y: 0, z: 0, w: 40, d: 40, h: 320, lean: -12, turn: 90 }] }), { w: 900, d: 300, h: 450 });
  const s = sizeOfParts(d.parts);
  assert.ok(Math.abs(s.w - 900) < 1 && Math.abs(s.d - 300) < 1 && Math.abs(s.h - 450) < 1, JSON.stringify(s));
});
test("off-centre and floating replies are put on the floor in the middle", () => {
  const s = sizeOfParts(parseItemReply(JSON.stringify({ ...table, parts: table.parts.map((p) => ({ ...p, x: p.x + 900, y: p.y - 300, z: p.z + 77 })) }), {}).parts);
  assert.deepEqual([s.x, s.y, s.z].map((v) => Math.abs(Math.round(v))), [0, 0, 0]);
});
test("nonsense is refused with a reason", () => {
  bad("I can't do that", /JSON/i);
  bad({ ...table, parts: [] }, /no parts/i);
  bad({ ...table, parts: Array(81).fill(table.parts[0]) }, /80/);
  bad({ ...table, parts: [{ ...table.parts[0], w: 20_001 }] }, /20/);
  bad(JSON.stringify(table).replace('"w":500', '"w":1e999').replace('"w":500,"d":400,"h":30', '"w":1e999,"d":400,"h":30'), /./);
  bad({ ...table, parts: [{ ...table.parts[0], h: 0 }] }, /./);
  bad({ ...table, parts: [{ ...table.parts[0], s: "script" }] }, /./);
});

/* A pretend provider, on this machine only. */
let provider: Server, base = "", replies: { status?: number; body: unknown }[] = [], seen: { url: string; headers: Record<string, unknown>; body: any }[] = [];
let s: Awaited<ReturnType<typeof start>>, ben: string;
const KEY = "test-key-not-real-123456";
const claude = (x: unknown, stop_reason = "end_turn") => ({ body: { content: [{ type: "thinking", thinking: "" }, { type: "text", text: typeof x === "string" ? x : JSON.stringify(x) }], stop_reason } });
before(async () => {
  provider = createServer((q, r) => { let t = ""; q.on("data", (c) => (t += c)); q.on("end", () => { seen.push({ url: q.url!, headers: q.headers, body: t ? JSON.parse(t) : null }); const a = q.method === "GET" ? { body: { data: [{ id: "model-b" }, { id: "model-a" }] } } : replies.shift() ?? { status: 500, body: {} }; r.writeHead(a.status ?? 200, { "content-type": "application/json", ...(a.status === 302 ? { location: "http://127.0.0.1:1/" } : {}) }).end(JSON.stringify(a.body)); }); });
  await new Promise<void>((r) => provider.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(provider.address() as AddressInfo).port}`;
  s = await start();
  ben = await s.addUser("ben@example.com");
});
after(() => { s.stop(); provider.close(); });
const set = (x: object = {}, cookie = s.admin) => s.call("/api/ai", { method: "PUT", cookie, json: { kind: "anthropic", baseUrl: base, model: "model-a", key: KEY, everyone: false, perHour: 20, ...x } });
const make = (cookie = s.admin, json: object = {}) => s.call("/api/ai/item", { cookie, json: { text: "A side table", ...json } });

test("only an admin connects a provider, and the key never comes back", async () => {
  assert.deepEqual((await s.call("/api/ai", { cookie: s.admin })).body.available, false);
  assert.equal((await make()).status, 400);
  assert.equal((await set({}, ben)).status, 403);
  assert.equal((await s.call("/api/ai/models", { cookie: ben, json: { kind: "anthropic", baseUrl: base, key: KEY } })).status, 403);
  const r = await set();
  assert.equal(r.status, 200, r.text);
  for (const c of [s.admin, ben]) assert.ok(!(await s.call("/api/ai", { cookie: c })).text.includes(KEY));
  assert.ok(!r.text.includes(KEY));
  assert.equal(r.body.settings.hasKey, true);
  assert.equal((await s.call("/api/ai", { cookie: ben })).body.settings, undefined);
  const row = JSON.stringify(s.db.prepare("SELECT * FROM settings").all());
  assert.ok(row.length > 10 && !row.includes(KEY), "the key is encrypted at rest");
  assert.deepEqual((await s.call("/api/ai/models", { cookie: s.admin, json: { kind: "anthropic", baseUrl: base } })).body.models, ["model-a", "model-b"]);
});
test("a saved key is never sent to a different address", async () => {
  await set();
  const other = base.replace("127.0.0.1", "localhost");
  assert.equal((await s.call("/api/ai/models", { cookie: s.admin, json: { kind: "anthropic", baseUrl: other } })).status, 400);
  assert.equal((await set({ baseUrl: other, key: undefined })).status, 400);
  assert.equal((await set({ key: undefined, model: "model-b" })).status, 200, "the same address keeps it");
});
test("makes an item, with pictures, and asks once more when a reply is wrong", async () => {
  await set(); seen = [];
  replies = [claude("Sorry, no JSON"), claude(table)];
  const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  const r = await make(s.admin, { w: 600, pictures: [{ type: "image/png", data: png }] });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.body.w, 600);
  assert.equal(seen.length, 2);
  assert.equal(seen[0].headers["x-api-key"], KEY);
  assert.equal(seen[0].body.messages[0].content.filter((p: { type: string }) => p.type === "image").length, 1);
  assert.equal(seen[0].body.temperature, undefined);
  assert.equal(seen[1].body.messages.at(-1).role, "user", "never ends on the assistant's turn");
  replies = [claude("no"), claude("still no")];
  const f = await make();
  assert.equal(f.status, 502);
  assert.match(f.body.error, /try/i);
});
test("cut off, refused, wrong key and redirects each say so", async () => {
  await set();
  replies = [claude("{", "max_tokens"), claude("{", "max_tokens")]; assert.match((await make()).body.error, /simpler|long/i);
  replies = [claude("", "refusal")]; assert.match((await make()).body.error, /declined/i);
  replies = [{ status: 401, body: { error: { message: `bad key ${KEY}` } } }]; const r = await make(); assert.match(r.body.error, /key/i); assert.ok(!r.text.includes(KEY));
  replies = [{ status: 302, body: {} }]; assert.ok((await make()).status >= 400);
});
test("the OpenAI and Gemini shapes carry pictures too", async () => {
  const pictures = [{ type: "image/jpeg", data: "/9j/4AAQ" }];
  await set({ kind: "openai" }); seen = [];
  replies = [{ body: { choices: [{ message: { content: `<think>hm {}</think>${JSON.stringify(table)}` } }] } }];
  assert.equal((await make(s.admin, { pictures })).status, 200);
  assert.equal(seen[0].headers.authorization, `Bearer ${KEY}`);
  assert.ok(JSON.stringify(seen[0].body).includes("data:image/jpeg;base64,/9j/4AAQ"));
  await set({ kind: "gemini" }); seen = [];
  replies = [{ body: { candidates: [{ content: { parts: [{ text: JSON.stringify(table) }] } }] } }];
  assert.equal((await make(s.admin, { pictures })).status, 200);
  assert.ok(seen[0].url.includes("/models/model-a:generateContent") && !seen[0].url.includes(KEY));
});
test("other people need it turned on, and everyone has an hourly limit", async () => {
  await set();
  assert.equal((await s.call("/api/ai", { cookie: ben })).body.available, false);
  assert.equal((await make(ben)).status, 403);
  await set({ everyone: true, perHour: 2 });
  replies = Array(4).fill(claude(table));
  assert.equal((await make(ben)).status, 200);
  assert.equal((await make(ben)).status, 200);
  assert.equal((await make(ben)).status, 429);
  s.tick(3_600_001);
  assert.equal((await make(ben)).status, 200);
});
test("a request with nothing in it, or too much, goes nowhere", async () => {
  await set({ perHour: 100 }); seen = [];
  assert.equal((await make(s.admin, { text: " " })).status, 400);
  assert.equal((await make(s.admin, { pictures: Array(5).fill({ type: "image/png", data: "AAAA" }) })).status, 400);
  assert.equal((await make(s.admin, { pictures: [{ type: "image/svg+xml", data: "AAAA" }] })).status, 400);
  assert.equal((await make(s.admin, { pictures: [{ type: "image/png", data: "A".repeat(7_000_004) }] })).status, 413);
  assert.equal(seen.length, 0);
});
