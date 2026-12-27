import type { Floor, ItemDef, Opening, Plan, Roof, Stair } from "../../shared/plan.ts";
import { floorBase, SLAB } from "../../shared/plan.ts";
import { defOf } from "../catalogue/index.ts";
import { zOf } from "../editor/ops.ts";
import { ROOF_THICK, roofEnds, roofFaces, slopeAt } from "./roof.ts";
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

/** An outline raised from z0 to z1. */
export function raise(poly: Pt[], z0: number, z1: number, lines = true): Solid {
  const p = area(poly) < 0 ? [...poly].reverse() : poly, s = none();
  s.faces.push([...p].reverse().map((q) => up(q, z0)), p.map((q) => up(q, z1)));
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length];
    if (dist(a, b) < 0.01) return;
    s.faces.push([up(a, z0), up(b, z0), up(b, z1), up(a, z1)]);
    if (lines) s.edges.push([up(a, z0), up(b, z0)], [up(a, z1), up(b, z1)], [up(a, z0), up(a, z1)]);
  });
  return s;
}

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

/** The leaf, frame and glass of a door or window, standing on z = 0 of its floor. */
export function openingSolid(w: WallShape, o: Opening): { body: Solid; glass: Solid } {
  const body: Solid[] = [], glass: Solid[] = [], t = w.wall.t / 2, a = o.at - o.w / 2, b = o.at + o.w / 2, side = o.flip ? -1 : 1, z0 = o.sill, z1 = o.sill + o.h, hinge = o.hinge ? b : a, dir = o.hinge ? -1 : 1;
  const P = (s: number, off: number) => along(w, s, off);
  const box = (s0: number, s1: number, o0: number, o1: number, za = z0, zb = z1) => raise([P(s0, o0), P(s1, o0), P(s1, o1), P(s0, o1)], za, zb);
  /** A leaf standing open, square to the wall. */
  const leaf = (at: number, d: number, width: number, za: number, zb: number, glazed: boolean) => {
    const f = side * t, e = side * (t + width - 5), s1 = at + d * 40;
    if (!glazed) { body.push(box(at, s1, f, e, za, zb)); body.push(box(at + d * 40, at + d * 75, e - side * 90, e - side * 60, za + (zb - za) * 0.48, za + (zb - za) * 0.48 + 20)); return; }
    const m = 90;
    body.push(box(at, s1, f, f + side * m, za, zb), box(at, s1, e - side * m, e, za, zb), box(at, s1, f + side * m, e - side * m, za, za + m * 2), box(at, s1, f + side * m, e - side * m, zb - m, zb));
    glass.push(box(at + d * 16, at + d * 24, f + side * m, e - side * m, za + m * 2, zb - m));
  };
  /** A framed pane in the line of the wall. */
  const pane = (s0: number, s1: number, off: number, za = z0, zb = z1, m = 45) => {
    body.push(box(s0, s0 + m, off - 25, off + 25, za, zb), box(s1 - m, s1, off - 25, off + 25, za, zb), box(s0 + m, s1 - m, off - 25, off + 25, za, za + m), box(s0 + m, s1 - m, off - 25, off + 25, zb - m, zb));
    glass.push(box(s0 + m, s1 - m, off - 5, off + 5, za + m, zb - m));
  };
  const lap = Math.min(30, t * 0.6), n = Math.max(1, Math.round(o.w / 1200));
  switch (o.kind) {
    case "single": case "glazed": leaf(hinge, dir, o.w, z0, z1, o.kind === "glazed"); break;
    case "stable": leaf(hinge, dir, o.w, z0, z0 + o.h * 0.48, false); leaf(hinge, dir, o.w, z0 + o.h * 0.48 + 15, z1, false); break;
    case "double": case "french": leaf(a, 1, o.w / 2, z0, z1, o.kind === "french"); leaf(b, -1, o.w / 2, z0, z1, o.kind === "french"); break;
    case "sliding": pane(a, o.at + 40, side * lap, z0, z1, 60); pane(o.at - 40, b, -side * lap, z0, z1, 60); break;
    case "pocket": body.push(box(o.hinge ? b - o.w * 0.55 : a, o.hinge ? b : a + o.w * 0.55, -20, 20)); break;
    case "bifold": {
      const k = Math.max(2, Math.round(o.w / 900)), each = o.w / k;
      for (let i = 0; i < k; i++) { const s = hinge + dir * i * each * 0.18; body.push(raise([P(s, side * t), P(s + dir * 40, side * t), P(s + dir * (each * 0.18 + 40), side * (t + each * 0.98)), P(s + dir * each * 0.18, side * (t + each * 0.98))].slice(0) as Pt[], z0, z1)); }
      break;
    }
    case "garage": case "roller": { const k = o.kind === "garage" ? 4 : 9, d = o.kind === "garage" ? 45 : 25; for (let i = 0; i < k; i++) body.push(box(a, b, side * t, side * (t - d), z0 + (o.h * i) / k, z0 + (o.h * (i + 1)) / k)); if (o.kind === "roller") body.push(box(a - 40, b + 40, side * t, side * (t + 280), z1, z1 + 280)); break; }
    case "opening": break;
    case "bay": {
      const out = side * (t + Math.min(700, o.w * 0.3)), i = Math.min(500, o.w * 0.22), pts: Pt[] = [P(a, side * t), P(a + i, out), P(b - i, out), P(b, side * t)];
      body.push(raise(pts, z0 - 80, z0), raise(pts, z1, z1 + 80));
      for (let q = 0; q < 3; q++) { const u = unit(sub(pts[q + 1], pts[q])), v: Pt = [-u[1] * 8, u[0] * 8], g: Pt[] = [add(pts[q], u, 30), add(pts[q + 1], u, -30)]; glass.push(raise([g[0], g[1], add(g[1], v), add(g[0], v)], z0, z1)); }
      for (const p of pts) body.push(raise([[p[0] - 25, p[1] - 25], [p[0] + 25, p[1] - 25], [p[0] + 25, p[1] + 25], [p[0] - 25, p[1] + 25]], z0, z1));
      break;
    }
    case "slider": pane(a, o.at + 30, lap / 2); pane(o.at - 30, b, -lap / 2); break;
    case "sash": pane(a, b, lap / 2, z0, z0 + o.h / 2 + 20); pane(a, b, -lap / 2, z0 + o.h / 2 - 20, z1); break;
    default: { const k = o.kind === "casement" ? Math.max(1, Math.round(o.w / 700)) : o.kind === "fixed" ? 1 : n; for (let i = 0; i < k; i++) pane(a + (o.w * i) / k, a + (o.w * (i + 1)) / k, 0); }
  }
  return { body: join(body), glass: join(glass) };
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
    return [i.x + p[0] + d[0] * k, i.y + p[1] + d[1] * k, f.height + s.z + ROOF_THICK / 1 - along_ * n + over * c];
  };
}

