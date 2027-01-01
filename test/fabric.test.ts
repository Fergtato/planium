import assert from "node:assert/strict";
import test from "node:test";
import { emptyFloor, emptyPlan, type Floor, type Plan, type Stair } from "../shared/plan.ts";
import { addRoom } from "../src/geometry/edit.ts";
import { bar, ceilings, fabric, stairRails } from "../src/geometry/fabric.ts";
import { triangles } from "../src/geometry/plate.ts";
import type { Solid, V3 } from "../src/geometry/solid.ts";

const volume = (s: Solid) => s.faces.flatMap(triangles).reduce((v, [a, b, c]) => v + (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6, 0);
const stair: Stair = { id: "s", kind: "straight", x: 1000, y: 3000, rot: 0, w: 900, l: 3000 };
const two = (up: Partial<Floor> = {}): Plan => { const p = emptyPlan(), box = (f: Floor) => addRoom(f, [0, 0], [6000, 5000], 100); return { ...p, floors: [{ ...box(p.floors[0]), stairs: [stair] }, { ...box(emptyFloor("Up")), ...up }] }; };

test("the slab has the stair taken out of it, and a drawn hole too", () => {
  const p = two(), slab = (q: Plan) => fabric(q, q.floors[1]).filter((x) => x.kind === "slab").reduce((v, x) => v + volume(x.solid), 0);
  const whole = 6200 * 5200 * 300;
  assert.ok(Math.abs(slab(p) - (whole - 900 * 3000 * 300)) < whole * 0.001, `${slab(p)}`);
  const q = two({ decks: [{ id: "v", kind: "void", pts: [[3000, 1000], [5000, 1000], [5000, 3000], [3000, 3000]] }] });
  assert.ok(Math.abs(slab(p) - slab(q) - 2000 * 2000 * 300) < whole * 0.001);
});
test("a bar is a solid box whichever way it runs", () => {
  for (const b of [[1000, 0, 0], [0, 1000, 600], [-700, 300, -200], [0, 0, 900]] as V3[]) assert.ok(volume(bar([0, 0, 0], b, 40, 20)) > 0, b.join());
});
test("handrails follow every kind of stair", () => {
  for (const kind of ["straight", "l", "u", "spiral"] as const) for (const mirror of [false, true]) {
    const r = stairRails({ ...stair, kind, mirror, w: kind === "spiral" ? 1800 : 900 }, 3000), z = r.flatMap((s) => s.faces.flat().map((p) => p[2]));
    assert.ok(r.length > 10 && z.every(Number.isFinite), kind);
    assert.ok(Math.max(...z) > 3600 && Math.max(...z) < 4100, `${kind} tops out at ${Math.max(...z)}`);
    // And starts at the bottom: the first rail is a hand's height above the first step.
    assert.ok(Math.max(...r[0].faces.flat().map((p) => p[2])) < 1500, `${kind} starts at ${Math.max(...r[0].faces.flat().map((p) => p[2]))}`);
  }
});
test("a tall room's ceiling is its own, and a room under a hole has none", () => {
  const p = two(), open: Plan = { ...p, floors: [p.floors[0], { ...p.floors[1], rooms: [{ id: "r", x: 3000, y: 2500, name: "", open: true }] }] };
  assert.equal(ceilings(p, p.floors[0]).length, 1);
  assert.equal(ceilings(open, open.floors[0]).length, 0);
  assert.equal(ceilings(open, open.floors[1]).length, 1);
});
