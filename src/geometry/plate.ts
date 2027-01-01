import { ShapeUtils, Vector2 } from "three";
import type { V3 } from "./solid.ts";
import { area, type Pt } from "./vec.ts";

/** A flat face as triangles, whatever its shape. */
export function triangles(f: V3[]): [V3, V3, V3][] {
  if (f.length === 3) return [[f[0], f[1], f[2]]];
  let nx = 0, ny = 0, nz = 0;
  f.forEach((a, i) => { const b = f[(i + 1) % f.length]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); });
  const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), [u, v, up] = ax > ay && ax > az ? [1, 2, nx] : ay > az ? [2, 0, ny] : [0, 1, nz];
  const flat = f.map((p) => new Vector2(p[u], p[v]));
  const out = f.length === 4 && convex(flat) ? [[0, 1, 2], [0, 2, 3]] : ShapeUtils.triangulateShape(flat, []);
  return out.map(([a, b, c]) => {
    const s = (flat[b].x - flat[a].x) * (flat[c].y - flat[a].y) - (flat[b].y - flat[a].y) * (flat[c].x - flat[a].x);
    return s * up < 0 ? [f[a], f[c], f[b]] : [f[a], f[b], f[c]];
  });
}
function convex(p: Vector2[]): boolean {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], c = p[(i + 2) % p.length], k = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(k) < 1e-9) continue;
    if (s && Math.sign(k) !== s) return false;
    s = Math.sign(k);
  }
  return true;
}


/** A flat plate with holes through it. */
export function plate(outline: Pt[], holes: Pt[][], z0: number, z1: number): V3[][] {
  const out = area(outline) < 0 ? [...outline].reverse() : outline, inn = holes.map((h) => (area(h) > 0 ? [...h].reverse() : h)), all = [...out, ...inn.flat()], v = (p: Pt) => new Vector2(p[0], p[1]);
  const faces: V3[][] = [];
  for (const [a, b, c] of ShapeUtils.triangulateShape(out.map(v), inn.map((h) => h.map(v)))) {
    const t = [all[a], all[b], all[c]], f = area(t) < 0 ? t.reverse() : t;
    faces.push(f.map(([x, y]): V3 => [x, y, z1]), [...f].reverse().map(([x, y]): V3 => [x, y, z0]));
  }
  for (const ring of [out, ...inn]) ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; faces.push([[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]]); });
  return faces;
}
