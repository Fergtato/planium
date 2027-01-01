import { BufferGeometry, Color, Float32BufferAttribute, Matrix4, ShapeUtils, Vector2, Vector3 } from "three";
import type { Floor, Item, ItemDef, Part, Plan } from "../../shared/plan.ts";
import { placeOf } from "../geometry/build.ts";
import { solid, type Soft, type V3 } from "../geometry/solid.ts";
import { area, type Pt } from "../geometry/vec.ts";

/*
 * Plan solids (millimetres, y down the page, z up) as three.js geometry
 * (metres, y up). Swapping the two axes mirrors everything, so triangles are
 * wound the other way round on the way through.
 */
export const M = 0.001;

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

export interface Paint { face: (p: V3) => Color; line?: Color }
/** Collects faces and lines, then makes one geometry of each. */
export class Pile {
  private pos: number[] = []; private col: number[] = []; private lp: number[] = []; private lc: number[] = []; private lo: number[] = []; private la: number[] = []; private lb: number[] = [];
  faces(faces: V3[][], colour: Color | ((p: V3) => Color)) {
    for (const f of faces) for (const [a, b, c] of triangles(f)) for (const p of [a, c, b]) { this.pos.push(p[0] * M, p[2] * M, p[1] * M); const k = typeof colour === "function" ? colour(p) : colour; this.col.push(k.r, k.g, k.b); }
    return this;
  }
  lines(edges: [V3, V3][], colour: Color) {
    for (const [a, b] of edges) { this.lp.push(a[0] * M, a[2] * M, a[1] * M, b[0] * M, b[2] * M, b[1] * M); for (let i = 0; i < 2; i++) this.lc.push(colour.r, colour.g, colour.b); }
    return this;
  }
  /** Lines for rounded surfaces, drawn only where they're the outline. */
  soft(edges: Soft[], colour: Color) {
    const put = (l: number[], p: V3) => l.push(p[0] * M, p[2] * M, p[1] * M);
    // Lines before these have no side points, which means always drawn.
    for (const l of [this.lo, this.la, this.lb]) while (l.length < this.lp.length) l.push(0);
    for (const [a, b, c, d] of edges) for (const [p, q] of [[a, b], [b, a]]) { put(this.lp, p); put(this.lo, q); put(this.la, c); put(this.lb, d); this.lc.push(colour.r, colour.g, colour.b); }
    return this;
  }
  get hasFaces() { return this.pos.length > 0; }
  get hasLines() { return this.lp.length > 0; }
  get linePoints() { return this.lp; }
  mesh(): BufferGeometry { const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(this.pos, 3)); g.setAttribute("color", new Float32BufferAttribute(this.col, 3)); g.computeVertexNormals(); return g; }
  line(): BufferGeometry { const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(this.lp, 3)); g.setAttribute("color", new Float32BufferAttribute(this.lc, 3));
    if (this.lo.length) { for (const [n, l] of [["other", this.lo], ["sideA", this.la], ["sideB", this.lb]] as const) { while (l.length < this.lp.length) l.push(0); g.setAttribute(n, new Float32BufferAttribute(l, 3)); } }
    return g; }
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

/** An item's place as one matrix: turn, size, mirror, and lean on a roof. */
export function itemMatrix(plan: Plan, f: Floor, i: Item, def: ItemDef): Matrix4 {
  const at = placeOf(plan, f, i, def), v = (p: V3) => { const q = at(p); return new Vector3(q[0] * M, q[2] * M, q[1] * M); };
  const o = v([0, 0, 0]), x = v([1000, 0, 0]).sub(o), y = v([0, 0, 1000]).sub(o), z = v([0, 1000, 0]).sub(o);
  return new Matrix4().makeBasis(x, y, z).setPosition(o);
}

export interface Palette {
  back: Color; ground: Color; grid: Color; boards: Color; wall: Color; wallLine: Color; area: Color; areaLine: Color;
  face: Color; faceDim: Color; paleTop: Color; paleBottom: Color; tealTop: Color; tealBottom: Color; line: Color; lineDim: Color; lineTeal: Color; glass: Color; ink: Color; accent: Color;
}

