import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyPlan, type Plan } from "../shared/plan.ts";
import { lookUp } from "../src/catalogue/index.ts";
import { addItem, alignSel, copySel, hit, hostOf, moveSel, nameRoom, newItem, onFloor, pasteClip, rackSlots, removeSel, turnSel, zOf } from "../src/editor/ops.ts";
import { addRoom } from "../src/geometry/edit.ts";
import { findRooms } from "../src/geometry/walls.ts";

const put = (p: Plan, id: string, x: number, y: number, rot = 0): Plan => { const d = lookUp(null, id)!; return addItem(p, p.floors[0].id, d, newItem(d, x, y, rot)); };
const F = (p: Plan) => p.floors[0];
const sel = (p: Plan, n: number) => [{ kind: "item" as const, id: F(p).items[n].id }];

test("rack gear takes the next free slot, moves with its rack, and stays put when the rack goes", () => {
  let p = put(emptyPlan(), "rack-12u", 1000, 1000);
  for (let i = 0; i < 4; i++) p = put(p, "server-4u", 1010, 1000);
  const [rack, a, b, c, extra] = F(p).items;
  assert.deepEqual(rackSlots(p, F(p), rack).map((s) => [s.from, s.to]), [[0, 4], [4, 8], [8, 12]]);
  assert.equal(hostOf(p, F(p), a)?.id, rack.id);
  assert.ok(zOf(p, b) > zOf(p, a) && zOf(p, c) > zOf(p, b));
  assert.equal(zOf(p, extra), 720); // full, so it sits on top
  const m = moveSel(p, F(p).id, sel(p, 0), [500, 0], { settle: true });
  assert.equal(F(m).items[1].x - a.x, 500);
  assert.equal(zOf(m, F(m).items[2]), zOf(p, b));
  const gone = removeSel(p, F(p).id, sel(p, 0));
  assert.ok(F(gone).items.every((i) => zOf(gone, i) === 0));
});
test("a monitor lands on the desk and travels with it", () => {
  let p = put(put(emptyPlan(), "desk-stand-1600", 0, 0), "monitor-27", 0, -100);
  assert.equal(zOf(p, F(p).items[1]), 740);
  p = turnSel(p, F(p).id, sel(p, 0), 90);
  assert.deepEqual([F(p).items[1].x, F(p).items[1].y, F(p).items[1].rot], [100, 0, 90]);
  for (let i = 0; i < 3; i++) p = turnSel(p, F(p).id, sel(p, 0), 90);
  assert.deepEqual([F(p).items[1].x, F(p).items[1].y, F(p).items[1].rot], [0, -100, 0]);
});
test("solar panels lie on the roof under them", () => {
  let p: Plan = { ...emptyPlan() };
  p = { ...p, roofs: [{ id: "r", floor: F(p).id, kind: "gable", x: 0, y: 0, w: 8000, d: 10000, rot: 0, pitch: 35, overhang: 300 }] };
  p = put(p, "solar-440", 2000, 0);
  assert.equal(F(p).items[0].roof, "r");
  assert.equal(F(p).items[0].rot, 270); // its back is up the slope
  assert.equal(F(removeSel(p, F(p).id, [{ kind: "roof", id: "r" }])).items.length, 0);
});
test("copies are new things and keep their arrangement", () => {
  const p = put(put(emptyPlan(), "bench-2000", 0, 0), "vice", 500, 0), c = copySel(p, F(p).id, sel(p, 0))!;
  const { plan, sel: s } = pasteClip(p, F(p).id, c, [0, 3000]);
  assert.equal(F(plan).items.length, 4);
  assert.equal(s.length, 2);
  assert.equal(new Set(F(plan).items.map((i) => i.id)).size, 4);
  assert.equal(zOf(plan, F(plan).items[3]), 900);
});
test("small things are picked before what they stand on, and locked things don't move or go", () => {
  let p = put(put(emptyPlan(), "rug", 0, 0), "coffee-table", 0, 0);
  assert.equal(hit(p, F(p), [0, 0], 10)?.id, F(p).items[1].id);
  assert.equal(hit(p, F(p), [1100, 800], 10)?.id, F(p).items[0].id);
  p = onFloor(p, F(p).id, (f) => ({ ...f, items: f.items.map((i) => ({ ...i, locked: true })) }));
  assert.equal(F(moveSel(p, F(p).id, sel(p, 0), [100, 0])).items[0].x, 0);
  assert.equal(F(removeSel(p, F(p).id, sel(p, 0))).items.length, 2);
});
test("aligning and spacing", () => {
  let p = put(put(put(emptyPlan(), "stool", 0, 0), "stool", 1000, 50), "stool", 5000, 90);
  const all = F(p).items.map((i) => ({ kind: "item" as const, id: i.id }));
  p = alignSel(alignSel(p, F(p).id, all, "across"), F(p).id, all, "top");
  assert.deepEqual(F(p).items.map((i) => [i.x, i.y]), [[0, 0], [2500, 0], [5000, 0]]);
});
test("a room keeps its name when its walls move", () => {
  let p = onFloor(emptyPlan(), "", (f) => addRoom(f, [0, 0], [4000, 3000], 100));
  p = nameRoom(p, F(p).id, findRooms(F(p))[0].key, "Workshop");
  assert.equal(findRooms(F(p))[0].name, "Workshop");
  for (const w of F(p).walls) assert.equal(findRooms(F(moveSel(p, F(p).id, [{ kind: "wall", id: w.id }], [900, 900])))[0]?.name, "Workshop");
});
