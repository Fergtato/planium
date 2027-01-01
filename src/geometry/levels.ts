import { floorBase, SLAB, type Deck, type Floor, type Plan, type Stair } from "../../shared/plan.ts";
import { stairOpening, stairWalk } from "./stairs.ts";
import { add, area, dist, inside, onSegment, rect, sub, unit, type Pt } from "./vec.ts";
import { shapes, type Room, type WallShape } from "./walls.ts";

/*
 * Floors aren't all flat or one above another: rooms sit higher or lower,
 * ceilings differ, mezzanines hang inside a tall room, and a room can look
 * down into the one below. These answer "how high is it here?".
 */
export const ground = (plan: Plan, f: Floor) => plan.floors[0].id === f.id;
/** The floor a mezzanine stands in, or the floor itself. */
export function hostFloor(plan: Plan, f: Floor): Floor {
  const at = plan.floors.findIndex((x) => x.id === f.id);
  for (let i = at; f.mezz && i > 0; i--) if (!plan.floors[i - 1].mezz) return plan.floors[i - 1];
  return f;
}
/** The floor underneath: what you'd see through a hole. */
export function under(plan: Plan, f: Floor): Floor | null {
  if (f.mezz) return hostFloor(plan, f);
  const at = plan.floors.findIndex((x) => x.id === f.id);
  for (let i = at - 1; i >= 0; i--) if (!plan.floors[i].mezz) return plan.floors[i];
  return null;
}

/* ------------------------------------------------------------- rooms, walls */

export const roomLevel = (r: Room) => r.info?.level ?? 0;
/** Height of a room's ceiling above its level's floor. */
export const roomTop = (f: Floor, r: Room) => (r.info?.ceiling ? roomLevel(r) + r.info.ceiling : f.height);
/** Where a wall starts and how high it goes. It reaches the tallest ceiling beside it and the lowest floor. */
export function wallSpan(f: Floor, w: WallShape): { foot: number; h: number } {
  const special = f.rooms.some((r) => r.level || r.ceiling), beside = special ? shapes(f).rooms.filter((r) => r.walls.includes(w.wall.id)) : [];
  return { foot: Math.min(0, ...beside.map(roomLevel)), h: w.wall.h ?? (beside.length ? Math.max(...beside.map((r) => roomTop(f, r))) : f.height) };
}
export const roomAt = (f: Floor, p: Pt) => shapes(f).rooms.find((r) => inside(p, r.poly) && !r.holes.some((h) => inside(p, h)));
/** How high the floor is at a point, above its level. */
export function groundAt(f: Floor, p: Pt): number {
  const room = roomAt(f, p), z = room ? roomLevel(room) : 0;
  return (f.decks ?? []).reduce((top, d) => (d.kind === "deck" && inside(p, d.pts) ? Math.max(top, d.z ?? 0) : top), z);
}
export function ceilingAt(f: Floor, p: Pt): number { const r = roomAt(f, p); return r ? roomTop(f, r) : f.height; }

/* ------------------------------------------------------------------ stairs */

/** How far a stair climbs. */
export function stairRise(plan: Plan, f: Floor, s: Stair): number {
  if (s.rise) return s.rise;
  const base = floorBase(plan, f.id), from = base + groundAt(f, stairFoot(s)), to = s.to ? plan.floors.find((x) => x.id === s.to) : undefined, top = to ? floorBase(plan, to.id) : 0;
  if (to && top > from + 99) return top - from;
  // The next whole floor up, as if there were one.
  const host = hostFloor(plan, f);
  return floorBase(plan, host.id) + host.height + SLAB - from;
}
export const stairFoot = (s: Stair): Pt => stairWalk(s)[0];
/** Where a stair starts, above its level. */
export const stairZ = (f: Floor, s: Stair) => groundAt(f, stairFoot(s));

/** Stairs on lower levels that come up to this one or through it. */
export function stairsInto(plan: Plan, f: Floor): { s: Stair; from: Floor; /** It stops here. */ arrives: boolean }[] {
  const z = floorBase(plan, f.id);
  return plan.floors.flatMap((g) => { const b = floorBase(plan, g.id); return g.id === f.id || b >= z ? [] : g.stairs.flatMap((s) => { const top = b + stairZ(g, s) + stairRise(plan, g, s); return top > z - 5 ? [{ s, from: g, arrives: top < z + 5 }] : []; }); });
}

/* ------------------------------------------------------- holes and platforms */

