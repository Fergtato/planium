import { BufferAttribute, BufferGeometry, Color } from "three";
import type { ItemDef } from "../../shared/plan.ts";
import { MODELS } from "../catalogue/models.ts";
import type { Palette } from "./geo.ts";
import { MATERIALS } from "./materials.ts";
import { madeOf } from "./real.ts";

/*
 * The models made in Blender (tools/models). A file holds triangles, the
 * lines of the drawing, and the parts that move. Here that becomes geometry
 * for whichever look is on.
 */
export type Look = "flat" | "shaded" | "real";
export interface Move { name: string; kind: "hinge" | "slide"; axis: [number, number, number]; at: [number, number, number]; by: number }
type Run = [material: string, from: number, count: number];
export interface Model {
  size: [number, number, number]; keep?: [number, number, number]; colours?: Record<string, number>;
  groups: { move?: Move; fill: Run[]; hard: Run[]; soft: Run[] }[];
  /** Metres, y up. */
  pos: Float32Array; nor: Int8Array; idx: Uint16Array | Uint32Array; hard: Float32Array; soft: Float32Array;
}

export function readModel(buf: ArrayBuffer): Model {
  const len = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len))) as { v: number; q: number; n: number; i: number; hard: number; soft: number } & Pick<Model, "size" | "keep" | "colours" | "groups">;
  if (head.v !== 1) throw new Error("A model this version can't read.");
  let at = 4 + len;
  const wide = head.n > 65535, idx = wide ? new Uint32Array(buf.slice(at, at + head.i * 4)) : new Uint16Array(buf.slice(at, at + head.i * 2)), k = head.q / 1000;
  at += head.i * (wide ? 4 : 2);
  const real = (n: number) => { const s = new Int16Array(buf.slice(at, at + n * 2)), f = new Float32Array(n); for (let i = 0; i < n; i++) f[i] = s[i] * k; at += n * 2; return f; };
  const pos = real(head.n * 3), hard = real(head.hard * 6), soft = real(head.soft * 12), nor = new Int8Array(buf.slice(at, at + head.n * 3));
  return { size: head.size, keep: head.keep, colours: head.colours, groups: head.groups, pos, nor, idx, hard, soft };
}

/** Where a point along one side goes when that side changes from a to b: `keep` at each end stays as it was. */
export function stretch(a: number, b: number, keep: number): (v: number) => number {
  if (a === b) return (v) => v;
  if (b <= keep * 2 || a <= keep * 2) return (v) => (v * b) / a;
  const inner = a / 2 - keep, k = (b / 2 - keep) / inner, by = (b - a) / 2;
  return (v) => (v > inner ? v + by : v < -inner ? v - by : v * k);
}
/** A model at another size, its legs, edges and handles left as they are. */
export function resized(m: Model, w: number, d: number, h: number): Model {
  const [kw, kd, kh] = m.keep ?? [0, 0, 0], fx = stretch(m.size[0] / 1000, w / 1000, kw / 1000), fz = stretch(m.size[1] / 1000, d / 1000, kd / 1000);
  // Height keeps both ends too, measured from the middle.
  const H = m.size[2] / 1000, fy0 = stretch(H, h / 1000, kh / 1000), fy = (v: number) => fy0(v - H / 2) + h / 2000;
  const go = (l: Float32Array) => { const o = new Float32Array(l.length); for (let i = 0; i < l.length; i += 3) { o[i] = fx(l[i]); o[i + 1] = fy(l[i + 1]); o[i + 2] = fz(l[i + 2]); } return o; };
  const mm = (f: (v: number) => number, v: number) => f(v / 1000) * 1000;
  return { ...m, size: [w, d, h], pos: go(m.pos), hard: go(m.hard), soft: go(m.soft), groups: m.groups.map((g) => (g.move ? { ...g, move: { ...g.move, at: [mm(fx, g.move.at[0]), mm(fy, g.move.at[1]), mm(fz, g.move.at[2])] } } : g)) };
}

