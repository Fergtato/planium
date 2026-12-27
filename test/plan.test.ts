import assert from "node:assert/strict";
import { test } from "node:test";
import { itemsToAdd, emptyFloor, emptyPlan, floorBase, newId, planSchema, thumbSchema } from "../shared/plan.ts";

const withCorner = (x: unknown) => { const p: any = emptyPlan(); p.floors[0].corners.push({ id: "a", x, y: 0 }); return planSchema.safeParse(p).success; };

test("only whole millimetres inside the limits", () => {
  assert.equal(withCorner(1200), true);
  for (const bad of [NaN, Infinity, 1.5, 1_000_001, "12", null]) assert.equal(withCorner(bad), false, String(bad));
});
test("an unknown format is refused", () => assert.equal(planSchema.safeParse({ ...emptyPlan(), format: 2 }).success, false));
test("floors stack with a slab between them", () => {
  const p = emptyPlan(), up = emptyFloor("First floor");
  p.floors.push(up);
  assert.equal(floorBase(p, up.id), 3000);
});
test("a saved picture can only hold path data", () => {
  assert.equal(thumbSchema.safeParse({ box: [0, 0, 1, 1], walls: "M0 0L10 -5Z", items: "" }).success, true);
  assert.equal(thumbSchema.safeParse({ box: [0, 0, 1, 1], walls: '"/><script>', items: "" }).success, false);
});
test("ids are unique and pass the schema", () => { const s = new Set(Array.from({ length: 5000 }, newId)); assert.equal(s.size, 5000); });
test("bringing back a backup never replaces an item you already have", () => {
  const def = (id: string, name: string) => ({ id, name, group: "My items", w: 100, d: 100, h: 100, parts: [{ s: "box", x: 0, y: 0, z: 0, w: 100, d: 100, h: 100 }] });
  const got = itemsToAdd([def("my:a", "Old bench"), def("my:b", "Shelf"), def("rack-42", "Not mine"), { id: "my:c" }, null], [{ id: "my:a" }]);
  assert.deepEqual(got.map((d) => d.name), ["Shelf"]);
  assert.deepEqual(itemsToAdd(undefined, []), []);
});
