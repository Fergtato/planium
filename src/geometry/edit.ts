import { newId, type Corner, type Floor, type Opening, type Wall } from "../../shared/plan.ts";
import { shapes } from "./walls.ts";
import { add, clamp, cross, dist, dot, inside, onSegment, round, sub, unit, type Pt } from "./vec.ts";

/*
 * Changes to a floor's walls. Each takes a floor and returns a new one, with
 * corners shared, crossings joined and openings still on their walls.
 */

const pt = (c: Corner): Pt => [c.x, c.y];
const cornerOf = (f: Floor, id: string) => f.corners.find((c) => c.id === id)!;
const wallEnds = (f: Floor, w: Wall): [Pt, Pt] => [pt(cornerOf(f, w.a)), pt(cornerOf(f, w.b))];
export const wallLength = (f: Floor, w: Wall) => dist(...wallEnds(f, w));
export const MIN_OPENING = 200;

/** Keeps every opening on its wall: slid back in if it hangs over, narrowed if it must be, removed if there's no room. */
export function clampOpenings(f: Floor): Floor {
  const { walls } = shapes(f);
  let changed = false;
  const openings = f.openings.flatMap((o): Opening[] => {
    const w = walls.get(o.wall);
    const lo = w ? Math.ceil(w.from) : 0, hi = w ? Math.floor(w.to) : 0;
    if (!w || hi - lo < MIN_OPENING) { changed = true; return []; }
    const width = Math.min(o.w, hi - lo);
    const at = Math.round(clamp(o.at, lo + width / 2, hi - width / 2));
    if (width === o.w && at === o.at) return [o];
    changed = true;
    return [{ ...o, w: width, at }];
  });
  return changed ? { ...f, openings } : f;
}

/** Puts a corner into the middle of a wall. The wall keeps its id up to there. */
function split(f: Floor, id: string, corner: string): Floor {
  const w = f.walls.find((x) => x.id === id)!;
  if (w.a === corner || w.b === corner) return f;
  const s = dist(pt(cornerOf(f, w.a)), pt(cornerOf(f, corner)));
  const rest: Wall = { ...w, id: newId(), a: corner };
  return {
    ...f,
    walls: f.walls.flatMap((x) => (x.id === id ? [{ ...x, b: corner }, rest] : [x])),
    openings: f.openings.map((o) => (o.wall === id && o.at > s ? { ...o, wall: rest.id, at: Math.round(o.at - s) } : o)),
  };
}

/** The corner at a point, making one there (and splitting the wall it's on) if needed. */
function cornerAt(f: Floor, p: Pt): [Floor, string] {
  const near = f.corners.find((c) => dist(pt(c), p) <= 1);
  if (near) return [f, near.id];
  const [x, y] = round(p), id = newId();
  let g: Floor = { ...f, corners: [...f.corners, { id, x, y }] };
  for (const w of f.walls) {
    const [a, b] = wallEnds(f, w);
    if (onSegment([x, y], a, b).d <= 1.5) g = split(g, w.id, id);
  }
  return [g, id];
}

/** Draws a wall, joining whatever it touches or crosses. */
export function addWall(f: Floor, from: Pt, to: Pt, t: number): Floor {
  const a = round(from), b = round(to);
  if (dist(a, b) < 10) return f;
  const u = unit(sub(b, a)), stops: Pt[] = [a, b];
  for (const w of f.walls) {
    const [p, q] = wallEnds(f, w), v = sub(q, p), k = cross(sub(b, a), v);
    if (Math.abs(k) > 1e-6) {
      const s = cross(sub(p, a), v) / k, r = cross(sub(p, a), sub(b, a)) / k;
      if (s > 0 && s < 1 && r > 0 && r < 1) stops.push(add(a, sub(b, a), s));
    }
  }
  for (const c of f.corners) if (onSegment(pt(c), a, b).d <= 1) stops.push(pt(c));
  stops.sort((p, q) => dot(sub(p, a), u) - dot(sub(q, a), u));
  let g = f, last: string | null = null;
  for (const p of stops) {
    let id: string;
    [g, id] = cornerAt(g, p);
    if (last && last !== id && !g.walls.some((w) => (w.a === last && w.b === id) || (w.a === id && w.b === last)))
      g = { ...g, walls: [...g.walls, { id: newId(), a: last, b: id, t }] };
    last = id;
  }
  return clampOpenings(g);
}

