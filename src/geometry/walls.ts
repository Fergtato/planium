import type { Floor, RoomName, Wall } from "../../shared/plan.ts";
import { add, area, cross, dist, dot, heart, inside, meet, normal, sub, unit, type Pt } from "./vec.ts";

/*
 * Walls join at corners. For each corner the wall ends around it are sorted
 * by angle; where neighbouring faces meet is the mitre point. Those points
 * give each wall's outline, and walking round them gives the rooms.
 */

export interface WallShape {
  wall: Wall;
  a: Pt; b: Pt; u: Pt; n: Pt; len: number;
  /** The two faces. Left is on the side of n. */
  left: [Pt, Pt]; right: [Pt, Pt];
  poly: Pt[];
  /** Nothing joins this end. */
  freeA: boolean; freeB: boolean;
  /** The stretch, from a, where both faces exist: where openings may go. */
  from: number; to: number;
}
export interface Room {
  /** Stays the same while the same walls surround it. */
  key: string;
  poly: Pt[]; holes: Pt[][];
  /** Square millimetres, inside faces. */
  area: number;
  at: Pt; name: string; nameId?: string;
  /** What's kept about it: its level, ceiling and floor finish. */
  info?: RoomName;
  walls: string[];
}
export interface Shapes { walls: Map<string, WallShape>; joints: Pt[][]; rooms: Room[]; outer: Pt[][] }

interface End { wall: Wall; far: string; u: Pt; angle: number; plus: Pt; minus: Pt; next: End; prev: End; done: boolean }

const cache = new WeakMap<Floor["walls"], { corners: Floor["corners"]; rooms: Floor["rooms"]; shapes: Shapes }>();

/** Everything about a floor's walls. Worked out once for each version of them. */
export function shapes(floor: Floor): Shapes {
  const hit = cache.get(floor.walls);
  if (hit && hit.corners === floor.corners && hit.rooms === floor.rooms) return hit.shapes;
  const s = build(floor);
  cache.set(floor.walls, { corners: floor.corners, rooms: floor.rooms, shapes: s });
  return s;
}

function build(floor: Floor): Shapes {
  const at = new Map<string, Pt>(floor.corners.map((c) => [c.id, [c.x, c.y]]));
  const ends = new Map<string, End[]>();
  const live = floor.walls.filter((w) => { const a = at.get(w.a), b = at.get(w.b); return a && b && dist(a, b) >= 1; });
  for (const wall of live) for (const [here, far] of [[wall.a, wall.b], [wall.b, wall.a]]) {
    const u = unit(sub(at.get(far)!, at.get(here)!));
    const e = { wall, far, u, angle: Math.atan2(u[1], u[0]), done: false } as End;
    (ends.get(here) ?? ends.set(here, []).get(here)!).push(e);
  }
  const joints: Pt[][] = [];
  for (const [id, list] of ends) {
    const c = at.get(id)!;
    list.sort((p, q) => p.angle - q.angle || (p.wall.id < q.wall.id ? -1 : 1));
    list.forEach((e, i) => {
      const f = list[(i + 1) % list.length];
      e.next = f; f.prev = e;
      const p = add(c, normal(e.u), e.wall.t / 2), q = add(c, normal(f.u), -f.wall.t / 2);
      e.plus = p; f.minus = q;
      if (list.length < 2) return;
      const m = meet(p, e.u, q, f.u);
      // A very sharp corner would shoot off into the distance, so it's cut square instead.
      if (m && dist(m, c) <= 3 * Math.max(e.wall.t, f.wall.t)) e.plus = f.minus = m;
    });
    if (list.length > 1) joints.push(list.flatMap((e) => [e.minus, e.plus]));
  }
  const walls = new Map<string, WallShape>();
  for (const wall of live) {
    const a = at.get(wall.a)!, b = at.get(wall.b)!, u = unit(sub(b, a)), n = normal(u);
    const ea = ends.get(wall.a)!.find((e) => e.wall === wall)!, eb = ends.get(wall.b)!.find((e) => e.wall === wall && e !== ea)!;
    const left: [Pt, Pt] = [ea.plus, eb.minus], right: [Pt, Pt] = [ea.minus, eb.plus];
    const s = (p: Pt) => dot(sub(p, a), u);
    walls.set(wall.id, {
      wall, a, b, u, n, len: dist(a, b), left, right, poly: [left[0], left[1], right[1], right[0]],
      freeA: ends.get(wall.a)!.length < 2, freeB: ends.get(wall.b)!.length < 2,
      from: Math.max(s(left[0]), s(right[0]), 0), to: Math.min(s(left[1]), s(right[1]), dist(a, b)),
    });
  }

  // Walk along each side of each wall, always taking the next wall round: that traces every room, and the outside once.
  const rooms: Room[] = [], outer: Pt[][] = [];
  for (const list of ends.values()) for (const start of list) {
    if (start.done) continue;
    const poly: Pt[] = [], spine: Pt[] = [], ids = new Set<string>();
    let e = start;
    for (let guard = 0; !e.done && guard < 20000; guard++) {
      e.done = true;
      ids.add(e.wall.id);
      const back = ends.get(e.far)!.find((x) => x.wall === e.wall && x !== e)!;
      spine.push(at.get(e.far)!);
      poly.push(back.plus);
      if (dist(back.plus, back.next.minus) > 0.01) poly.push(back.next.minus);
      e = back.next;
    }
    const s = area(spine);
    if (s > -1) { if (s > 1 || poly.length > 2) outer.push(poly); continue; }
    const size = Math.abs(area(poly));
    if (area(poly) > 0 || size < 10_000) continue; // the walls are thicker than the gap between them
    rooms.push({ key: [...ids].sort().join("+"), poly, holes: [], area: size, at: [0, 0], name: "", walls: [...ids] });
  }
  // A separate block of walls standing inside a room takes its space out of it.
  for (const o of outer) {
    const home = rooms.filter((r) => inside(o[0], r.poly) && !o.some((p) => r.poly.includes(p))).sort((p, q) => p.area - q.area)[0];
    const size = Math.abs(area(o));
    if (home && size < home.area) { home.holes.push(o); home.area -= size; }
  }
  const taken = new Set<string>();
  for (const r of rooms) {
    r.at = heart(r.poly, r.holes);
    const name = floor.rooms.find((m) => !taken.has(m.id) && inside([m.x, m.y], r.poly) && !r.holes.some((h) => inside([m.x, m.y], h)));
    if (name) { taken.add(name.id); r.name = name.name; r.nameId = name.id; r.info = name; }
  }
  return { walls, joints, rooms, outer };
}

export const findRooms = (floor: Floor) => shapes(floor).rooms;

/** The point s along a wall and off to the side of it. */
export const along = (w: WallShape, s: number, off = 0): Pt => add(add(w.a, w.u, s), w.n, off);

/** Which face of a wall a point is nearer: 1 for left, -1 for right. */
export const sideOf = (w: WallShape, p: Pt) => (cross(w.u, sub(p, w.a)) >= 0 ? 1 : -1);
