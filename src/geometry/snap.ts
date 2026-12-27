import type { Floor, Item } from "../../shared/plan.ts";
import { shapes, sideOf, type WallShape } from "./walls.ts";
import { add, bounds, dist, dot, meet, mod, onSegment, rect, round, sub, turn, unit, type Pt } from "./vec.ts";

export interface Guide { a: Pt; b: Pt }
export interface Snap { p: Pt; guides: Guide[]; on?: "corner" | "wall" | "line" }
export interface SnapOpts {
  /** How close counts, in millimetres (it depends on the zoom). */
  tol: number;
  grid: number;
  /** Alt held, or the magnet off. */
  free?: boolean;
  /** The wall being drawn starts here. */
  from?: Pt | null;
  /** Corners being moved, which can't snap to themselves. */
  skip?: Set<string>;
  /** The floor below, drawn faintly. */
  below?: Floor | null;
}

const toGrid = (n: number, g: number) => (g > 0 ? Math.round(n / g) * g : Math.round(n));

/** Where the pointer means, when drawing walls or moving corners. */
export function snapPoint(f: Floor, p: Pt, o: SnapOpts): Snap {
  if (o.free) return { p: round(p), guides: [] };
  const floors = o.below ? [f, o.below] : [f];
  const corners = floors.flatMap((x) => x.corners.filter((c) => !o.skip?.has(c.id)).map((c): Pt => [c.x, c.y]));
  let best: Pt | null = null, bd = o.tol;
  for (const c of corners) { const d = dist(c, p); if (d < bd) { bd = d; best = c; } }
  if (best) return { p: best, guides: [], on: "corner" };

  const lines = floors.flatMap((x) => [...shapes(x).walls.values()].filter((w) => !o.skip?.has(w.wall.a) && !o.skip?.has(w.wall.b)));
  const dir = o.from && dist(o.from, p) > 1 ? angleSnap(sub(p, o.from)) : null;
  let wall: WallShape | null = null, wd = o.tol;
  for (const w of lines) { const s = onSegment(p, w.a, w.b); if (s.d < wd) { wd = s.d; wall = w; } }
  if (wall) {
    if (o.from && dir) {
      const m = meet(o.from, dir, wall.a, wall.u);
      if (m && dist(m, p) < o.tol * 2 && onSegment(m, wall.a, wall.b).d < 1) return { p: round(m), guides: [{ a: o.from, b: m }], on: "wall" };
    }
    const s = dot(sub(p, wall.a), wall.u);
    return { p: round(add(wall.a, wall.u, toGrid(s, o.grid))), guides: [], on: "wall" };
  }

  if (o.from && dir) {
    // Along the angle: line up with another corner if one is near, else whole grid steps of length.
    let l = dot(sub(p, o.from), dir), guide: Guide | null = null, near = o.tol;
    for (const c of corners) for (const axis of [[1, 0], [0, 1]] as Pt[]) {
      const m = meet(o.from, dir, c, axis);
      if (!m) continue;
      const k = dot(sub(m, o.from), dir), d = Math.abs(k - l);
      if (k > 0 && d < near) { near = d; l = k; guide = { a: c, b: m }; }
    }
    if (!guide) l = toGrid(l, o.grid);
    return { p: round(add(o.from, dir, l)), guides: guide ? [guide] : [], on: guide ? "line" : undefined };
  }

  let [x, y] = [toGrid(p[0], o.grid), toGrid(p[1], o.grid)];
  const guides: Guide[] = [];
  const nx = nearest(corners, p, 0, o.tol), ny = nearest(corners, p, 1, o.tol);
  if (nx) x = nx[0];
  if (ny) y = ny[1];
  if (nx) guides.push({ a: nx, b: [x, y] });
  if (ny) guides.push({ a: ny, b: [x, y] });
  return { p: [x, y], guides, on: guides.length ? "line" : undefined };
}

function nearest(corners: Pt[], p: Pt, axis: 0 | 1, tol: number): Pt | null {
  let best: Pt | null = null, bd = tol, far = Infinity;
  for (const c of corners) {
    const d = Math.abs(c[axis] - p[axis]), other = Math.abs(c[1 - axis] - p[1 - axis]);
    if (d < bd - 0.5 || (d <= bd && other < far)) { bd = d; best = c; far = other; }
  }
  return best;
}

/** The nearest 15° direction. */
export function angleSnap(v: Pt, step = 15): Pt {
  const a = Math.round((Math.atan2(v[1], v[0]) * 180) / Math.PI / step) * step;
  return turn([1, 0], a);
}

export type Placed = Pick<Item, "x" | "y" | "rot" | "w" | "d">;
export interface ItemSnap { x: number; y: number; rot: number; guides: Guide[]; wall?: string }

