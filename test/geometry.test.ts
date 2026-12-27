import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyFloor, type Floor } from "../shared/plan.ts";
import { addRoom, fitRoom, addWall, clampOpenings, moveCorners, moveWalls, outsideWalls, removeWalls, setFaceLength, setWallLength, wallLength } from "../src/geometry/edit.ts";
import { snapItem, snapPoint } from "../src/geometry/snap.ts";
import { dist, type Pt } from "../src/geometry/vec.ts";
import { findRooms, shapes } from "../src/geometry/walls.ts";

const box = () => addRoom(emptyFloor(), [0, 0], [4000, 3000], 100);
const wallAt = (f: Floor, p: Pt) => [...shapes(f).walls.values()].find((w) => dist([(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2], p) < 5)!.wall;
const door = (f: Floor, wall: string, at: number, w = 900): Floor => ({ ...f, openings: [...f.openings, { id: `d${f.openings.length}`, wall, kind: "single", at, w, h: 2040, sill: 0 }] });
const near = (a: number, b: number, e = 0.01) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);

test("a drawn room is exactly the size asked for, inside", () => {
  const rooms = findRooms(box());
  assert.equal(rooms.length, 1);
  near(rooms[0].area / 1e6, 12);
});
test("no room without all its walls, two with a dividing wall", () => {
  const f = box();
  assert.equal(findRooms(removeWalls(f, new Set([f.walls[0].id]))).length, 0);
  const g = addWall(f, [2000, -50], [2000, 3050], 100);
  const r = findRooms(g);
  assert.equal(r.length, 2);
  near(r.reduce((s, x) => s + x.area, 0) / 1e6, 12 - 0.3);
  assert.equal(g.walls.length, 7);
});
test("deleting the dividing wall joins the split walls again", () => {
  const f = addWall(box(), [2000, -50], [2000, 3050], 100);
  const g = removeWalls(f, new Set([wallAt(f, [2000, 1500]).id]));
  assert.equal(g.walls.length, 4);
  assert.equal(g.corners.length, 4);
});
test("crossing walls join, and a wall of no length does nothing", () => {
  let f = addWall(emptyFloor(), [0, 0], [4000, 0], 100);
  f = addWall(f, [2000, -1000], [2000, 1000], 100);
  assert.equal(f.walls.length, 4);
  assert.equal(f.corners.length, 5);
  assert.equal(addWall(f, [500, 500], [500, 500], 100), f);
  assert.equal(addWall(f, [0, 0], [4000, 0], 100).walls.length, 4); // drawn again on top
});
test("mitred corners meet at the inner and outer points", () => {
  const f = box(), w = shapes(f).walls.get(wallAt(f, [2000, -50]).id)!;
  const pts = w.poly.map((p) => p.map(Math.round).join()).sort();
  assert.deepEqual(pts, ["-100,-100", "0,0", "4000,0", "4100,-100"].sort());
});
test("a door follows its wall when it's split, and goes with it when it's deleted", () => {
  let f = box();
  const top = wallAt(f, [2000, -50]);
  const a = f.corners.find((c) => c.id === top.a)!;
  const s = Math.abs(3000 - a.x);
  f = door(f, top.id, s);
  const g = addWall(f, [2000, -50], [2000, 3050], 100);
  const o = g.openings[0], w = shapes(g).walls.get(o.wall)!;
  near(w.a[0] + w.u[0] * o.at, 3000, 1);
  assert.equal(removeWalls(g, new Set([o.wall])).openings.length, 0);
});
test("shortening a wall slides, then narrows, then removes its door", () => {
  let f = addWall(emptyFloor(), [0, 0], [4000, 0], 100);
  f = door(f, f.walls[0].id, 3500);
  assert.deepEqual([1000, 600, 100].map((l) => { const o = setWallLength(f, f.walls[0].id, l).openings[0]; return o && [o.at, o.w]; }), [[550, 900], [300, 600], undefined]);
});
test("typed lengths are exact and keep corners square", () => {
  const f = box(), top = wallAt(f, [2000, -50]);
  const g = setWallLength(f, top.id, 3000);
  assert.equal(wallLength(g, g.walls.find((w) => w.id === top.id)!), 3000);
  near(findRooms(g)[0].area / 1e6, 2.9 * 3);
  const s = shapes(f).walls.get(top.id)!, inner = Math.abs(dist(...s.left) - 4000) < 1 ? 1 : -1;
  near(findRooms(setFaceLength(f, top.id, inner, 5000))[0].area / 1e6, 15);
});
test("sliding a wall stretches its neighbours", () => {
  const f = addWall(box(), [2000, -50], [2000, 3050], 100);
  const g = moveWalls(f, [wallAt(f, [975, -50]).id], [0, -1000]); // half of the split top wall
  near(findRooms(g).reduce((s, r) => s + r.area, 0) / 1e6, 4 * 3.9 + 0.1 - 0.0, 0.2);
  assert.equal(findRooms(g).length, 2);
});
test("a corner dropped on another joins it", () => {
  let f = addWall(emptyFloor(), [0, 0], [2000, 0], 100);
  f = addWall(f, [2500, 0], [2500, 2000], 100);
  const c = f.corners.find((x) => x.x === 2000)!;
  const g = moveCorners(f, new Map([[c.id, [500, 0]]]));
  assert.equal(g.corners.length, 3);
});
test("a pillar of walls inside a room takes its space out", () => {
  const f = addRoom(box(), [1500, 1000], [2300, 1800], 100);
  const r = findRooms(f).sort((a, b) => b.area - a.area);
  assert.equal(r.length, 2);
  near(r[0].area / 1e6, 12 - 1);
});
test("room names stay with their room when walls move", () => {
  let f = box();
  f = { ...f, rooms: [{ id: "n", x: 200, y: 1500, name: "Workshop" }] };
  const left = wallAt(f, [-50, 1500]);
  assert.equal(findRooms(moveWalls(f, [left.id], [1000, 0]))[0].name, "Workshop");
});
test("random scribbles never break the geometry", () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let f = emptyFloor();
  for (let i = 0; i < 60; i++) f = addWall(f, [rnd() * 8000, rnd() * 8000], [rnd() * 8000, rnd() * 8000], 50 + Math.round(rnd() * 300));
  for (const w of f.walls.slice(0, 40)) f = door(f, w.id, rnd() * 3000);
  f = clampOpenings(f);
  for (let i = 0; i < 30; i++) f = moveCorners(f, new Map([[f.corners[Math.floor(rnd() * f.corners.length)].id, [rnd() * 900 - 450, rnd() * 900 - 450]]]));
  const s = shapes(f);
  for (const w of s.walls.values()) for (const p of w.poly) assert.ok(p.every(Number.isFinite));
  for (const r of s.rooms) assert.ok(r.area > 0 && r.at.every(Number.isFinite));
  for (const o of f.openings) { const w = s.walls.get(o.wall)!; assert.ok(o.at - o.w / 2 >= w.from - 1 && o.at + o.w / 2 <= w.to + 1); }
  assert.ok(f.corners.every((c) => Number.isInteger(c.x) && Number.isInteger(c.y)));
});
test("the outside walls copy up as four clean walls", () => {
  const up = outsideWalls(addWall(box(), [2000, -50], [2000, 3050], 100));
  assert.equal(up.walls.length, 4);
  near(findRooms({ ...emptyFloor(), ...up })[0].area / 1e6, 12);
});
test("points snap to corners, walls, angles, alignment and the grid, unless free", () => {
  const f = box(), o = { tol: 80, grid: 100 };
  assert.deepEqual(snapPoint(f, [-20, -90], o).p, [-50, -50]);
  assert.equal(snapPoint(f, [1230, -20], o).p[1], -50);
  assert.deepEqual(snapPoint(emptyFloor(), [1040, 30], { ...o, from: [0, 0] }).p, [1000, 0]);
  assert.deepEqual(snapPoint(f, [4070, 6012], o).p, [4050, 6000]);
  assert.deepEqual(snapPoint(f, [4070.4, 6012], { ...o, free: true }).p, [4070, 6012]);
});
test("a cabinet turns its back to the wall and sits flush in the corner", () => {
  const f = box(), base = { w: 600, d: 600, rot: 0 };
  const top = snapItem(f, { ...base, x: 1500, y: 400 }, { tol: 80, grid: 100, back: true });
  assert.deepEqual([top.x, top.y, top.rot], [1500, 300, 0]);
  const right = snapItem(f, { ...base, x: 3650, y: 1500 }, { tol: 80, grid: 100, back: true });
  assert.deepEqual([right.x, right.rot], [3700, 90]);
  const corner = snapItem(f, { ...base, x: 330, y: 350 }, { tol: 80, grid: 100, back: true });
  assert.deepEqual([corner.x, corner.y], [300, 300]);
  const beside = snapItem(f, { ...base, x: 940, y: 320 }, { tol: 80, grid: 100, back: true, others: [{ x: 300, y: 300, w: 600, d: 600, rot: 0 }] });
  assert.equal(beside.x, 900);
});
test("a room drawn against another shares its wall, whichever line it was started from", () => {
  for (const x of [4000, 4050, 4100]) for (const t of [100, 200]) {
    const f = addRoom(box(), [4100, 0], [4100, 0].map((v, i) => v + [3000, 3000][i]) as [number, number], t), g = addRoom(box(), ...fitRoom(box(), [x, 0], [7100, 3000], 0), t);
    // Thicker walls stand proud of the thinner ones, which takes a short wall at each end to step round.
    for (const r of [f, g]) { assert.equal(r.walls.length, t === 100 ? 7 : 9); const [a, b] = findRooms(r).map((q) => q.area).sort((m, n) => m - n); assert.ok(Math.abs(a - 9e6) < 1e4, String(a)); assert.equal(b, 12e6); }
  }
});
