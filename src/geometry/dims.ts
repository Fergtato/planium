import type { Floor } from "../../shared/plan.ts";
import { shapes } from "./walls.ts";
import { area, cross, dist, dot, sub, unit, type Pt } from "./vec.ts";

export interface Dim { a: Pt; b: Pt; /** Which way the line sits from the wall. */ out: Pt; len: number; /** Set when one wall face is all of it, so it can be changed. */ wall?: string; side?: 1 | -1 }

/** An outline without the points that lie along its straight sides. */
export function straight(poly: Pt[]): Pt[] {
  let p = poly.filter((a, i) => dist(a, poly[(i + 1) % poly.length]) > 0.5);
  p = p.filter((b, i) => { const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length]; return Math.abs(cross(unit(sub(b, a)), unit(sub(c, b)))) > 0.002 || dot(sub(b, a), sub(c, b)) < 0; });
  return p;
}

function edges(floor: Floor, poly: Pt[], outside: boolean): Dim[] {
  const pts = straight(poly), s = Math.sign(area(pts)) || 1, faces = [...shapes(floor).walls.values()].flatMap((w) => [{ w, side: 1 as const, f: w.left }, { w, side: -1 as const, f: w.right }]);
  return pts.map((a, i): Dim => {
    const b = pts[(i + 1) % pts.length], u = unit(sub(b, a)), n: Pt = [u[1] * s, -u[0] * s];
    const hit = faces.find(({ f }) => (dist(f[0], a) < 1 && dist(f[1], b) < 1) || (dist(f[1], a) < 1 && dist(f[0], b) < 1));
    return { a, b, len: dist(a, b), out: outside ? n : [-n[0], -n[1]], wall: hit?.w.wall.id, side: hit?.side };
  });
}

/** Lengths round the outside of the building. */
export const outerDims = (floor: Floor): Dim[] => shapes(floor).outer.flatMap((o) => (o.length < 3 ? [] : edges(floor, o, true))).filter((d) => d.len >= 250);
/** Lengths inside one room. */
export const roomDims = (floor: Floor, key: string): Dim[] => { const r = shapes(floor).rooms.find((x) => x.key === key); return r ? edges(floor, r.poly, false).filter((d) => d.len >= 150) : []; };
/** Both faces of one wall. */
export function wallDims(floor: Floor, id: string): Dim[] {
  const w = shapes(floor).walls.get(id);
  if (!w) return [];
  return ([[w.left, 1], [w.right, -1]] as const).map(([f, side]) => ({ a: f[0], b: f[1], len: dist(f[0], f[1]), out: [w.n[0] * side, w.n[1] * side], wall: id, side }));
}
