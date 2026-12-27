import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, Color, Vector3, type BufferGeometry } from "three";
import { emptyFloor, emptyPlan, newId, type Item, type Plan } from "../shared/plan.ts";
import { CATALOGUE } from "../src/catalogue/index.ts";
import { corners, wallSolid } from "../src/geometry/build.ts";
import { addWall } from "../src/geometry/edit.ts";
import { shapes } from "../src/geometry/walls.ts";
import { hatch, itemGeometry, itemMatrix, Pile, plate, triangles, type Palette } from "../src/three/geo.ts";

const c = new Color(1, 1, 1), palette = new Proxy({}, { get: () => c }) as Palette;
const volume = (g: BufferGeometry) => { const p = g.getAttribute("position"), v = [0, 1, 2].map(() => new Vector3()); let s = 0; for (let i = 0; i < p.count; i += 3) { v.forEach((q, k) => q.fromBufferAttribute(p, i + k)); s += v[0].dot(v[1].clone().cross(v[2])) / 6; } return s; };
const size = (g: BufferGeometry) => { g.computeBoundingBox(); return (g.boundingBox as Box3).getSize(new Vector3()); };

test("a 3000 mm wall is 3 m long in 3D, and faces outwards", () => {
  const f = addWall(emptyFloor(), [0, 0], [3000, 0], 100), w = [...shapes(f).walls.values()][0], g = new Pile().faces(wallSolid(w, [], 2700, corners(f)).faces, c).mesh(), s = size(g);
  assert.deepEqual([s.x, s.y, s.z].map((n) => Math.round(n * 1000)), [3000, 2700, 100]);
  assert.ok(Math.abs(volume(g) - 3 * 2.7 * 0.1) < 1e-6);
});
test("every library item builds, faces outwards and has no broken points", () => {
  for (const d of CATALOGUE) for (const shaded of [false, true]) {
    const g = itemGeometry(d, palette, true, shaded);
    for (const x of [g.body, g.glass, g.lines]) if (x) { const a = x.getAttribute("position").array; for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) assert.fail(d.id); }
    if (g.body) assert.ok(volume(g.body) > 0, d.id);
  }
});
test("a concave face is filled exactly once", () => {
  const L: [number, number, number][] = [[0, 0, 0], [3, 0, 0], [3, 1, 0], [1, 1, 0], [1, 3, 0], [0, 3, 0]];
  const up = triangles(L).reduce((s, [a, b, d]) => s + ((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])) / 2, 0);
  assert.equal(up, 5);
});
test("a plate loses exactly its hole", () => {
  const g = new Pile().faces(plate([[0, 0], [4000, 0], [4000, 3000], [0, 3000]], [[[1000, 1000], [2000, 1000], [2000, 2000], [1000, 2000]]], -300, 0), c).mesh();
  assert.ok(Math.abs(volume(g) - (12 - 1) * 0.3) < 1e-6);
});
test("an item's matrix puts it where the plan says, turned, sized and mirrored", () => {
  const d = CATALOGUE.find((x) => x.id === "workbench-1500") ?? CATALOGUE[0], i: Item = { id: newId(), def: d.id, x: 1000, y: 2000, rot: 90, w: d.w * 2, d: d.d, h: d.h };
  const p: Plan = emptyPlan(), f = p.floors[0], at = new Vector3(d.w / 2000, 0, 0).applyMatrix4(itemMatrix(p, f, i, d));
  assert.deepEqual([at.x, at.y, at.z].map((n) => Math.round(n * 1000)), [1000, 0, 2000 + d.w]);
  assert.ok(itemMatrix(p, f, { ...i, mirror: true }, d).determinant() < 0);
});
test("boards stay inside their outline", () => {
  const h = hatch([[0, 0], [1000, 0], [1000, 500], [0, 500]], 100, false);
  assert.equal(h.length, 4);
  assert.ok(h.every(([a, b]) => a[0] === 0 && b[0] === 1000));
});
