import type { Floor, ItemDef, Opening, Plan, Roof, Stair } from "../../shared/plan.ts";
import { floorBase } from "../../shared/plan.ts";
import { defOf } from "../catalogue/index.ts";
import { zOf } from "../editor/ops.ts";
import { ROOF_THICK, roofEnds, roofFaces, slopeAt } from "./roof.ts";
import { fabric, stairRails } from "./fabric.ts";
import { joinery, raise } from "./joinery.ts";
import { stairRise, stairZ, wallSpan } from "./levels.ts";
import { solid, type Solid, type V3 } from "./solid.ts";
import { stairOpening, stairSteps } from "./stairs.ts";
import { add, area, dist, sub, turn, unit, type Pt } from "./vec.ts";
import { along, shapes, type WallShape } from "./walls.ts";
import { straight } from "./dims.ts";

/*
 * The building as plain solids in millimetres: x across, y down the page, z
 * up. The 3D view and every 3D export are made from these, so a wall is the
 * same wall everywhere.
 */
export const none = (): Solid => ({ faces: [], edges: [] });
const join = (list: Solid[]): Solid => ({ faces: list.flatMap((s) => s.faces), edges: list.flatMap((s) => s.edges) });
const up = (p: Pt, z: number): V3 => [p[0], p[1], z];

export { raise } from "./joinery.ts";

/* ------------------------------------------------------------------- walls */

/** Where the plan's walls turn a corner: only there do they have an upright line. */
export function corners(f: Floor): Set<string> {
  const s = shapes(f), key = (p: Pt) => `${Math.round(p[0])},${Math.round(p[1])}`;
  return new Set([...s.outer, ...s.rooms.flatMap((r) => [r.poly, ...r.holes])].flatMap((l) => straight(l).map(key)));
}

/** One wall with its doors and windows cut out, standing on z = 0. */
export function wallSolid(w: WallShape, openings: Opening[], h: number, turns: Set<string>): Solid {
  const s = none(), t = w.wall.t / 2, own = openings.filter((o) => o.wall === w.wall.id).map((o) => ({ a: o.at - o.w / 2, b: o.at + o.w / 2, z0: Math.min(o.sill, h), z1: Math.min(o.sill + o.h, h) })).filter((o) => o.z1 - o.z0 > 1).sort((p, q) => p.a - q.a);
  const quad = (a: Pt, b: Pt, z0: number, z1: number) => { if (z1 - z0 > 0.5 && dist(a, b) > 0.5) s.faces.push([up(a, z0), up(b, z0), up(b, z1), up(a, z1)]); };
  // Between the openings the wall is whole; at each opening there's what is under it and over it.
  const cuts = [null, ...own.flatMap((o) => [o.a, o.b]), null];
  const L = (c: number | null, end: 0 | 1) => (c === null ? w.left[end] : along(w, c, t)), R = (c: number | null, end: 0 | 1) => (c === null ? w.right[end] : along(w, c, -t));
  for (let i = 0; i < cuts.length - 1; i++) {
    const l0 = L(cuts[i], 0), l1 = L(cuts[i + 1], 1), r0 = R(cuts[i], 0), r1 = R(cuts[i + 1], 1), o = i % 2 ? own[(i - 1) / 2] : null;
    const spans: [number, number][] = o ? [[0, o.z0], [o.z1, h]] : [[0, h]];
    for (const [z0, z1] of spans) {
      if (z1 - z0 < 0.5) continue;
      quad(l1, l0, z0, z1);
      quad(r0, r1, z0, z1);
      s.faces.push([up(r0, z1), up(r1, z1), up(l1, z1), up(l0, z1)], [up(l0, z0), up(l1, z0), up(r1, z0), up(r0, z0)]);
      if (o) continue;
      const before = own[i / 2 - 1], after = own[i / 2];
      // The sides you see inside an opening.
      if (before) quad(l0, r0, before.z0, before.z1); else quad(l0, r0, 0, h);
      if (after) quad(r1, l1, after.z0, after.z1); else quad(r1, l1, 0, h);
    }
    if (o) {
      for (const [p, q] of [[l0, l1], [r0, r1]]) s.edges.push([up(p, o.z0), up(p, o.z1)], [up(q, o.z0), up(q, o.z1)], ...(o.z0 > 1 ? [[up(p, o.z0), up(q, o.z0)] as [V3, V3]] : []), ...(o.z1 < h - 1 ? [[up(p, o.z1), up(q, o.z1)] as [V3, V3]] : []));
      for (const [p, q] of [[l0, r0], [l1, r1]]) for (const z of [o.z0, o.z1]) if (z < h - 1) s.edges.push([up(p, z), up(q, z)]);
    }
  }
  const has = (p: Pt) => turns.has(`${Math.round(p[0])},${Math.round(p[1])}`);
  for (const face of [w.left, w.right]) {
    s.edges.push([up(face[0], h), up(face[1], h)]);
    // Feet of the wall, but not across a doorway.
    const other = face === w.left ? t : -t, stops: Pt[] = [face[0], ...own.filter((o) => o.z0 < 1).flatMap((o) => [along(w, o.a, other), along(w, o.b, other)]), face[1]];
    for (let i = 0; i < stops.length; i += 2) if (dist(stops[i], stops[i + 1]) > 1) s.edges.push([up(stops[i], 0), up(stops[i + 1], 0)]);
    for (const p of face) if (has(p)) s.edges.push([up(p, 0), up(p, h)]);
  }
  for (const [free, i] of [[w.freeA, 0], [w.freeB, 1]] as const) if (free) for (const z of [0, h]) s.edges.push([up(w.left[i], z), up(w.right[i], z)]);
  return s;
}