export interface Piece { name: string; faces: V3[][]; edges: [V3, V3][]; glass?: boolean }
/** Everything as solids in one space, for files. `only` keeps one floor. */
export function pieces(plan: Plan, o: { only?: string; roofs?: boolean } = {}): Piece[] {
  const out: Piece[] = [];
  plan.floors.forEach((f, n) => {
    if (o.only && f.id !== o.only) return;
    const base = o.only ? 0 : floorBase(plan, f.id), s = shapes(f), turns = corners(f);
    const put = (name: string, x: Solid, z = 0, glass = false) => { const lift = (p: V3): V3 => [p[0], p[1], p[2] + z + base]; if (x.faces.length) out.push({ name: plan.floors.length > 1 && !o.only ? `${f.name} ${name}` : name, faces: x.faces.map((q) => q.map(lift)), edges: x.edges.map(([a, b]) => [lift(a), lift(b)]), glass }); };
    for (const w of s.walls.values()) put("Wall", wallSolid(w, f.openings, w.wall.h ?? f.height, turns));
    for (const j of s.joints) if (Math.abs(area(j)) > 1) put("Wall", raise(j, 0, f.height, false));
    for (const x of f.openings) { const w = s.walls.get(x.wall); if (!w) continue; const { body, glass } = openingSolid(w, x); put("Opening", body); put("Glass", glass, 0, true); }
    // Under a ground floor, a thin plate; above, the real thickness.
    for (const p of s.outer.filter((q) => Math.abs(area(q)) > 1e5)) put("Floor", raise(p, n && !o.only ? -SLAB : -50, 0, false));
    for (const x of f.stairs) put("Stairs", stairSolid(x, f.height + SLAB));
    for (const i of f.items) {
      if (i.roof && !o.roofs) continue;
      const def = defOf(plan, i), at = placeOf(plan, f, i, def), flip = !!i.mirror;
      for (const glassy of [false, true]) {
        const sol = join(def.parts.filter((p) => (p.tone === "glass") === glassy).map(solid));
        put(i.name || def.name, { faces: sol.faces.map((q) => { const m = q.map(at); return flip ? m.reverse() : m; }), edges: sol.edges.map(([a, b]) => [at(a), at(b)]) }, 0, glassy);
      }
    }
    if (o.roofs) for (const r of plan.roofs) if (r.floor === f.id) { const { cover, ends } = roofSolid(r); put("Roof", cover, f.height); put("Gable", ends, f.height); }
  });
  return out;
}