/** A straight wall already standing where one side of a rectangle would go. `at` is that side, `lo` to `hi` its reach, `axis` the way it's measured. */
function standing(f: Floor, axis: 0 | 1, at: number, lo: number, hi: number, near: number, beside = 0): { c: number; t: number } | null {
  let best: { c: number; t: number } | null = null;
  for (const w of f.walls) {
    const [a, b] = wallEnds(f, w), o = axis ? 0 : 1;
    if (Math.abs(a[axis] - b[axis]) > 1 || Math.min(a[o], b[o]) >= hi + beside || Math.max(a[o], b[o]) <= lo - beside) continue;
    if (Math.abs(a[axis] - at) <= w.t / 2 + near + 0.5 && (!best || Math.abs(a[axis] - at) < Math.abs(best.c - at))) best = { c: a[axis], t: w.t };
  }
  return best;
}
/** Moves a rectangle's sides onto the faces of walls they're near, so the new room shares those walls. */
export function fitRoom(f: Floor, p: Pt, q: Pt, near: number, end = true): [Pt, Pt] {
  const side = (pt: Pt, other: Pt): Pt => ([0, 1] as const).map((k) => {
    const o = k ? 0 : 1, w = Math.abs(other[k] - pt[k]) > 1 ? standing(f, k, pt[k], Math.min(p[o], q[o]) + 1, Math.max(p[o], q[o]) - 1, near, 150) : null;
    return w ? w.c + (Math.sign(other[k] - pt[k]) * w.t) / 2 : pt[k];
  }) as Pt;
  return [side(p, q), end ? side(q, p) : q];
}
/** Four walls around an inside space: its inner faces are exactly the rectangle given. Walls already there are shared. */
export function addRoom(f: Floor, p: Pt, q: Pt, t: number): Floor {
  const lo: Pt = [Math.min(p[0], q[0]), Math.min(p[1], q[1])], hi: Pt = [Math.max(p[0], q[0]), Math.max(p[1], q[1])];
  const line = (k: 0 | 1, at: number, out: number) => { const o = k ? 0 : 1, w = standing(f, k, at, lo[o], hi[o], 0); return w && Math.abs(at + (out * w.t) / 2 - w.c) < 1 ? w.c : at + (out * t) / 2; };
  const x0 = line(0, lo[0], -1), x1 = line(0, hi[0], 1), y0 = line(1, lo[1], -1), y1 = line(1, hi[1], 1), c: Pt[] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  return c.reduce((g, a, i) => addWall(g, a, c[(i + 1) % 4], t), f);
}