/** A tree as a line drawing: each branch forks, a little shorter and wider apart each time. The same item always grows the same way. */
export function branches(def: ItemDef): [V3, V3][] {
  const out: [V3, V3][] = [], R = Math.min(def.w, def.d) / 2, small = def.h < 1500, conifer = /evergreen/.test(def.tags ?? "");
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const inBounds = (p: V3): V3 => { const r = Math.hypot(p[0], p[1]), k = r > R ? R / r : 1; return [p[0] * k, p[1] * k, Math.min(def.h, Math.max(0, p[2]))]; };
  if (conifer) {
    out.push([[0, 0, 0], [0, 0, def.h]]);
    for (let i = 0; i < 26; i++) {
      const t = 0.14 + (i / 26) * 0.84, z = def.h * t, reach = R * (1 - t) * 1.05;
      for (let j = 0; j < 6; j++) { const a = (j / 6) * Math.PI * 2 + i * 0.55, tip: V3 = [Math.cos(a) * reach, Math.sin(a) * reach, z - reach * 0.35]; out.push([[0, 0, z], inBounds(tip)]); }
    }
    return out;
  }
  const grow = (from: V3, dir: V3, len: number, depth: number) => {
    const to = inBounds([from[0] + dir[0] * len, from[1] + dir[1] * len, from[2] + dir[2] * len]);
    out.push([from, to]);
    if (!depth) return;
    const n = depth > 3 ? 3 : 2, off = rnd() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const a = off + (i / n) * Math.PI * 2 + rnd() * 0.7, lean = 0.5 + rnd() * 0.35, d: V3 = [dir[0] * 0.75 + Math.cos(a) * lean, dir[1] * 0.75 + Math.sin(a) * lean, dir[2] * 0.75 + 0.18], l = Math.hypot(...d);
      grow(to, [d[0] / l, d[1] / l, d[2] / l], len * (0.72 + rnd() * 0.12), depth - 1);
    }
  };
  if (small) for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, d = 0.75; grow([0, 0, 0], [Math.cos(a) * d, Math.sin(a) * d, 0.66], def.h * 0.42, 3); }
  else grow([0, 0, 0], [0, 0, 1], def.h * 0.3, 6);
  return out;
}
export const isTree = (d: ItemDef) => /\bfoliage\b/.test(d.tags ?? "");

export interface ItemGeo { body: BufferGeometry | null; glass: BufferGeometry | null; lines: BufferGeometry }
export function itemGeometry(def: ItemDef, p: Palette, accent: boolean, shaded: boolean): ItemGeo {
  const body = new Pile(), glass = new Pile(), mix = new Color();
  const of = (part: Part): Color | ((q: V3) => Color) => {
    if (!shaded) return p.face;
    if (part.tone !== "hi") return part.tone === "dim" ? p.faceDim : p.face;
    // Bright at the top, falling away to dark at the floor.
    const [top, bottom] = accent ? [p.tealTop, p.tealBottom] : [p.paleTop, p.paleBottom];
    return (q) => mix.copy(bottom).lerp(top, Math.max(0, Math.min(1, q[2] / def.h)) ** 1.6);
  };
  for (const part of def.parts) {
    const s = solid(part), line = accent ? p.lineTeal : part.tone === "dim" || part.tone === "glass" ? p.lineDim : p.line;
    (part.tone === "glass" ? glass : body).faces(s.faces, part.tone === "glass" ? p.glass : of(part));
    if (!isTree(def)) body.lines(s.edges, line).soft(s.soft, line);
  }
  if (isTree(def)) body.lines(branches(def), p.line);
  return { body: body.hasFaces ? body.mesh() : null, glass: glass.hasFaces ? glass.mesh() : null, lines: body.line() };
}

/** Evenly spaced lines across an outline, for boards and paving. */
export function hatch(poly: Pt[], gap: number, across: boolean): [Pt, Pt][] {
  const k = across ? 0 : 1, o = across ? 1 : 0, lo = Math.min(...poly.map((p) => p[k])), hi = Math.max(...poly.map((p) => p[k])), out: [Pt, Pt][] = [];
  for (let at = Math.ceil((lo + 1) / gap) * gap, n = 0; at < hi && n < 600; at += gap, n++) {
    const x: number[] = [];
    poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length]; if (a[k] > at !== b[k] > at) x.push(a[o] + ((at - a[k]) / (b[k] - a[k])) * (b[o] - a[o])); });
    x.sort((a, b) => a - b);
    for (let i = 0; i + 1 < x.length; i += 2) out.push(across ? [[at, x[i]], [at, x[i + 1]]] : [[x[i], at], [x[i + 1], at]]);
  }
  return out;
}
