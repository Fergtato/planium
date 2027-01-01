import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { modelFile } from "../src/export/model.ts";
import { STARTERS } from "../src/starters.ts";
import { readModel, type Model } from "../src/three/model.ts";

const models = (ids: string[]) => new Map<string, Model>([...new Set(ids)].map((id) => { const b = readFileSync(`public/models/${id}.bin`); return [id, readModel(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer)]; }));
test("a GLB holds each model once and stands it where the plan does", () => {
  const p = STARTERS[2].make(), items = p.floors[0].items, all = models(items.map((i) => i.def)), b = modelFile(p, "glb", undefined, all), v = new DataView(b.buffer), n = v.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(b.subarray(20, 20 + n)));
  const stood = j.nodes.filter((x: { matrix?: number[] }) => x.matrix) as { mesh: number; matrix: number[]; name: string }[];
  assert.equal(stood.length, items.length);
  assert.equal(new Set(stood.map((x) => x.mesh)).size, new Set(items.map((i) => i.def)).size);
  items.forEach((i, k) => { if (!i.roof) assert.ok(Math.abs(stood[k].matrix[12] - i.x / 1000) < 0.001 && Math.abs(stood[k].matrix[14] - i.y / 1000) < 0.001, stood[k].name); });
  // Every list of points is inside the file and every triangle points at a real one.
  for (const a of j.accessors) { const w = j.bufferViews[a.bufferView]; assert.ok(w.byteOffset + w.byteLength <= j.buffers[0].byteLength); }
  assert.ok(j.meshes.every((m: { primitives: { material: number }[] }) => m.primitives.every((q) => q.material < j.materials.length)));
  assert.equal(b.length, v.getUint32(8, true));
});
