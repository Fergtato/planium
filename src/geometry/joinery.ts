import type { Opening } from "../../shared/plan.ts";
import { area, dist, dot, sub, type Pt } from "./vec.ts";
import type { Solid, V3 } from "./solid.ts";
import { along, type WallShape } from "./walls.ts";

/*
 * Doors and windows as solids, shut, and how each of their leaves moves when
 * it opens. Where a leaf ends up is the same place the 2D symbol draws it.
 */
export interface JoineryPart { mat: string; solid: Solid; glass?: boolean; /** Only worth showing in Realistic. */ fine?: boolean }
export interface Leaf { parts: JoineryPart[]; /** Takes a point of the shut leaf to where it is when it's so far open, 0 to 1. */ at: (open: number) => (p: V3) => V3 }
export interface Joinery { fixed: JoineryPart[]; leaves: Leaf[] }

/** An outline raised from z0 to z1. */
export function raise(poly: Pt[], z0: number, z1: number, lines = true): Solid {
  const up = (p: Pt, z: number): V3 => [p[0], p[1], z], p = area(poly) < 0 ? [...poly].reverse() : poly, s: Solid = { faces: [], edges: [] };
  s.faces.push([...p].reverse().map((q) => up(q, z0)), p.map((q) => up(q, z1)));
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length];
    if (dist(a, b) < 0.01) return;
    s.faces.push([up(a, z0), up(b, z0), up(b, z1), up(a, z1)]);
    if (lines) s.edges.push([up(a, z0), up(b, z0)], [up(a, z1), up(b, z1)], [up(a, z0), up(a, z1)]);
  });
  return s;
}

