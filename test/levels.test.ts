import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyFloor, type Roof, type Stair } from "../shared/plan.ts";
import { outerDims, roomDims } from "../src/geometry/dims.ts";
import { addRoom, addWall } from "../src/geometry/edit.ts";
import { compass, roofFaces, roofHeightAt, roofRise, slopeAt } from "../src/geometry/roof.ts";
import { openingArt, OPENINGS } from "../src/geometry/openings.ts";
import { risers, stairOpening, stairSteps } from "../src/geometry/stairs.ts";
import { area, bounds, inside } from "../src/geometry/vec.ts";
import { findRooms, shapes } from "../src/geometry/walls.ts";

const stair = (kind: Stair["kind"], o: Partial<Stair> = {}): Stair => ({ id: "s", kind, x: 1000, y: 2000, rot: 0, w: kind === "spiral" ? 1800 : 900, l: 3000, ...o });
const roof = (kind: Roof["kind"], o: Partial<Roof> = {}): Roof => ({ id: "r", floor: "f", kind, x: 0, y: 0, w: 6000, d: 9000, rot: 0, pitch: 30, overhang: 300, ...o });
const near = (a: number, b: number, e = 0.6) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);

test("steps are equal and never over 190 mm", () => {
  assert.deepEqual(risers(2700), { n: 15, r: 180 });
  for (let r = 1500; r < 5000; r += 37) assert.ok(risers(r).r <= 190);
  for (const kind of ["straight", "l", "u", "spiral"] as const) {
    const s = stairSteps(stair(kind), 3000);
    near(s.at(-1)!.top, 3000);
    const b = bounds(stairOpening(stair(kind)))!;
    for (const p of s.flatMap((x) => x.poly)) assert.ok(p[0] > b[0] - 1 && p[0] < b[0] + b[2] + 1 && p[1] > b[1] - 1 && p[1] < b[1] + b[3] + 1);
  }
});
test("roofs rise by their pitch and report what lies on them", () => {
  near(roofRise(roof("gable")), 1732);
  near(roofHeightAt(roof("gable"), 0, 0), 1732);
  near(roofHeightAt(roof("gable"), 3000, 0), 0);
  near(roofHeightAt(roof("shed", { rot: 90 }), 4500, 0), 9000 * Math.tan(Math.PI / 6), 1);
  assert.equal(slopeAt(roof("gable"), 1500, 100).tilt, 30);
  assert.equal(compass(slopeAt(roof("gable"), 1500, 100).faces), "east");
  assert.equal(compass(slopeAt(roof("shed"), 0, 0).faces), "south");
  assert.equal(compass(slopeAt(roof("shed", { rot: 90 }), 0, 0).faces), "west");
  // Seen from above the faces tile the whole roof, whichever way the ridge runs.
  for (const kind of ["flat", "shed", "gable", "hip"] as const) for (const [w, d] of [[6000, 9000], [9000, 6000], [7000, 7000]]) {
    const f = roofFaces(roof(kind, { w, d }));
    near(f.reduce((s, x) => s + area(x.map(([a, b]) => [a, b])), 0), (w + 600) * (d + 600), 5);
  }
});
test("dimensions are what a tape would read", () => {
  let f = addRoom(emptyFloor(), [0, 0], [4000, 3000], 100);
  f = addWall(f, [2000, -50], [2000, 3050], 100);
  assert.deepEqual(outerDims(f).map((d) => Math.round(d.len)).sort(), [3200, 3200, 4200, 4200]);
  const room = findRooms(f)[0], d = roomDims(f, room.key);
  assert.deepEqual(d.map((x) => Math.round(x.len)).sort(), [1950, 1950, 3000, 3000]);
  assert.ok(d.every((x) => x.wall));
  for (const x of d) assert.ok(inside([(x.a[0] + x.b[0]) / 2 + x.out[0] * 50, (x.a[1] + x.b[1]) / 2 + x.out[1] * 50], room.poly));
});
test("every kind of door and window draws", () => {
  const f = addWall(emptyFloor(), [0, 0], [6000, 0], 100), w = [...shapes(f).walls.values()][0];
  for (const k of Object.keys(OPENINGS) as (keyof typeof OPENINGS)[]) for (const flip of [false, true]) for (const hinge of [false, true]) {
    const a = openingArt(w, { kind: k, at: 3000, w: OPENINGS[k].w, h: OPENINGS[k].h, flip, hinge });
    near(Math.abs(area(a.cut)), OPENINGS[k].w * 100, 1);
    assert.ok(a.lines.flatMap((l) => l.pts.flat()).every(Number.isFinite), k);
  }
});