/** A door or window, shut, standing on z = 0 of its floor. */
export function openingSolid(w: WallShape, o: Opening): { body: Solid; glass: Solid } {
  const j = joinery(w, o), all = [...j.fixed, ...j.leaves.flatMap((l) => l.parts)].filter((p) => !p.fine);
  return { body: join(all.filter((p) => !p.glass).map((p) => p.solid)), glass: join(all.filter((p) => p.glass).map((p) => p.solid)) };
}

/* -------------------------------------------------- floors, stairs and roofs */

/** The structure between two storeys, with holes where stairs come up. */
export function slabSolid(f: Floor, below: Floor): { outline: Pt[]; holes: Pt[][] }[] {
  const holes = below.stairs.map(stairOpening);
  return shapes(f).outer.filter((o) => Math.abs(area(o)) > 1e5).map((o) => ({ outline: area(o) < 0 ? [...o].reverse() : o, holes }));
}
export function stairSolid(s: Stair, rise: number): Solid {
  const steps = stairSteps(s, rise), r = steps[0].top;
  // Each step is as thick as two, so the underside runs up with it.
  return join(steps.map((x) => raise(x.poly, Math.max(0, x.top - r * 2), x.top)));
}

/** A roof standing on z = 0, the wall tops. */
export function roofSolid(r: Roof): { cover: Solid; ends: Solid } {
  const cover = none(), ends = none(), lift = ([x, y, z]: V3): V3 => [x, y, z + ROOF_THICK], faces = roofFaces(r), key = (p: V3) => p.map(Math.round).join();
  const count = new Map<string, number>();
  for (const f of faces) f.forEach((a, i) => { const k = [key(a), key(f[(i + 1) % f.length])].sort().join("|"); count.set(k, (count.get(k) ?? 0) + 1); });
  for (const f of faces) {
    if (f.length > 2) cover.faces.push(f.map(lift), [...f].reverse());
    f.forEach((a, i) => {
      const b = f[(i + 1) % f.length];
      if (key(a) === key(b)) return;
      cover.edges.push([lift(a), lift(b)]);
      if (count.get([key(a), key(b)].sort().join("|")) === 1) { cover.faces.push([a, b, lift(b), lift(a)]); cover.edges.push([a, b], [a, lift(a)]); }
    });
  }
  const mid: Pt = [r.x, r.y];
  for (const e of roofEnds(r)) {
    // Thick like a wall, growing inwards.
    const a: Pt = [e[0][0], e[0][1]], b: Pt = [e[1][0], e[1][1]], u = unit(sub(b, a)), v: Pt = [-u[1] * 100, u[0] * 100], inn = (v[0] * (mid[0] - a[0]) + v[1] * (mid[1] - a[1])) > 0 ? v : ([-v[0], -v[1]] as Pt);
    const back = e.map(([x, y, z]): V3 => [x + inn[0], y + inn[1], z]), out = inn === v ? e : [...e].reverse(), bk = inn === v ? back : [...back].reverse();
    ends.faces.push(out, [...bk].reverse());
    out.forEach((p, i) => { const j = (i + 1) % out.length; ends.faces.push([out[j], p, bk[i], bk[j]]); ends.edges.push([p, out[j]]); });
  }
  return { cover, ends };
}

/* ------------------------------------------------------------------- items */

