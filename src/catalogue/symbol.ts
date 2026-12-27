import type { ItemDef, Part } from "../../shared/plan.ts";
import { add, area, cross, sub, turn, type Pt } from "../geometry/vec.ts";

/*
 * An item's 2D symbol: every part seen from above, lowest first, so higher
 * ones cover what's under them.
 */
export interface Outline { pts: Pt[]; tone?: Part["tone"]; /** Inner detail, never filled. */ open?: boolean }

const circle = (n = 28): Pt[] => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * 2 * Math.PI) / 2, Math.sin((i / n) * 2 * Math.PI) / 2]);
const RING = circle(), SQUARE: Pt[] = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];

function hull(points: Pt[]): Pt[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: Pt[]) => list.reduce<Pt[]>((h, c) => {
    while (h.length > 1 && cross(sub(h[h.length - 1], h[h.length - 2]), sub(c, h[h.length - 2])) <= 1e-9) h.pop();
    h.push(c);
    return h;
  }, []);
  const a = half(p), b = half([...p].reverse());
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}

/** A part's own outline and how much its top differs, in shares of its box. */
export function ring(p: Part): Pt[] {
  if (p.s === "prism" && (p.plane ?? "top") === "top") return p.pts ?? SQUARE;
  if (p.s === "ball" || p.s === "cone" || (p.s === "cyl" && (p.axis ?? "z") === "z")) return RING;
  return SQUARE;
}

/** The extent of a part in its own y and z after leaning, relative to its middle. */
export function leaned(p: Part): Pt[] {
  if (!p.lean) return [];
  const r = (p.lean * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  // Positive lean tips the top towards the back.
  return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as Pt[]).map(([i, j]) => { const y = (i * p.d) / 2, z = (j * p.h) / 2; return [y * c - z * s, y * s + z * c]; });
}

export function symbol(def: ItemDef): Outline[] {
  const out: (Outline & { z: number })[] = [];
  for (const p of def.parts) {
    if (p.no2d) continue;
    const place = (q: Pt[]) => q.map((a) => add([p.x, p.y], turn(a, p.turn ?? 0)));
    const z = p.z + p.h;
    if (p.lean) {
      const ys = leaned(p).map((q) => q[0]);
      out.push({ z, tone: p.tone, pts: place(hull(ys.flatMap((y): Pt[] => [[-p.w / 2, y], [p.w / 2, y]]))) });
      continue;
    }
    const base = ring(p).map(([x, y]): Pt => [x * p.w, y * p.d]);
    out.push({ z, tone: p.tone, pts: place(base) });
    const top = p.s === "cone" ? (p.top ?? 0) : p.top;
    if (top !== undefined && top < 0.99 && p.s !== "ball") {
      const upper = base.map(([x, y]): Pt => [x * top, y * top]);
      if (top > 0.02) out.push({ z, open: true, tone: p.tone, pts: place(upper) });
      if (base.length === 4) base.forEach((b, i) => out.push({ z, open: true, tone: p.tone, pts: place([b, upper[i]]) }));
    }
  }
  out.sort((a, b) => a.z - b.z);
  if (!out.length) out.push({ z: 0, pts: SQUARE.map(([x, y]) => [x * def.w, y * def.d]) });
  return out.filter((o) => o.open || Math.abs(area(o.pts)) > 0.5).map(({ z: _z, ...o }) => o);
}