/** Drops corners nothing uses, walls with no length and walls drawn twice. */
function tidy(f: Floor): Floor {
  const seen = new Set<string>();
  const walls = f.walls.filter((w) => {
    const key = [w.a, w.b].sort().join();
    if (w.a === w.b || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const used = new Set(walls.flatMap((w) => [w.a, w.b])), ids = new Set(walls.map((w) => w.id));
  return { ...f, walls, corners: f.corners.filter((c) => used.has(c.id)), openings: f.openings.filter((o) => ids.has(o.wall)) };
}

/** Joins two walls that run straight through a corner nothing else uses. */
function heal(f: Floor, corner: string): Floor {
  const on = f.walls.filter((w) => w.a === corner || w.b === corner);
  if (on.length !== 2 || on[0].t !== on[1].t || on[0].h !== on[1].h) return f;
  const [p, q] = on, farP = p.a === corner ? p.b : p.a, farQ = q.a === corner ? q.b : q.a;
  const c = pt(cornerOf(f, corner)), a = pt(cornerOf(f, farP)), b = pt(cornerOf(f, farQ));
  if (farP === farQ || onSegment(c, a, b).d > 1) return f;
  const lp = dist(a, c), lq = dist(c, b);
  return tidy({
    ...f,
    walls: f.walls.flatMap((w) => (w === q ? [] : w === p ? [{ ...p, a: farP, b: farQ }] : [w])),
    openings: f.openings.map((o) => {
      const from = o.wall === p.id ? p : o.wall === q.id ? q : null;
      if (!from) return o;
      const onP = from === p, l = onP ? lp : lq, forward = onP ? p.b === corner : q.a === corner;
      const s = forward ? o.at : l - o.at;
      return { ...o, wall: p.id, at: Math.round(onP ? s : lp + s), ...(forward ? {} : { flip: !o.flip, hinge: !o.hinge }) };
    }),
  });
}

export function removeWalls(f: Floor, ids: Set<string>): Floor {
  const touched = new Set(f.walls.filter((w) => ids.has(w.id)).flatMap((w) => [w.a, w.b]));
  let g = tidy({ ...f, walls: f.walls.filter((w) => !ids.has(w.id)) });
  for (const c of touched) if (g.corners.some((x) => x.id === c)) g = heal(g, c);
  return clampOpenings(g);
}

/** Moves corners by an amount each. Corners that land on another join it, and one that lands on a wall joins that. */
export function moveCorners(f: Floor, by: Map<string, Pt>): Floor {
  // Room names travel with their rooms.
  const before = shapes(f).rooms;
  const names = new Map(before.filter((r) => r.nameId).map((r) => [r.nameId!, r.key]));
  let g: Floor = { ...f, corners: f.corners.map((c) => { const d = by.get(c.id); return d ? { ...c, x: Math.round(c.x + d[0]), y: Math.round(c.y + d[1]) } : c; }) };
  for (const id of by.keys()) {
    const c = g.corners.find((x) => x.id === id);
    if (!c) continue;
    const twin = g.corners.find((x) => x !== c && dist(pt(x), pt(c)) <= 1);
    if (twin) {
      const to = (x: string) => (x === id ? twin.id : x);
      g = tidy({ ...g, walls: g.walls.map((w) => (w.a === id || w.b === id ? { ...w, a: to(w.a), b: to(w.b) } : w)) });
      continue;
    }
    for (const w of g.walls) if (w.a !== id && w.b !== id && onSegment(pt(c), ...wallEnds(g, w)).d <= 1.5) { g = split(g, w.id, id); break; }
  }
  if (names.size) {
    const after = shapes(g).rooms;
    g = { ...g, rooms: g.rooms.map((n) => {
      const r = after.find((x) => x.key === names.get(n.id));
      return r && !inside([n.x, n.y], r.poly) ? { ...n, x: Math.round(r.at[0]), y: Math.round(r.at[1]) } : n;
    }) };
  }
  return clampOpenings(g);
}

/** The corners that go along when some are pushed one way: straight-on walls keep straight, walls running the same way stretch. */
export function carried(f: Floor, start: string[], dir: Pt): Set<string> {
  const set = new Set(start), queue = [...start], u = unit(dir);
  while (queue.length) {
    const id = queue.pop()!;
    for (const w of f.walls) {
      const other = w.a === id ? w.b : w.b === id ? w.a : null;
      if (!other || set.has(other)) continue;
      const [a, b] = wallEnds(f, w);
      if (Math.abs(dot(unit(sub(b, a)), u)) < 0.02) { set.add(other); queue.push(other); }
    }
  }
  return set;
}

/** Slides walls sideways, stretching the ones that meet them. */
export function moveWalls(f: Floor, ids: string[], by: Pt): Floor {
  const corners = f.walls.filter((w) => ids.includes(w.id)).flatMap((w) => [w.a, w.b]);
  return moveCorners(f, new Map([...carried(f, corners, by)].map((c) => [c, by])));
}

/** Makes a wall an exact length along its centre line by moving its far end, and anything square to it. */
export function setWallLength(f: Floor, id: string, length: number, end: "a" | "b" = "b"): Floor {
  const w = f.walls.find((x) => x.id === id)!, [a, b] = wallEnds(f, w), from = end === "b" ? a : b, to = end === "b" ? b : a;
  const goal = add(from, unit(sub(to, from)), Math.max(10, length)), by = sub(goal, to);
  const moving = end === "b" ? w.b : w.a, fixed = end === "b" ? w.a : w.b;
  const set = carried(f, [moving], by);
  return moveCorners(f, new Map((set.has(fixed) ? [moving] : [...set]).map((c) => [c, by])));
}

/** Makes one face of a wall an exact length: what a tape measure would read in the room. */
export function setFaceLength(f: Floor, id: string, side: 1 | -1, length: number): Floor {
  const s = shapes(f).walls.get(id)!, face = side === 1 ? s.left : s.right;
  return setWallLength(f, id, s.len + (length - dist(face[0], face[1])));
}

/** Copies the outside walls of one floor for the next one up. */
export function outsideWalls(f: Floor): Pick<Floor, "corners" | "walls"> {
  const { rooms, walls } = shapes(f);
  const count = new Map<string, number>();
  // A wall with a room on one side only is an outside wall.
  for (const r of rooms) for (const id of r.walls) count.set(id, (count.get(id) ?? 0) + 1);
  const keep = f.walls.filter((w) => walls.has(w.id) && count.get(w.id) === 1);
  const ids = new Map<string, string>();
  const to = (id: string) => ids.get(id) ?? ids.set(id, newId()).get(id)!;
  let g: Floor = { ...f, openings: [], rooms: [], walls: keep.map((w) => ({ ...w, id: newId(), a: to(w.a), b: to(w.b) })), corners: [] };
  g = { ...g, corners: f.corners.filter((c) => ids.has(c.id)).map((c) => ({ ...c, id: ids.get(c.id)! })) };
  for (const c of g.corners.slice()) if (g.corners.includes(c)) g = heal(g, c.id);
  return { corners: g.corners, walls: g.walls };
}