/** Takes a point of an item's own drawing to its place in the plan (z from the ground of its floor). */
export function placeOf(plan: Plan, f: Floor, i: Floor["items"][number], def: ItemDef): (p: V3) => V3 {
  const sx = ((i.mirror ? -1 : 1) * i.w) / def.w, sy = i.d / def.d, sz = i.h / def.h, roof = i.roof ? plan.roofs.find((r) => r.id === i.roof) : undefined;
  if (!roof) { const z0 = zOf(plan, i); return ([x, y, z]) => { const p = turn([x * sx, y * sy], i.rot); return [i.x + p[0], i.y + p[1], z0 + z * sz]; }; }
  const s = slopeAt(roof, i.x, i.y), a = (s.tilt * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a), d = s.down;
  return ([x, y, z]) => {
    const p = turn([x * sx, y * sy], i.rot), along_ = p[0] * d[0] + p[1] * d[1], over = z * sz;
    // Down the slope shortens and drops; standing off the slope leans outwards.
    const k = along_ * (c - 1) + over * n;
    return [i.x + p[0] + d[0] * k, i.y + p[1] + d[1] * k, (roof.z ?? f.height) + s.z + ROOF_THICK / 1 - along_ * n + over * c];
  };
}

export interface Piece { name: string; faces: V3[][]; edges: [V3, V3][]; glass?: boolean; /** What it's made of, from three/materials.ts. */ mat: string }
/** Everything as solids in one space, for files. `only` keeps one floor; `skip` leaves out items that have a real model. */
export function pieces(plan: Plan, o: { only?: string; roofs?: boolean; skip?: (def: ItemDef) => boolean } = {}): Piece[] {
  const out: Piece[] = [], several = plan.floors.length > 1 && !o.only;
  for (const f of plan.floors) {
    if (o.only && f.id !== o.only) continue;
    const base = o.only ? 0 : floorBase(plan, f.id), s = shapes(f), turns = corners(f);
    const put = (name: string, mat: string, x: Solid, z = 0, glass = false) => { const lift = (p: V3): V3 => [p[0], p[1], p[2] + z + base]; if (x.faces.length) out.push({ name: several ? `${f.name} ${name}` : name, mat, faces: x.faces.map((q) => q.map(lift)), edges: x.edges.map(([a, b]) => [lift(a), lift(b)]), glass }); };
    for (const w of s.walls.values()) { const { foot, h } = wallSpan(f, w); put("Wall", "wall", wallSolid(w, f.openings, h, turns)); if (foot < 0) put("Wall", "wall", raise(w.poly, foot, 0)); }
    for (const j of s.joints) if (Math.abs(area(j)) > 1) {
      const c = j.reduce((a, q) => add(a, q, 1 / j.length), [0, 0] as Pt), by = [...s.walls.values()].filter((w) => Math.min(dist(w.a, c), dist(w.b, c)) < w.wall.t * 1.5 + 50).map((w) => wallSpan(f, w));
      put("Wall", "wall", raise(j, Math.min(0, ...by.map((w) => w.foot)), by.map((w) => w.h).sort((a, b) => b - a)[Math.min(1, by.length - 1)] ?? f.height, false));
    }
    for (const x of f.openings) { const w = s.walls.get(x.wall); if (!w) continue; const { body, glass } = openingSolid(w, x); put("Opening", "frame", body); put("Glass", "glass", glass, 0, true); }
    for (const x of fabric(plan, f)) put({ slab: "Floor", floor: "Floor finish", deck: "Platform", rail: "Railing", ceiling: "Ceiling" }[x.kind], x.mat, x.solid, 0, !!x.glass);
    for (const x of f.stairs) { const rise = stairRise(plan, f, x), z = stairZ(f, x); put("Stairs", "tread", stairSolid(x, rise), z); if (x.rail) put("Railing", "powder", join(stairRails(x, rise)), z); }
    for (const i of f.items) {
      const def = defOf(plan, i);
      if ((i.roof && !o.roofs) || o.skip?.(def)) continue;
      const at = placeOf(plan, f, i, def), flip = !!i.mirror;
      for (const glassy of [false, true]) {
        const sol = join(def.parts.filter((p) => (p.tone === "glass") === glassy).map(solid));
        put(i.name || def.name, glassy ? "glass" : "light", { faces: sol.faces.map((q) => { const m = q.map(at); return flip ? m.reverse() : m; }), edges: sol.edges.map(([a, b]) => [at(a), at(b)]) }, 0, glassy);
      }
    }
    if (o.roofs) for (const r of plan.roofs) if (r.floor === f.id) { const { cover, ends } = roofSolid(r), z = r.z ?? f.height; put("Roof", "roof", cover, z); put("Gable", "wall", ends, z); }
  }
  return out;
}
