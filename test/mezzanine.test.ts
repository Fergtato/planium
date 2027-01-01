import assert from "node:assert/strict";
import test from "node:test";
import { emptyFloor, emptyPlan, floorBase, planSchema, type Floor, type Plan, type Stair } from "../shared/plan.ts";
import { addRoom } from "../src/geometry/edit.ts";
import { ceilingAt, floored, groundAt, holeIn, railRuns, stairRise, stairsInto, voids, wallSpan } from "../src/geometry/levels.ts";
import { area, dist, inside, rect } from "../src/geometry/vec.ts";
import { shapes } from "../src/geometry/walls.ts";

const stair = (o: Partial<Stair> = {}): Stair => ({ id: "s", kind: "straight", x: 1000, y: 3000, rot: 0, w: 900, l: 3000, ...o });
const box = (f: Floor, w = 8000, d = 6000) => addRoom(f, [0, 0], [w, d], 100);
/** A tall hall with a mezzanine in it and a floor above. */
function hall(): Plan {
  const p = emptyPlan(), g = { ...box(p.floors[0]), height: 5400, stairs: [stair()] };
  const m: Floor = { ...emptyFloor("Mezzanine"), mezz: 2600, height: 2800, decks: [{ id: "d", kind: "deck", pts: [[0, 0], [4000, 0], [4000, 6000], [0, 6000]], rail: "steel" }] };
  return { ...p, floors: [g, m, box(emptyFloor("First floor"))] };
}

test("a mezzanine sits inside its floor and lifts nothing above it", () => {
  const p = hall(), [g, m, up] = p.floors;
  assert.ok(planSchema.safeParse(p).success);
  assert.equal(floorBase(p, g.id), 0);
  assert.equal(floorBase(p, m.id), 2600);
  assert.equal(floorBase(p, up.id), 5700);
  assert.equal(stairRise(p, g, g.stairs[0]), 5700, "a stair goes to the next whole floor unless it's told");
  assert.equal(stairRise(p, g, stair({ to: m.id })), 2600);
  assert.equal(stairRise(p, m, stair()), 3100, "from the mezzanine it goes the rest of the way");
  assert.equal(stairRise(p, g, stair({ rise: 900 })), 900);
  assert.equal(stairRise(p, g, stair({ to: "gone" })), 5700);
});
test("stairs make a hole in every level they pass, and stop where they arrive", () => {
  const p = hall(), [g, m, up] = p.floors;
  assert.deepEqual(stairsInto(p, m).map((x) => x.arrives), [false]);
  assert.deepEqual(stairsInto(p, up).map((x) => x.arrives), [true]);
  const q: Plan = { ...p, floors: [{ ...g, stairs: [stair({ to: m.id })] }, m, up] };
  assert.equal(stairsInto(q, up).length, 0);
  assert.equal(floored(q, m, [1000, 3000]), false);
  assert.equal(floored(q, m, [3000, 3000]), true);
  assert.equal(floored(q, m, [6000, 3000]), false, "past the edge of the platform");
  assert.equal(floored(q, up, [6000, 3000]), true);
});
test("a room's own level and ceiling move its walls, and nothing else's", () => {
  let f = box(emptyFloor(), 4000, 3000);
  f = addRoom(f, [4100, 0], [8000, 3000], 100);
  const [a, b] = shapes(f).rooms.sort((x, y) => x.at[0] - y.at[0]);
  f = { ...f, rooms: [{ id: "a", x: Math.round(a.at[0]), y: Math.round(a.at[1]), name: "", level: -400, ceiling: 4000 }] };
  assert.equal(groundAt(f, a.at), -400);
  assert.equal(groundAt(f, b.at), 0);
  assert.equal(ceilingAt(f, a.at), 3600);
  const shared = [...shapes(f).walls.values()].find((w) => shapes(f).rooms.filter((r) => r.walls.includes(w.wall.id)).length === 2)!, far = [...shapes(f).walls.values()].find((w) => w.a[0] > 8000 && w.b[0] > 8000)!;
  assert.deepEqual(wallSpan(f, shared), { foot: -400, h: 3600 });
  assert.deepEqual(wallSpan(f, far), { foot: 0, h: 2700 });
});
test("a low platform raises what stands on it", () => {
  const f: Floor = { ...box(emptyFloor()), decks: [{ id: "d", kind: "deck", z: 300, pts: [[0, 0], [2000, 0], [2000, 2000], [0, 2000]] }] };
  assert.equal(groundAt(f, [1000, 1000]), 300);
  assert.equal(groundAt(f, [3000, 1000]), 0);
});
test("a room that's open to below has no floor", () => {
  const p = emptyPlan(), up = box(emptyFloor("Up")), r = shapes(up).rooms[0];
  const q: Plan = { ...p, floors: [box(p.floors[0]), { ...up, rooms: [{ id: "r", x: Math.round(r.at[0]), y: Math.round(r.at[1]), name: "", open: true }] }] };
  assert.equal(voids(q, q.floors[1]).length, 1);
  assert.equal(floored(q, q.floors[1], r.at), false);
});
test("a hole is cut to the floor it's in", () => {
  const out = rect(0, 0, 4000, 4000), all = holeIn(out, rect(0, 0, 1000, 1000))!, half = holeIn(out, rect(2000, 0, 2000, 1000))!, edge = holeIn(out, out)!;
  assert.equal(Math.abs(area(all)), 1e6);
  assert.ok(Math.abs(Math.abs(area(half)) - 1e6) < 1e4);
  assert.ok(half.every((p) => inside(p, out)));
  assert.ok(edge.every((p) => inside(p, out)) && Math.abs(area(edge)) > 15.9e6);
  assert.equal(holeIn(out, rect(9000, 0, 1000, 1000)), null);
});
test("a railing runs along the open edge only, and leaves the stair a way through", () => {
  const p = hall(), [g, m, up] = p.floors, len = (q: Plan) => railRuns(q, q.floors[1], q.floors[1].decks![0]).reduce((n, [a, b]) => n + dist(a, b), 0);
  const bare: Plan = { ...p, floors: [{ ...g, stairs: [] }, m, up] };
  assert.ok(Math.abs(len(bare) - 5750) < 150, `${len(bare)}`);
  // A stair that lands on the long open side.
  const gate: Plan = { ...p, floors: [{ ...g, stairs: [stair({ to: m.id, rot: 270, x: 5500, y: 3000 })] }, m, up] };
  assert.ok(len(gate) < len(bare) - 800 && len(gate) > len(bare) - 1200, `${len(gate)}`);
});