/** The wall face nearest to a point, and the turn that puts an item's back to it. */
export function nearestFace(f: Floor, p: Pt): { w: WallShape; side: 1 | -1; at: Pt; d: number; rot: number } | null {
  let best: ReturnType<typeof nearestFace> = null;
  for (const w of shapes(f).walls.values()) {
    const side = sideOf(w, p) as 1 | -1, face = side === 1 ? w.left : w.right, s = onSegment(p, face[0], face[1]);
    if (best && s.d >= best.d) continue;
    // The item's front (local +y) points away from the wall, along n * side.
    const out: Pt = [w.n[0] * side, w.n[1] * side];
    best = { w, side, at: s.at, d: s.d, rot: mod((Math.atan2(out[1], out[0]) * 180) / Math.PI - 90, 360) };
  }
  return best;
}

/**
 * Where an item goes. `back` items turn their back to a wall when close;
 * wall-mounted ones always go to the nearest wall.
 */
export function snapItem(f: Floor, it: Placed, o: { tol: number; grid: number; free?: boolean; back?: boolean; mount?: boolean; others?: Placed[] }): ItemSnap {
  const p: Pt = [it.x, it.y];
  if (o.free && !o.mount) return { x: Math.round(it.x), y: Math.round(it.y), rot: it.rot, guides: [] };
  const face = o.back || o.mount ? nearestFace(f, p) : null;
  if (face && (o.mount || face.d < it.d / 2 + Math.max(o.tol, 250))) {
    const out = turn([0, 1], face.rot), line = face.side === 1 ? face.w.left : face.w.right, u = unit(sub(line[1], line[0]));
    let s = dot(sub(face.at, line[0]), u);
    const l = dist(line[0], line[1]), half = it.w / 2, guides: Guide[] = [];
    // Along the wall: into the corner, against a neighbour, or on the grid.
    const stops = [half, l - half];
    for (const n of o.others ?? []) {
      const ks = rect(n.x, n.y, n.w, n.d, n.rot).map((c) => ({ s: dot(sub(c, line[0]), u), off: Math.abs(dot(sub(c, line[0]), out)) }));
      if (Math.min(...ks.map((k) => k.off)) > it.d + 50) continue;
      stops.push(Math.max(...ks.map((k) => k.s)) + half, Math.min(...ks.map((k) => k.s)) - half);
    }
    const near = stops.filter((k) => Math.abs(k - s) < Math.max(o.tol, 60)).sort((a, b) => Math.abs(a - s) - Math.abs(b - s))[0];
    if (!o.free) s = near ?? toGrid(s, o.grid);
    if (l >= it.w) s = Math.max(half, Math.min(l - half, s));
    const at = add(add(line[0], u, s), out, it.d / 2);
    return { x: Math.round(at[0]), y: Math.round(at[1]), rot: Math.round(face.rot * 100) / 100, guides, wall: face.w.wall.id };
  }

  const b = bounds(rect(it.x, it.y, it.w, it.d, it.rot))!;
  const xs: { v: number; g: Guide }[] = [], ys: typeof xs = [];
  const box = (pts: Pt[], mid: boolean) => {
    const [x, y, w, h] = bounds(pts)!;
    for (const v of mid ? [x, x + w / 2, x + w] : [x, x + w]) xs.push({ v, g: { a: [v, y], b: [v, y + h] } });
    for (const v of mid ? [y, y + h / 2, y + h] : [y, y + h]) ys.push({ v, g: { a: [x, v], b: [x + w, v] } });
  };
  for (const w of shapes(f).walls.values()) for (const s of [w.left, w.right]) {
    if (Math.abs(s[0][0] - s[1][0]) < 1) xs.push({ v: s[0][0], g: { a: s[0], b: s[1] } });
    if (Math.abs(s[0][1] - s[1][1]) < 1) ys.push({ v: s[0][1], g: { a: s[0], b: s[1] } });
  }
  for (const n of o.others ?? []) if (dist([n.x, n.y], p) < 6000 + n.w + it.w) box(rect(n.x, n.y, n.w, n.d, n.rot), true);
  const pick = (own: number[], list: typeof xs) => {
    let best: { by: number; g: Guide } | null = null;
    for (const c of list) for (const v of own) { const by = c.v - v; if (Math.abs(by) < (best ? Math.abs(best.by) : o.tol)) best = { by, g: c.g }; }
    return best;
  };
  const gx = pick([b[0], b[0] + b[2] / 2, b[0] + b[2]], xs), gy = pick([b[1], b[1] + b[3] / 2, b[1] + b[3]], ys);
  const x = gx ? it.x + gx.by : toGrid(it.x, o.grid), y = gy ? it.y + gy.by : toGrid(it.y, o.grid);
  const guides: Guide[] = [];
  if (gx) { const v = gx.g.a[0]; guides.push({ a: [v, Math.min(gx.g.a[1], gx.g.b[1], y - b[3] / 2)], b: [v, Math.max(gx.g.a[1], gx.g.b[1], y + b[3] / 2)] }); }
  if (gy) { const v = gy.g.a[1]; guides.push({ a: [Math.min(gy.g.a[0], gy.g.b[0], x - b[2] / 2), v], b: [Math.max(gy.g.a[0], gy.g.b[0], x + b[2] / 2), v] }); }
  return { x: Math.round(x), y: Math.round(y), rot: it.rot, guides };
}
