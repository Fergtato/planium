import assert from "node:assert/strict";
import test from "node:test";
import { emptyFloor, type Opening } from "../shared/plan.ts";
import { addWall } from "../src/geometry/edit.ts";
import { joinery, opens } from "../src/geometry/joinery.ts";
import { OPENINGS } from "../src/geometry/openings.ts";
import { shapes } from "../src/geometry/walls.ts";

const f = addWall(emptyFloor(), [0, 0], [9000, 0], 200), w = [...shapes(f).walls.values()][0];
const op = (kind: Opening["kind"], more: Partial<Opening> = {}): Opening => ({ id: "o", wall: w.wall.id, kind, at: 4500, w: OPENINGS[kind].w, h: OPENINGS[kind].h, sill: OPENINGS[kind].sill, ...more });
const reach = (o: Opening, open: number) => { const pts = joinery(w, o, 2700).leaves.flatMap((l) => l.parts.flatMap((p) => p.solid.faces.flat().map(l.at(open)))); return [0, 1, 2].map((k) => [Math.min(...pts.map((p) => p[k])), Math.max(...pts.map((p) => p[k]))]); };

test("shut is exactly where it was made, and every leaf that opens goes somewhere", () => {
  for (const kind of Object.keys(OPENINGS) as Opening["kind"][]) for (const flip of [false, true]) for (const hinge of [false, true]) {
    const j = joinery(w, op(kind, { flip, hinge }));
    assert.equal(j.leaves.length > 0, opens(kind), kind);
    for (const l of j.leaves) {
      const p = l.parts[0].solid.faces[0][0], same = l.at(0)(p), gone = l.parts.flatMap((x) => x.solid.faces.flat()).some((q) => { const r = l.at(1)(q); return Math.hypot(r[0] - q[0], r[1] - q[1], r[2] - q[2]) > 100; });
      assert.ok(Math.hypot(same[0] - p[0], same[1] - p[1], same[2] - p[2]) < 1e-6, kind);
      assert.ok(gone, `${kind} doesn't move`);
    }
  }
});
test("a door swings to the side it's drawn on", () => {
  const [, y] = reach(op("single"), 1), [, z] = reach(op("single", { flip: true }), 1);
  assert.ok(Math.max(Math.abs(y[0]), Math.abs(y[1])) > 800);
  assert.ok(y[1] * z[1] < 0 || y[0] * z[0] < 0, "flipping it opens it the other way");
});
test("a garage door ends up flat under the ceiling, clear of the way in", () => {
  const [, y, z] = reach(op("garage"), 1);
  assert.ok(z[0] > 2150, `lowest point ${z[0]}`);
  assert.ok(z[1] < 2700, `highest point ${z[1]}`);
  assert.ok(Math.max(Math.abs(y[0]), Math.abs(y[1])) > 1800);
});
test("bifold doors fold up at one end", () => {
  const [x] = reach(op("bifold"), 1);
  assert.ok(x[1] - x[0] < 1000, `${x[1] - x[0]} wide when folded`);
});
