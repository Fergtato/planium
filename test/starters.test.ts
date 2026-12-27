import assert from "node:assert/strict";
import { test } from "node:test";
import { planSchema } from "../shared/plan.ts";
import { hostOf, itemPoly } from "../src/editor/ops.ts";
import { inside } from "../src/geometry/vec.ts";
import { findRooms, shapes } from "../src/geometry/walls.ts";
import { STARTERS } from "../src/starters.ts";
import { thumbOf } from "../src/thumb.ts";
import { defOf } from "../src/catalogue/index.ts";

test("starter plans are valid, and nothing in them stands in a wall", () => {
  for (const s of STARTERS) {
    const p = s.make(), f = p.floors[0];
    assert.ok(planSchema.safeParse(p).success, s.id);
    if (s.id !== "empty") assert.ok(thumbOf(p)!.walls.length > 100);
    const bad: string[] = [];
    for (const i of f.items) {
      if (i.roof) continue;
      const poly = itemPoly(p, i), pts = poly.flatMap((a, k) => { const b = poly[(k + 1) % 4]; return [0.02, 0.25, 0.5, 0.75].map((t): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); });
      for (const w of shapes(f).walls.values()) if (pts.some((q) => { const x = Math.abs((q[0] - w.a[0]) * w.n[0] + (q[1] - w.a[1]) * w.n[1]); return x < w.wall.t / 2 - 2 && inside(q, w.poly); })) bad.push(`${i.def} in a wall`);
      if (defOf(p, i).units && !hostOf(p, f, i)) bad.push(`${i.def} has no rack`);
      for (const j of f.items) if (j.id > i.id && !j.roof && (i.z ?? 0) === (j.z ?? 0) && i.def !== "rug" && j.def !== "rug" && (pts.some((q) => inside(q, itemPoly(p, j))))) bad.push(`${i.def} (${i.x},${i.y}) overlaps ${j.def} (${j.x},${j.y})`);
    }
    assert.deepEqual(bad, [], s.id);
  }
  assert.equal(findRooms(STARTERS[2].make().floors[0]).filter((r) => r.name).length, 8);
});