const LINING = 28, LEAF = 40;
/** `top` is how high the wall is, which limits how a garage door's track can curve. */
export function joinery(w: WallShape, o: Opening, top = o.sill + o.h + 300): Joinery {
  const fixed: JoineryPart[] = [], leaves: Leaf[] = [], t = w.wall.t / 2, a = o.at - o.w / 2, b = o.at + o.w / 2, side = o.flip ? -1 : 1, z0 = o.sill, z1 = o.sill + o.h;
  const box = (s0: number, s1: number, o0: number, o1: number, za = z0, zb = z1) => raise([along(w, s0, o0), along(w, s1, o0), along(w, s1, o1), along(w, s0, o1)], za, zb);
  /** A move in the wall's own terms: along it, out from it, and up. */
  const moved = (f: (s: number, off: number, z: number) => V3) => (p: V3): V3 => { const d = sub([p[0], p[1]], w.a), [s, off, z] = f(dot(d, w.u), dot(d, w.n), p[2]), q = along(w, s, off); return [q[0], q[1], z]; };
  const swing = (h: number, dir: number, face: number, sign: number, deg: number) => (open: number) => {
    const r = (deg * open * Math.PI) / 180, c = Math.cos(r), n = Math.sin(r);
    return moved((s, off, z) => { const x = (s - h) * dir, y = (off - face) * sign; return [h + dir * (x * c - y * n), face + sign * (x * n + y * c), z]; });
  };
  const slide = (by: number, up = 0) => (open: number) => moved((s, off, z) => [s + by * open, off, z + up * open]);

  /** A framed pane, its frame m wide. */
  const pane = (s0: number, s1: number, off: number, za = z0, zb = z1, m = 45, deep = 25): JoineryPart[] => [
    ...[box(s0, s0 + m, off - deep, off + deep, za, zb), box(s1 - m, s1, off - deep, off + deep, za, zb), box(s0 + m, s1 - m, off - deep, off + deep, za, za + m), box(s0 + m, s1 - m, off - deep, off + deep, zb - m, zb)].map((solid) => ({ mat: "frame", solid })),
    { mat: "glass", glass: true, solid: box(s0 + m, s1 - m, off - 5, off + 5, za + m, zb - m) },
  ];
  const lining = (trim = true) => {
    fixed.push(...[box(a, a + LINING, -t, t), box(b - LINING, b, -t, t), box(a + LINING, b - LINING, -t, t, z1 - LINING)].map((solid) => ({ mat: "frame", solid })));
    if (trim) for (const k of [-1, 1]) fixed.push(...[box(a - 62, a + 8, k * t, k * (t + 14), z0, z1 + 62), box(b - 8, b + 62, k * t, k * (t + 14), z0, z1 + 62), box(a + 8, b - 8, k * t, k * (t + 14), z1 - 8, z1 + 62)].map((solid) => ({ mat: "frame", solid, fine: true })));
  };
  /** A leaf hung at h, reaching the way `dir` points, its face level with the wall's. */
  const leaf = (h: number, dir: number, width: number, za: number, zb: number, glazed: boolean) => {
    const in_ = side * (t - LEAF), out = side * t, far = h + dir * width, at = (x: number) => h + dir * x, parts: JoineryPart[] = [];
    if (glazed) {
      parts.push(...pane(Math.min(h, far), Math.max(h, far), side * (t - LEAF / 2), za, zb, 90, LEAF / 2));
    } else {
      parts.push({ mat: "door", solid: box(h, far, in_, out, za, zb) });
      // Raised panels, two high.
      const H = zb - za, rows = H > 1400 ? [[0.07, 0.42], [0.49, 0.93]] : [[0.12, 0.88]];
      for (const [p, q] of rows) for (const face of [in_ - side * 5, out]) parts.push({ mat: "door", fine: true, solid: box(at(110), at(width - 110), face, face + side * 5, za + H * p, za + H * q) });
    }
    const hz = Math.min(za + (zb - za) * 0.55, Math.max(za + (zb - za) * 0.45, 1000));
    for (const k of [0, 1]) { const f = k ? out : in_, d = k ? side : -side; parts.push({ mat: "steel", solid: box(at(width - 62), at(width - 46), f, f + d * 45, hz, hz + 16) }, { mat: "steel", solid: box(at(width - 160), at(width - 46), f + d * 38, f + d * 52, hz, hz + 16) }); }
    leaves.push({ parts, at: swing(h, dir, side * t, side, 88) });
  };
  const gap = 4, l = a + LINING + gap, r = b - LINING - gap, hinge = o.hinge ? r : l, dir = o.hinge ? -1 : 1, W = r - l, high = z1 - LINING - gap, lap = Math.min(30, t * 0.6);
  switch (o.kind) {
    case "single": case "glazed": lining(); leaf(hinge, dir, W, z0 + 6, high, o.kind === "glazed"); break;
    case "stable": { const m = z0 + o.h * 0.48; lining(); leaf(hinge, dir, W, z0 + 6, m, false); leaf(hinge, dir, W, m + 6, high, false); break; }
    case "double": case "french": lining(); leaf(l, 1, W / 2 - 2, z0 + 6, high, o.kind === "french"); leaf(r, -1, W / 2 - 2, z0 + 6, high, o.kind === "french"); break;
    case "sliding": {
      const one = pane(a, o.at + 40, side * lap, z0, z1, 60), two = pane(o.at - 40, b, -side * lap, z0, z1, 60), by = o.w / 2 - 60;
      if (o.hinge) { fixed.push(...two); leaves.push({ parts: one, at: slide(by) }); } else { fixed.push(...one); leaves.push({ parts: two, at: slide(-by) }); }
      break;
    }
    case "pocket": { lining(); const d = o.hinge ? 1 : -1, grip = o.hinge ? l + 60 : r - 60; leaves.push({ parts: [{ mat: "door", solid: box(l, r, -18, 18, z0 + 6, high) }, ...[-1, 1].map((k): JoineryPart => ({ mat: "steel", solid: box(grip - 15, grip + 15, k * 18, k * 22, 950, 1110) }))], at: slide(d * (W - 90)) }); break; }
    case "bifold": {
      const k = Math.max(2, Math.round(o.w / 900)), each = o.w / k, h = o.hinge ? b : a, d = o.hinge ? -1 : 1;
      for (let i = 0; i < k; i++) {
        const s0 = h + d * i * each, s1 = s0 + d * each;
        leaves.push({
          parts: pane(Math.min(s0, s1), Math.max(s0, s1), side * (t - 25), z0, z1, 65),
          // Each leaf turns the other way from the one before, so they fold like a fan.
          at: (open) => { const q = (open * 80 * Math.PI) / 180, c = Math.cos(q), n = Math.sin(q), up = i % 2 === 0; return moved((s, off, z) => { const x = (s - s0) * d, y = (off - side * t) * side; return [h + d * (i * each * c + x * c + (up ? -y : y) * n), side * (t + (up ? x * n : (each - x) * n) + y * c), z]; }); },
        });
      }
      break;
    }
    case "garage": {
      const k = 4, hi = o.h / k, R = Math.min(260, Math.max(80, top - z1 - 40)), run = o.h - hi / 2 + (R * Math.PI) / 2;
      for (let i = 0; i < k; i++) {
        const za = z0 + hi * i, zb = za + hi, c = (za + zb) / 2, parts: JoineryPart[] = [{ mat: "light", solid: box(a, b, side * t, side * (t - 45), za, zb) }];
        for (const q of [0.3, 0.7]) parts.push({ mat: "light", fine: true, solid: box(a + 60, b - 60, side * (t - 45), side * (t - 52), za + hi * q - 30, za + hi * q + 30) });
        leaves.push({ parts, at: (open) => {
          // Up the track, round the curve, and back along under the ceiling.
          const u = c + run * open, past = Math.max(0, u - z1), turnBy = Math.min(1, past / ((R * Math.PI) / 2)) * (Math.PI / 2), C = Math.cos(turnBy), N = Math.sin(turnBy), Y = R * (1 - C) + Math.max(0, past - (R * Math.PI) / 2), Z = past ? z1 + R * N : u;
          return moved((s, off, z) => { const y = off * side - t, d = z - c; return [s, side * (t + Y + y * C + d * N), Z + d * C - y * N]; });
        } });
      }
      break;
    }
    case "roller": {
      fixed.push({ mat: "light", solid: box(a - 40, b + 40, side * t, side * (t + 280), z1, z1 + 280) }, ...[[a - 40, a], [b, b + 40]].map(([p, q]): JoineryPart => ({ mat: "light", solid: box(p, q, side * t, side * (t + 60)) })));
      const k = 12;
      leaves.push({ parts: Array.from({ length: k }, (_, i): JoineryPart => ({ mat: "alu", solid: box(a, b, side * (t + 5), side * (t + 30), z0 + (o.h * i) / k, z0 + (o.h * (i + 1)) / k) })), at: (open) => moved((s, off, z) => [s, off, z1 - (z1 - z) * (1 - 0.95 * open)]) });
      break;
    }
    case "opening": break;
    case "bay": {
      const out = side * (t + Math.min(700, o.w * 0.3)), i = Math.min(500, o.w * 0.22), pts: Pt[] = [along(w, a, side * t), along(w, a + i, out), along(w, b - i, out), along(w, b, side * t)];
      fixed.push({ mat: "frame", solid: raise(pts, z0 - 80, z0) }, { mat: "frame", solid: raise(pts, z1, z1 + 80) });
      for (let q = 0; q < 3; q++) { const d = sub(pts[q + 1], pts[q]), len = Math.hypot(...d), u: Pt = [d[0] / len, d[1] / len], v: Pt = [-u[1] * 8, u[0] * 8], g0: Pt = [pts[q][0] + u[0] * 30, pts[q][1] + u[1] * 30], g1: Pt = [pts[q + 1][0] - u[0] * 30, pts[q + 1][1] - u[1] * 30]; fixed.push({ mat: "glass", glass: true, solid: raise([g0, g1, [g1[0] + v[0], g1[1] + v[1]], [g0[0] + v[0], g0[1] + v[1]]], z0, z1) }); }
      for (const p of pts) fixed.push({ mat: "frame", solid: raise([[p[0] - 25, p[1] - 25], [p[0] + 25, p[1] - 25], [p[0] + 25, p[1] + 25], [p[0] - 25, p[1] + 25]], z0, z1) });
      break;
    }
    case "slider": fixed.push(...pane(o.at - 30, b, -lap / 2)); leaves.push({ parts: pane(a, o.at + 30, lap / 2), at: slide(o.w / 2 - 50) }); break;
    case "sash": fixed.push(...pane(a, b, -lap / 2, z0 + o.h / 2 - 20, z1)); leaves.push({ parts: pane(a, b, lap / 2, z0, z0 + o.h / 2 + 20), at: slide(0, o.h / 2 - 60) }); break;
    case "casement": {
      const k = Math.max(1, Math.round(o.w / 700)), each = o.w / k;
      for (let i = 0; i < k; i++) { const s0 = a + each * i, left = k > 1 ? i % 2 === 0 : !o.hinge; leaves.push({ parts: pane(s0, s0 + each, 0), at: swing(left ? s0 : s0 + each, left ? 1 : -1, side * 25, side, 70) }); }
      break;
    }
    default: { const k = o.kind === "fixed" ? 1 : Math.max(1, Math.round(o.w / 1200)); for (let i = 0; i < k; i++) fixed.push(...pane(a + (o.w * i) / k, a + (o.w * (i + 1)) / k, 0)); }
  }
  if (o.sill > 200 && o.kind !== "bay") for (const k of [-1, 1]) fixed.push({ mat: "frame", fine: true, solid: box(a - 30, b + 30, k * 25, k * (t + 30), z0 - 25, z0 + 2) });
  return { fixed, leaves };
}
/** Whether it has anything to open. */
export const opens = (k: Opening["kind"]) => !["opening", "fixed", "bay", "full", "strip"].includes(k);
