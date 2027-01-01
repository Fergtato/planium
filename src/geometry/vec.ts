export type Pt = [number, number];

export const add = (a: Pt, b: Pt, k = 1): Pt => [a[0] + b[0] * k, a[1] + b[1] * k];
export const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
export const dot = (a: Pt, b: Pt) => a[0] * b[0] + a[1] * b[1];
export const cross = (a: Pt, b: Pt) => a[0] * b[1] - a[1] * b[0];
export const len = (a: Pt) => Math.hypot(a[0], a[1]);
export const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const unit = (a: Pt): Pt => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
/** A quarter turn: the left of travel in maths terms, the right on a y-down screen. */
export const normal = (u: Pt): Pt => [-u[1], u[0]];
export const round = (p: Pt): Pt => [Math.round(p[0]), Math.round(p[1])];
export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
/** The longer direction of a move, and none of the other: what holding Shift does. */
export const lockAxis = (by: Pt): Pt => (Math.abs(by[0]) >= Math.abs(by[1]) ? [by[0], 0] : [0, by[1]]);
export const mod = (n: number, m: number) => ((n % m) + m) % m;

/** Turns a point about the origin, clockwise on screen. */
export function turn(p: Pt, deg: number): Pt {
  const q = mod(deg, 360);
  if (q === 0) return p;
  if (q === 90) return [-p[1], p[0]];
  if (q === 180) return [-p[0], -p[1]];
  if (q === 270) return [p[1], -p[0]];
  const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  return [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
}

/** Where two lines (a point and a direction each) meet, or null when they're parallel. */
export function meet(p: Pt, u: Pt, q: Pt, v: Pt): Pt | null {
  const k = cross(u, v);
  if (Math.abs(k) < 1e-6) return null;
  return add(p, u, cross(sub(q, p), v) / k);
}

/** The nearest point to p on a-b, and how far along (0 to 1). */
export function onSegment(p: Pt, a: Pt, b: Pt): { at: Pt; k: number; d: number } {
  const ab = sub(b, a), l2 = dot(ab, ab);
  const k = l2 ? clamp(dot(sub(p, a), ab) / l2, 0, 1) : 0;
  const at = add(a, ab, k);
  return { at, k, d: dist(p, at) };
}

/** Signed: its sign tells which way round the points go. */
export function area(poly: Pt[]): number {
  let s = 0;
  for (let i = 0; i < poly.length; i++) s += cross(poly[i], poly[(i + 1) % poly.length]);
  return s / 2;
}

export function inside(p: Pt, poly: Pt[]): boolean {
  let r = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) r = !r;
  }
  return r;
}

export type Box = [number, number, number, number];
/** The box around some points: x, y, width, height. */
export function bounds(pts: Iterable<Pt>): Box | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x0 > x1 ? null : [x0, y0, x1 - x0, y1 - y0];
}

/** A rectangle's corners, centred on x, y and turned. Starts at its back left. */
export function rect(x: number, y: number, w: number, d: number, rot = 0): Pt[] {
  return ([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]] as Pt[]).map((p) => add([x, y], turn(p, rot)));
}

/** The point furthest from every edge, for putting a room's name where there's space. */
export function heart(poly: Pt[], holes: Pt[][] = []): Pt {
  const b = bounds(poly);
  if (!b) return [0, 0];
  const rings = [poly, ...holes];
  const room = (p: Pt) => {
    let d = Infinity;
    for (const r of rings) for (let i = 0; i < r.length; i++) d = Math.min(d, onSegment(p, r[i], r[(i + 1) % r.length]).d);
    return inside(p, poly) && !holes.some((h) => inside(p, h)) ? d : -d;
  };
  const mid: Pt = [b[0] + b[2] / 2, b[1] + b[3] / 2];
  let best = mid, bd = room(mid) * 1.05, step = Math.max(b[2], b[3]) / 12;
  for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) {
    const p: Pt = [b[0] + (b[2] * i) / 12, b[1] + (b[3] * j) / 12], d = room(p);
    if (d > bd) { bd = d; best = p; }
  }
  for (let n = 0; n < 6; n++, step /= 2) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const p: Pt = [best[0] + dx * step, best[1] + dy * step], d = room(p);
    if (d > bd) { bd = d; best = p; }
  }
  return best;
}