/** What one thing to draw is made of. */
export interface Drawn { body: BufferGeometry | null; glass: BufferGeometry | null; lines: BufferGeometry | null }
export interface Dressed {
  /** Everything shut, as one thing to draw. */
  whole: Drawn;
  /** The same in pieces, for when something is open: what stays put first, then each part that moves. */
  parts(): (Drawn & { group: number; move?: Move })[];
  /** Which group a triangle of `whole` belongs to. */
  groupAt(glass: boolean, triangle: number): number;
  moves: { group: number; move: Move }[];
  /** Every line, whatever the look, for the outline of what's selected. */
  outline(): BufferGeometry | null;
  /** The same without the parts that move, for while they're open. */
  still(): BufferGeometry | null;
  dispose(): void;
}

/** The geometry for one look. */
export function dressModel(m: Model, look: Look, p: Palette, accent: boolean): Dressed {
  const n = m.pos.length / 3, top = m.size[2] / 1000, col = new Float32Array(n * 4), surf = look === "real" ? new Uint8Array(n * 4) : null, c = new Color(), low = new Color(), hi = new Color();
  for (const g of m.groups) for (const [name, from, count] of g.fill) {
    const mat = MATERIALS[name] ?? MATERIALS.grey, own = m.colours?.[name];
    if (surf) {
      let a = n, b = 0;
      for (let i = from; i < from + count; i++) { a = Math.min(a, m.idx[i]); b = Math.max(b, m.idx[i]); }
      if (!count) continue;
      // Marked by the person: its main surfaces take on the accent, and stay the stuff they are.
      const marked = accent && mat.tone > 0.4 && mat.clear === undefined && !mat.glow ? c.setHex(own ?? mat.colour).lerp(p.accent, 0.6).getHex() : own;
      madeOf(col, surf, name, a, b + 1, marked);
      continue;
    }
    if (look === "shaded") { if (accent && mat.tone > 0.4) { hi.copy(p.tealTop); low.copy(p.tealBottom); } else { hi.copy(p.faceDim).lerp(p.paleTop, mat.tone); low.copy(p.faceDim).lerp(p.face, mat.tone); } }
    for (let i = from; i < from + count; i++) {
      const v = m.idx[i];
      if (look === "flat") c.copy(p.face); else c.copy(low).lerp(hi, Math.max(0, Math.min(1, m.pos[v * 3 + 1] / top)) ** 1.4);
      col[v * 4] = c.r; col[v * 4 + 1] = c.g; col[v * 4 + 2] = c.b; col[v * 4 + 3] = 1;
    }
  }
  // All the pieces share their points; each has its own list of triangles.
  const pos = new BufferAttribute(m.pos, 3), nor = new BufferAttribute(m.nor, 3, true), colour = new BufferAttribute(col, 4), s = surf && new BufferAttribute(surf, 4, true), made: BufferGeometry[] = [];
  const clear = (r: Run) => MATERIALS[r[0]]?.clear !== undefined, solid = (r: Run) => !clear(r) && (look === "real" || !MATERIALS[r[0]]?.only);
  const body = (runs: Run[]) => {
    const size = runs.reduce((a, r) => a + r[2], 0);
    if (!size) return null;
    const idx = new (m.idx.constructor as Uint32ArrayConstructor)(size);
    let at = 0;
    for (const [, from, count] of runs) { idx.set(m.idx.subarray(from, from + count), at); at += count; }
    const g = new BufferGeometry();
    g.setAttribute("position", pos); g.setAttribute("normal", nor); g.setAttribute("color", colour);
    if (s) g.setAttribute("surf", s);
    g.setIndex(new BufferAttribute(idx, 1));
    made.push(g);
    return g;
  };
  const lines = (groups: Model["groups"]) => {
    const count = (k: "hard" | "soft") => groups.reduce((a, g) => a + g[k].reduce((q, r) => q + r[2], 0), 0), N = (count("hard") + count("soft")) * 6;
    if (!N) return null;
    const P = new Float32Array(N), O = new Float32Array(N), A = new Float32Array(N), B = new Float32Array(N), C = new Float32Array(N);
    let at = 0;
    const tint = (name: string) => { const k = accent ? p.lineTeal : clear([name, 0, 0]) ? p.lineDim : p.line; for (let i = at; i < at + 6; i += 3) { C[i] = k.r; C[i + 1] = k.g; C[i + 2] = k.b; } };
    for (const g of groups) {
      for (const [name, from, size] of g.hard) for (let i = from; i < from + size; i++) { P.set(m.hard.subarray(i * 6, i * 6 + 6), at); tint(name); at += 6; }
      for (const [name, from, size] of g.soft) for (let i = from; i < from + size; i++) {
        const q = m.soft.subarray(i * 12, i * 12 + 12);
        P.set(q.subarray(0, 6), at); O.set(q.subarray(3, 6), at); O.set(q.subarray(0, 3), at + 3);
        for (const o of [0, 3]) { A.set(q.subarray(6, 9), at + o); B.set(q.subarray(9, 12), at + o); }
        tint(name); at += 6;
      }
    }
    const l = new BufferGeometry();
    for (const [name, a] of [["position", P], ["color", C], ["other", O], ["sideA", A], ["sideB", B]] as const) l.setAttribute(name, new BufferAttribute(a, 3));
    made.push(l);
    return l;
  };
  const piece = (groups: Model["groups"]): Drawn => ({ body: body(groups.flatMap((g) => g.fill.filter(solid))), glass: body(groups.flatMap((g) => g.fill.filter(clear))), lines: look === "real" ? null : lines(groups) });
  const whole = piece(m.groups), moves = m.groups.flatMap((g, group) => (g.move ? [{ group, move: g.move }] : []));
  let parts: ReturnType<Dressed["parts"]> | null = null, outline: BufferGeometry | null | undefined, still: BufferGeometry | null | undefined;
  return {
    whole, moves,
    parts: () => (parts ??= [{ group: -1, ...piece(m.groups.filter((g) => !g.move)) }, ...moves.map(({ group, move }) => ({ group, move, ...piece([m.groups[group]]) }))]),
    groupAt: (glass, triangle) => {
      let at = triangle * 3;
      for (let i = 0; i < m.groups.length; i++) for (const r of m.groups[i].fill) if (glass ? clear(r) : solid(r)) { if (at < r[2]) return i; at -= r[2]; }
      return -1;
    },
    outline: () => (outline !== undefined ? outline : (outline = whole.lines ?? lines(m.groups))),
    still: () => (still !== undefined ? still : (still = moves.length ? lines(m.groups.filter((g) => !g.move)) : whole.lines ?? lines(m.groups))),
    dispose: () => { for (const g of made) g.dispose(); },
  };
}

