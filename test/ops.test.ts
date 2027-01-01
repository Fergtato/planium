import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyFloor, emptyPlan, planSchema, type Plan } from "../shared/plan.ts";
import { lookUp } from "../src/catalogue/index.ts";
import { dragHandle } from "../src/editor/handles.ts";
import { addItem, addMezzanine, alignSel, copySel, hit, hostOf, moveSel, nameRoom, newItem, onFloor, pasteClip, rackSlots, removeFloor, removeSel, setRoom, turnSel, zOf } from "../src/editor/ops.ts";
import { addRoom } from "../src/geometry/edit.ts";
import { add, dist, turn } from "../src/geometry/vec.ts";
import { findRooms, shapes } from "../src/geometry/walls.ts";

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
test("things go up and down with the floor under them", () => {
  let p = emptyPlan();
  p = { ...p, floors: [addRoom(p.floors[0], [0, 0], [6000, 4000], 100)] };
  const key = shapes(F(p)).rooms[0].key, d = lookUp(null, "desk-1200")!, top = lookUp(null, "monitor-27")!;
  p = addItem(p, F(p).id, d, newItem(d, 3000, 2000));
  p = addItem(p, F(p).id, top, newItem(top, 3000, 2000));
  const [a, b] = F(p).items.map((i) => zOf(p, i));
  let q = setRoom(p, F(p).id, key, { level: -600 });
  assert.deepEqual(F(q).items.map((i) => zOf(q, i)), [a - 600, b - 600]);
  assert.deepEqual(F(setRoom(q, F(q).id, shapes(F(q)).rooms[0].key, { level: 0 })).items.map((i) => zOf(q, i)), [a, b]);
  // Out of the sunken room: back at ground level, its monitor with it.
  q = moveSel(q, F(q).id, [{ kind: "item", id: F(q).items[0].id }], [9000, 0], { settle: true });
  assert.deepEqual(F(q).items.map((i) => zOf(q, i)), [a, b]);
  assert.equal(F(addItem(setRoom(p, F(p).id, key, { level: 300 }), F(p).id, d, newItem(d, 1000, 1000))).items[2].z, 300);
});
test("a room with nothing special about it isn't kept", () => {
  let p = emptyPlan();
  p = { ...p, floors: [addRoom(p.floors[0], [0, 0], [6000, 4000], 100)] };
  const key = shapes(F(p)).rooms[0].key;
  p = setRoom(p, F(p).id, key, { finish: "wood", name: "Hall" });
  assert.deepEqual([F(p).rooms.length, F(p).rooms[0].finish], [1, "wood"]);
  p = nameRoom(p, F(p).id, key, "");
  assert.equal(F(p).rooms.length, 1, "the floor finish stays without the name");
  assert.equal(F(setRoom(p, F(p).id, key, { finish: undefined })).rooms.length, 0);
});
test("a mezzanine goes in over its own floor, and goes with it", () => {
  const p = emptyPlan(), two: Plan = { ...p, floors: [{ ...p.floors[0], height: 5000 }, emptyFloor("Up")] }, { plan: m, id } = addMezzanine(two, two.floors[0].id, [[0, 0], [1000, 0], [1000, 1000]]);
  assert.deepEqual(m.floors.map((f) => f.name), ["Ground floor", "Mezzanine", "Up"]);
  assert.ok(planSchema.safeParse(m).success);
  assert.equal(removeFloor(m, id).floors.length, 2);
  assert.equal(removeFloor(m, m.floors[2].id).floors.length, 2);
  assert.equal(removeFloor(m, m.floors[0].id).floors.length, 1);
  const only: Plan = { ...m, floors: m.floors.slice(0, 2) };
  assert.equal(removeFloor(only, only.floors[0].id), only, "never the last floor");
});
test("dragging a side of an item leaves the other side where it was", () => {
  const d = lookUp(null, "desk-1200")!;
  for (const rot of [0, 90, 30]) {
    const p = put(emptyPlan(), "desk-1200", 1000, 1000, rot), i = F(p).items[0], u = turn([1, 0], rot), q = dragHandle(p, F(p).id, { kind: "item", id: i.id }, "e", add([1000, 1000], u, d.w / 2 + 300), { tol: 0, grid: 10, free: true, below: null }).plan, j = F(q).items[0];
    assert.equal(j.w, d.w + 300);
    const far = (x: typeof i) => add([x.x, x.y], u, -x.w / 2);
    assert.ok(dist(far(i), far(j)) < 2);
  }
});