const ring = (p: Pt[]) => (area(p) < 0 ? [...p].reverse() : p);
function convex(p: Pt[]): boolean { return ring(p).every((a, i, l) => { const b = l[(i + 1) % l.length], c = l[(i + 2) % l.length]; return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > -1e-6; }); }
/** The part of a hole that's inside an outline, pulled in a hair so the two never share an edge. */
export function holeIn(outline: Pt[], hole: Pt[]): Pt[] | null {
  let out: Pt[];
  if (hole.every((p) => inside(p, outline) && outline.every((a, i) => onSegment(p, a, outline[(i + 1) % outline.length]).d > 1))) return hole;
  const [cut, by] = convex(hole) ? [outline, ring(hole)] : convex(outline) ? [hole, ring(outline)] : [null, null];
  if (!cut) return null;
  out = ring(cut);
  by.forEach((a, i) => {
    const b = by[(i + 1) % by.length], side = (p: Pt) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), next: Pt[] = [];
    out.forEach((p, j) => { const q = out[(j + 1) % out.length], x = side(p), y = side(q); if (x >= 0) next.push(p); if (x >= 0 !== y >= 0) next.push(add(p, sub(q, p), x / (x - y))); });
    out = next;
  });
  out = out.filter((p, i) => dist(p, out[(i + 1) % out.length]) > 1);
  if (out.length < 3 || Math.abs(area(out)) < 1e4) return null;
  // Each side moves in by a millimetre and a half.
  const o = ring(out);
  return o.map((p, i): Pt => { const u = unit(sub(p, o[(i + o.length - 1) % o.length])), v = unit(sub(o[(i + 1) % o.length], p)), m: Pt = [-u[1] - v[1], u[0] + v[0]], l = m[0] ** 2 + m[1] ** 2; return l < 0.1 ? p : add(p, m, 3 / l); });
}
/** Everything that leaves a level without a floor: stairs coming up, holes drawn in it and rooms open to below. */
export function voids(plan: Plan, f: Floor): Pt[][] {
  if (ground(plan, f)) return [];
  return [...stairsInto(plan, f).map((x) => stairOpening(x.s)), ...(f.decks ?? []).filter((d) => d.kind === "void").map((d) => d.pts as Pt[]), ...shapes(f).rooms.filter((r) => r.info?.open).map((r) => r.poly)];
}
/** Whether there's something to stand on at a point of a level. */
export function floored(plan: Plan, f: Floor, p: Pt): boolean {
  if (ground(plan, f)) return true;
  if (voids(plan, f).some((v) => inside(p, v))) return false;
  return (!f.mezz && shapes(f).outer.some((o) => inside(p, o))) || (f.decks ?? []).some((d) => d.kind === "deck" && inside(p, d.pts)) || !!(f.mezz && roomAt(f, p));
}

/** Where a platform or hole needs a railing: along its edges, but not against a wall or where a stair arrives. */
export function railRuns(plan: Plan, f: Floor, d: Deck): [Pt, Pt][] {
  if (!d.rail || d.rail === "none" || (d.kind === "deck" && ground(plan, f) && (d.z ?? 0) < 1)) return [];
  const host = hostFloor(plan, f), walls = [f, ...(host === f ? [] : [host])].flatMap((g) => [...shapes(g).walls.values()]), z = floorBase(plan, f.id) + (d.z ?? 0);
  const gates = plan.floors.flatMap((g) => g.stairs.filter((s) => Math.abs(floorBase(plan, g.id) + stairZ(g, s) + stairRise(plan, g, s) - z) < 30).map((s) => { const w = stairWalk(s), end = w[w.length - 1], u = unit(sub(end, w[w.length - 2])); return rect(end[0] + u[0] * 80, end[1] + u[1] * 80, s.kind === "spiral" ? s.w / 2 : s.w, 700, (Math.atan2(u[1], u[0]) * 180) / Math.PI + 90); }));
  const others = (f.decks ?? []).filter((x) => x.id !== d.id && x.kind === "deck" && Math.abs((x.z ?? 0) - (d.z ?? 0)) < 30);
  const shut = (p: Pt) => walls.some((w) => onSegment(p, w.a, w.b).d < w.wall.t / 2 + 130) || gates.some((g) => inside(p, g)) || (d.kind === "deck" && others.some((o) => inside(p, o.pts) || o.pts.some((a, i) => onSegment(p, a, o.pts[(i + 1) % o.pts.length]).d < 60)));
  const pts = ring(d.pts as Pt[]), inn = d.kind === "deck" ? 40 : -40;
  return pts.flatMap((a, i) => {
    const b = pts[(i + 1) % pts.length], L = dist(a, b), u = unit(sub(b, a)), n: Pt = [-u[1] * inn, u[0] * inn], steps = Math.max(1, Math.round(L / 40)), out: [Pt, Pt][] = [];
    let from = -1;
    for (let k = 0; k <= steps; k++) {
      const ok = !shut(add(a, u, (L * k) / steps));
      if (ok && from < 0) from = k;
      if ((!ok || k === steps) && from >= 0) { const to = ok ? k : k - 1, p = Math.max((L * from) / steps, from ? 0 : 40), q = Math.min((L * to) / steps, to === steps ? L - 40 : L); if (q - p > 150) out.push([add(add(a, u, p), n), add(add(a, u, q), n)]); from = -1; }
    }
    return out;
  });
}