/* ----------------------------------------------------------------- fetching */

const have = new Map<string, Model | Promise<Model | null> | null>();
/** The model if it's here. If not, it's fetched and `ready` is called, once, when it has come. */
export function modelOf(def: Pick<ItemDef, "id">, ready: () => void): Model | null {
  const hash = MODELS[def.id];
  if (!hash) return null;
  const now = have.get(def.id);
  if (now && !(now instanceof Promise)) return now;
  if (now === null) return null;
  const wait = now ?? fetch(`/models/${def.id}.bin?${hash}`).then(async (r) => { if (!r.ok) throw new Error(String(r.status)); return readModel(await r.arrayBuffer()); }).catch(() => null).then((m) => {
    // A lost connection gets another go in a while; until then the plain shape stands in.
    have.set(def.id, m);
    if (!m) setTimeout(() => have.delete(def.id), 20_000);
    return m;
  });
  have.set(def.id, wait);
  void wait.then((m) => { if (m) ready(); });
  return null;
}
/** It's on its way, as opposed to not being there to fetch. */
export const coming = (id: string) => have.get(id) instanceof Promise;
/** Waits for these models, for a file export. */
export async function fetchModels(ids: string[]): Promise<Map<string, Model>> {
  const out = new Map<string, Model>();
  await Promise.all([...new Set(ids)].filter((id) => MODELS[id]).map(async (id) => { modelOf({ id }, () => undefined); const m = await have.get(id); if (m) out.set(id, m); }));
  return out;
}
