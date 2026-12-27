import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyFloor, emptyPlan, type Opening, type Plan } from "../shared/plan.ts";
import { corners, openingSolid, pieces, raise, roofSolid, stairSolid, wallSolid } from "../src/geometry/build.ts";
import { addRoom, addWall } from "../src/geometry/edit.ts";
import { OPENINGS } from "../src/geometry/openings.ts";
import type { V3 } from "../src/geometry/solid.ts";
import { area } from "../src/geometry/vec.ts";
import { shapes } from "../src/geometry/walls.ts";
import { STARTERS } from "../src/starters.ts";

const volume = (faces: V3[][]) => faces.reduce((v, f) => { for (let i = 1; i < f.length - 1; i++) { const [a, b, c] = [f[0], f[i], f[i + 1]]; v += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; } return v; }, 0);
const near = (a: number, b: number, e = 1e-3) => assert.ok(Math.abs(a - b) <= Math.abs(b) * e + 1, `${a} is not ${b}`);
const op = (kind: Opening["kind"], o: Partial<Opening> = {}): Opening => ({ id: "o", wall: "", kind, at: 2000, w: OPENINGS[kind].w, h: OPENINGS[kind].h, sill: OPENINGS[kind].sill, ...o });

test("a 3000 mm wall is 3000 mm, and its door is a real hole", () => {
  const f = addWall(emptyFloor(), [0, 0], [3000, 0], 100), w = [...shapes(f).walls.values()][0];
  near(volume(wallSolid(w, [], 2700, corners(f)).faces), 3000 * 100 * 2700);
  const o = op("single", { wall: w.wall.id, at: 1500 });
  near(volume(wallSolid(w, [o], 2700, corners(f)).faces), 3000 * 100 * 2700 - 900 * 2050 * 100);
  const win = op("casement", { wall: w.wall.id, at: 1500 });
  near(volume(wallSolid(w, [win], 2700, corners(f)).faces), 3000 * 100 * 2700 - 1200 * 1200 * 100);
  const xs = wallSolid(w, [o], 2700, corners(f)).faces.flat().map((p) => p[0]);
  assert.equal(Math.max(...xs) - Math.min(...xs), 3000);
});
test("walls round a room fill it once", () => {
  const f = addRoom(emptyFloor(), [0, 0], [4000, 3000], 100), t = corners(f);
  near([...shapes(f).walls.values()].reduce((v, w) => v + volume(wallSolid(w, [], 2500, t).faces), 0), (4200 * 3200 - 4000 * 3000) * 2500);
});
test("every door and window is solid the right way out", () => {
  const f = addWall(emptyFloor(), [0, 0], [9000, 0], 200), w = [...shapes(f).walls.values()][0];
  for (const k of Object.keys(OPENINGS) as Opening["kind"][]) for (const flip of [false, true]) for (const hinge of [false, true]) {
    const { body, glass } = openingSolid(w, op(k, { at: 4500, flip, hinge }));
    if (k !== "opening") assert.ok(volume(body.faces) > 0, k);
    assert.ok(volume(glass.faces) >= 0, `${k} glass`);
    assert.ok([...body.faces, ...glass.faces].flat(2).every(Number.isFinite));
  }
});
test("stairs and roofs are solid, and a roof covers its rectangle", () => {
  for (const kind of ["straight", "l", "u", "spiral"] as const) assert.ok(volume(stairSolid({ id: "s", kind, x: 0, y: 0, rot: 30, w: 1800, l: 3000 }, 3000).faces) > 0);
  for (const kind of ["flat", "shed", "gable", "hip"] as const) for (const rot of [0, 90]) {
    const { cover, ends } = roofSolid({ id: "r", floor: "f", kind, x: 500, y: 0, w: 6000, d: 9000, rot, pitch: 30, overhang: 300 });
    near(volume(cover.faces), 6600 * 9600 * 180, 0.01);
    assert.ok(volume(ends.faces) >= 0);
  }
  near(volume(raise([[0, 0], [0, 10], [10, 10], [10, 0]], 0, 10).faces), 1000);
});
test("the whole starter plan builds, at true size", () => {
  const p: Plan = STARTERS[2].make(), all = pieces(p, { roofs: true });
  assert.ok(all.length > 60);
  for (const x of all) { assert.ok(x.faces.flat(2).every(Number.isFinite), x.name); assert.ok(volume(x.faces) > 0, x.name); }
  const xs = all.filter((x) => x.name === "Wall").flatMap((x) => x.faces.flat()).map((q) => q[0]);
  assert.equal(Math.round(Math.max(...xs) - Math.min(...xs)), 20600);
  assert.ok(Math.abs(area(shapes(p.floors[0]).outer[0])) > 1);
  assert.deepEqual(pieces(emptyPlan()), []);
});
