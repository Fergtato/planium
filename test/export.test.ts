import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { emptyPlan } from "../shared/plan.ts";
import { modelFile } from "../src/export/model.ts";
import { sheetToPdf } from "../src/export/pdf.ts";
import { drawSheet, PAPERS } from "../src/export/sheet.ts";
import { sheetToSvg } from "../src/export/svg.ts";
import { addRoom } from "../src/geometry/edit.ts";
import { STARTERS } from "../src/starters.ts";

const room = () => { const p = emptyPlan(); return { ...p, floors: [{ ...addRoom(p.floors[0], [0, 0], [3000, 2000], 100), rooms: [{ id: "r1", x: 1500, y: 1000, name: "Büro (2) \\ über" }] }] }; };
const opts = { scale: 50, paper: "auto", dims: true, items: true, names: true, look: "white", units: "mm", title: "Test" } as const;

test("at 1:50 a 3000 mm wall is 60 mm on paper", () => {
  const p = room(), s = drawSheet(p, p.floors[0].id, opts);
  const w = s.ops.flatMap((o) => (o.k === "path" && o.role === "wall" ? [Math.max(...o.pts.map((q) => q[0])) - Math.min(...o.pts.map((q) => q[0]))] : []));
  // Its faces: 3000 inside, 3200 outside. The longest wall outline spans the outside.
  assert.equal(Math.round(Math.max(...w) * 100) / 100, 64);
  assert.equal(s.paper, "A4");
});
test("the paper grows to fit, and says when nothing does", () => {
  const home = STARTERS.find((s) => /workshop/i.test(s.name) && /home/i.test(s.name))!.make(), id = home.floors[0].id;
  const a = drawSheet(home, id, opts), b = drawSheet(home, id, { ...opts, scale: 100 });
  assert.ok(PAPERS.indexOf(a.paper) >= PAPERS.indexOf(b.paper));
  assert.ok(b.fits);
  assert.equal(drawSheet(home, id, { ...opts, scale: 10 }).fits, false);
  for (const s of [a, b]) for (const o of s.ops) for (const q of o.k === "path" ? o.pts : [o.at]) assert.ok(q.every(Number.isFinite));
});
test("a real PDF, with awkward characters in names", () => {
  const p = room(), dir = mkdtempSync(join(tmpdir(), "planium-")), f = join(dir, "t.pdf");
  writeFileSync(f, sheetToPdf(drawSheet(p, p.floors[0].id, opts)));
  let info: string;
  try { info = execFileSync("pdfinfo", [f], { encoding: "utf8" }); } catch (e) { if ((e as { code?: string }).code === "ENOENT") return; throw e; }
  assert.match(info, /Pages:\s+1/);
  assert.match(info, /Page size:\s+(841\.89 x 595\.28|595\.28 x 841\.89)/);
  assert.match(execFileSync("pdftotext", [f, "-"], { encoding: "utf8" }), /Büro \(2\) \\ über/);
});
test("SVG is in millimetres and escapes names", () => {
  const p = room(), s = sheetToSvg(drawSheet({ ...p, floors: [{ ...p.floors[0], rooms: [{ id: "r1", x: 1500, y: 1000, name: "<b>&" }] }] }, p.floors[0].id, opts));
  assert.match(s, /width="\d+(\.\d+)?mm"/);
  assert.ok(s.includes("&lt;b&gt;&amp;") && !s.includes("<b>"));
});
test("GLB is in metres, y up, and faces outwards", () => {
  const p = room(), bytes = modelFile(p, "glb"), v = new DataView(bytes.buffer, bytes.byteOffset);
  assert.equal(v.getUint32(0, true), 0x46546c67);
  assert.equal(v.getUint32(8, true), bytes.length);
  const n = v.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + n)));
  const pos = json.accessors.filter((a: { min?: number[] }) => a.min) as { min: number[]; max: number[]; count: number; bufferView: number }[];
  const lo = [0, 1, 2].map((i) => Math.min(...pos.map((a) => a.min[i]))), hi = [0, 1, 2].map((i) => Math.max(...pos.map((a) => a.max[i])));
  assert.deepEqual([hi[0] - lo[0], hi[1], hi[2] - lo[2]].map((x) => Math.round(x * 1000)), [3200, 2700, 2200]);
  // The signed volume is positive when every face looks out.
  let vol = 0;
  for (const a of pos) { const o = 20 + n + 8 + json.bufferViews[a.bufferView].byteOffset, f = new Float32Array(bytes.slice(o, o + a.count * 12).buffer); for (let i = 0; i < f.length; i += 9) vol += f[i] * (f[i + 4] * f[i + 8] - f[i + 5] * f[i + 7]) + f[i + 1] * (f[i + 5] * f[i + 6] - f[i + 3] * f[i + 8]) + f[i + 2] * (f[i + 3] * f[i + 7] - f[i + 4] * f[i + 6]); }
  assert.ok(vol > 0);
});
test("STL is in millimetres, z up; OBJ in metres", () => {
  const p = room(), b = modelFile(p, "stl"), v = new DataView(b.buffer, b.byteOffset), n = v.getUint32(80, true);
  assert.equal(b.length, 84 + n * 50);
  let top = 0;
  for (let i = 0; i < n; i++) for (let j = 1; j < 4; j++) top = Math.max(top, v.getFloat32(84 + i * 50 + j * 12 + 8, true));
  assert.equal(top, 2700);
  const obj = new TextDecoder().decode(modelFile(p, "obj"));
  assert.equal(Math.max(...[...obj.matchAll(/^v \S+ (\S+)/gm)].map((m) => Number(m[1]))), 2.7);
});
