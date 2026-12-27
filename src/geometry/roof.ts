import type { Roof } from "../../shared/plan.ts";
import type { V3 } from "./solid.ts";
import { add, mod, sub, turn, type Pt } from "./vec.ts";

/*
 * Roofs. Heights are above the eaves, where the roof meets the wall tops.
 * A single slope rises towards the back (-y); a gable's ridge runs front to
 * back; a hip's runs along its longer side.
 */
const tan = (r: Roof) => (r.kind === "flat" ? 0 : Math.tan((r.pitch * Math.PI) / 180));
export const ROOF_THICK = 180;

const localZ = (r: Roof, x: number, y: number) => {
  const t = tan(r);
  if (r.kind === "shed") return (r.d / 2 - y) * t;
  if (r.kind === "gable") return (r.w / 2 - Math.abs(x)) * t;
  if (r.kind === "hip") return Math.min(r.w / 2 - Math.abs(x), r.d / 2 - Math.abs(y)) * t;
  return 0;
};
export const toLocal = (r: Roof, p: Pt): Pt => turn(sub(p, [r.x, r.y]), -r.rot);
const world = (r: Roof, x: number, y: number): V3 => { const p = add([r.x, r.y], turn([x, y], r.rot)); return [p[0], p[1], localZ(r, x, y)]; };

/** The top faces, each anticlockwise seen from above (y down). */
export function roofFaces(r: Roof): V3[][] {
  const W = r.w / 2 + r.overhang, D = r.d / 2 + r.overhang, P = (x: number, y: number) => world(r, x, y);
  if (r.kind === "gable") return [[P(-W, -D), P(0, -D), P(0, D), P(-W, D)], [P(0, -D), P(W, -D), P(W, D), P(0, D)]];
  if (r.kind === "hip") {
    const m = Math.min(W, D), a = W - m, b = D - m; // the ridge
    if (W >= D) return [[P(-W, -D), P(W, -D), P(a, 0), P(-a, 0)], [P(W, D), P(-W, D), P(-a, 0), P(a, 0)], [P(W, -D), P(W, D), P(a, 0)], [P(-W, D), P(-W, -D), P(-a, 0)]];
    return [[P(-W, D), P(-W, -D), P(0, -b), P(0, b)], [P(W, -D), P(W, D), P(0, b), P(0, -b)], [P(-W, -D), P(W, -D), P(0, -b)], [P(W, D), P(-W, D), P(0, b)]];
  }
  return [[P(-W, -D), P(W, -D), P(W, D), P(-W, D)]];
}

/** The walls that fill the space under the slopes: triangles of a gable, sides and back of a single slope. */
export function roofEnds(r: Roof): V3[][] {
  const W = r.w / 2, D = r.d / 2, P = (x: number, y: number) => world(r, x, y), F = (x: number, y: number): V3 => { const p = P(x, y); return [p[0], p[1], 0]; };
  if (r.kind === "gable") return [[F(-W, -D), F(W, -D), P(0, -D)], [F(W, D), F(-W, D), P(0, D)]];
  if (r.kind === "shed") return [[F(-W, -D), F(W, -D), P(W, -D), P(-W, -D)], [F(W, -D), F(W, D), P(W, -D)], [F(-W, D), F(-W, -D), P(-W, -D)]];
  return [];
}

export const roofRise = (r: Roof) => (r.kind === "shed" ? r.d : r.kind === "gable" ? r.w / 2 : r.kind === "hip" ? Math.min(r.w, r.d) / 2 : 0) * tan(r);
export const roofHeightAt = (r: Roof, x: number, y: number) => localZ(r, ...toLocal(r, [x, y]));

/** What a panel at a point lies on: height, tilt, and the way it faces, clockwise from up the page (north). */
export function slopeAt(r: Roof, x: number, y: number): { z: number; tilt: number; faces: number; down: Pt } {
  const [lx, ly] = toLocal(r, [x, y]);
  let down: Pt = [0, 1];
  if (r.kind === "gable") down = [lx < 0 ? -1 : 1, 0];
  if (r.kind === "hip") down = r.w / 2 - Math.abs(lx) < r.d / 2 - Math.abs(ly) ? [lx < 0 ? -1 : 1, 0] : [0, ly < 0 ? -1 : 1];
  const d = turn(down, r.rot);
  return { z: localZ(r, lx, ly), tilt: r.kind === "flat" ? 0 : r.pitch, faces: mod((Math.atan2(d[0], -d[1]) * 180) / Math.PI, 360), down: d };
}

export const onRoof = (r: Roof, p: Pt) => { const [x, y] = toLocal(r, p); return Math.abs(x) <= r.w / 2 + r.overhang && Math.abs(y) <= r.d / 2 + r.overhang; };

const NAMES = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
export const compass = (deg: number) => NAMES[Math.round(mod(deg, 360) / 45) % 8];

/** The lines on a drawing: outline, ridge and hips. */
export function roofLines(r: Roof): Pt[][] {
  return roofFaces(r).map((f) => [...f, f[0]].map(([x, y]): Pt => [x, y]));
}
