import type { Floor, Plan } from "../../shared/plan.ts";
import { clampOpenings, moveCorners } from "../geometry/edit.ts";
import { snapPoint, type Guide, type SnapOpts } from "../geometry/snap.ts";
import { MAX_RISE, stairSize } from "../geometry/stairs.ts";
import { add, clamp, dist, mod, onSegment, round, sub, turn, type Pt } from "../geometry/vec.ts";
import { shapes } from "../geometry/walls.ts";
import { floorOf, onFloor, turnSel, type Sel } from "./ops.ts";

/** The small squares on what's selected, and what dragging each does. */
export interface Handle { id: string; at: Pt; round?: boolean; ghost?: boolean; hint: string }

const SIDES: Record<string, Pt> = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
interface Box { x: number; y: number; rot: number; w: number; d: number }

export function handles(plan: Plan, f: Floor, sel: Sel[], k: number): Handle[] {
  if (sel.length !== 1) return [];
  const { kind, id } = sel[0], by = <T extends { id: string }>(l: T[]) => l.find((x) => x.id === id);
  const spin = (b: Box): Handle => ({ id: "turn", round: true, hint: "Turn", at: add([b.x, b.y], turn([0, -b.d / 2 - 30 / k], b.rot)) });
  const sides = (b: Box, list: string) => [...list].map((s): Handle => ({ id: s, hint: "Resize", at: add([b.x, b.y], turn([(SIDES[s][0] * b.w) / 2, (SIDES[s][1] * b.d) / 2], b.rot)) }));
  if (kind === "item") { const i = by(f.items); return i && !i.locked && !i.roof ? [spin(i), ...(Math.min(i.w, i.d) * k > 26 ? sides(i, "nesw") : [])] : []; }
  if (kind === "stair") { const s = by(f.stairs); if (!s) return []; const z = stairSize(s), b = { ...s, w: z.w, d: z.d }; return [spin(b), ...sides(b, s.kind === "straight" ? "ew" : s.kind === "spiral" ? "e" : "s")]; }
  if (kind === "roof") { const r = by(plan.roofs); return r ? [spin(r), ...sides(r, "nesw")] : []; }
  if (kind === "wall") { const w = by(f.walls); return w ? [w.a, w.b].flatMap((c) => { const x = f.corners.find((q) => q.id === c); return x ? [{ id: `c:${c}`, at: [x.x, x.y] as Pt, hint: "Move this corner" }] : []; }) : []; }
  if (kind === "opening") { const o = by(f.openings), w = o && shapes(f).walls.get(o.wall); return o && w ? [-1, 1].map((e) => ({ id: e < 0 ? "o0" : "o1", at: add(w.a, w.u, o.at + (e * o.w) / 2), hint: "Change the width" })) : []; }
  if (kind === "measure") { const m = by(f.measures); return m ? [{ id: "m1", at: [m.x1, m.y1], hint: "Move this end" }, { id: "m2", at: [m.x2, m.y2], hint: "Move this end" }] : []; }
  if (kind === "area" || kind === "deck") {
    const a = kind === "area" ? by(plan.areas) : by(f.decks ?? []);
    return a ? a.pts.flatMap((p, i): Handle[] => { const q = a.pts[(i + 1) % a.pts.length]; return [{ id: `p:${i}`, at: p, hint: "Move this corner" }, ...(dist(p, q) * k > 60 ? [{ id: `q:${i}`, ghost: true, at: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] as Pt, hint: "Add a corner" }] : [])]; }) : [];
  }
  return [];
}

function pull(b: Box, side: string, p: Pt, min: number, grid: number): Box {
  const v = SIDES[side], l = turn(sub(p, [b.x, b.y]), -b.rot), reach = l[0] * v[0] + l[1] * v[1], across = v[0] !== 0, half = (across ? b.w : b.d) / 2;
  const size = Math.max(min, Math.round((half + reach) / grid) * grid), c = add([b.x, b.y], turn([(v[0] * (size - half * 2)) / 2, (v[1] * (size - half * 2)) / 2], b.rot));
  return { ...b, x: Math.round(c[0]), y: Math.round(c[1]), [across ? "w" : "d"]: size };
}

export function dragHandle(base: Plan, floor: string, sel: Sel, h: string, p: Pt, o: SnapOpts): { plan: Plan; guides: Guide[] } {
  const f = floorOf(base, floor), id = sel.id, grid = o.free ? 1 : Math.max(10, o.grid);
  const each = <T extends { id: string }>(l: T[], fn: (x: T) => T) => l.map((x) => (x.id === id ? fn(x) : x));
  if (h === "turn") {
    const t = sel.kind === "item" ? f.items.find((i) => i.id === id) : sel.kind === "stair" ? f.stairs.find((i) => i.id === id) : base.roofs.find((i) => i.id === id);
    if (!t) return { plan: base, guides: [] };
    const v = sub(p, [t.x, t.y]), raw = mod((Math.atan2(v[1], v[0]) * 180) / Math.PI + 90, 360);
    const near = Math.round(raw / 45) * 45, rot = o.free ? Math.round(raw) : Math.abs(raw - near) < 7 ? near : Math.round(raw / 5) * 5;
    return { plan: turnSel(base, floor, [sel], rot - t.rot), guides: [] };
  }
  if (sel.kind === "item") return { guides: [], plan: onFloor(base, floor, (g) => ({ ...g, items: each(g.items, (i) => ({ ...i, ...sized(pull(i, h, p, 20, grid)) })) })) };
  if (sel.kind === "roof") return { plan: { ...base, roofs: each(base.roofs, (r) => ({ ...r, ...pull(r, h, p, 500, grid) })) }, guides: [] };
  if (sel.kind === "stair") return {
    guides: [], plan: onFloor(base, floor, (g) => ({ ...g, stairs: each(g.stairs, (s) => {
      const z = stairSize(s), b = pull({ x: s.x, y: s.y, rot: s.rot, w: z.w, d: z.d }, h, p, s.kind === "spiral" ? 1200 : h === "s" ? 1200 : 500, grid);
      return { ...s, x: b.x, y: b.y, ...(h === "s" ? { l: b.d } : { w: b.w }) };
    }) })),
  };
  if (h.startsWith("c:")) {
    const c = f.corners.find((x) => x.id === h.slice(2));
    if (!c) return { plan: base, guides: [] };
    const near = f.walls.find((w) => w.a === c.id || w.b === c.id), far = f.corners.find((x) => near && x.id === (near.a === c.id ? near.b : near.a));
    const s = snapPoint(f, p, { ...o, skip: new Set([c.id]), from: far ? [far.x, far.y] : null });
    return { plan: onFloor(base, floor, (g) => moveCorners(g, new Map([[c.id, sub(s.p, [c.x, c.y])]]))), guides: s.guides };
  }
  if (h === "o0" || h === "o1") {
    const op = f.openings.find((x) => x.id === id), w = op && shapes(f).walls.get(op.wall);
    if (!op || !w) return { plan: base, guides: [] };
    const s = Math.round(onSegment(p, w.a, w.b).k * w.len / grid) * grid, still = h === "o0" ? op.at + op.w / 2 : op.at - op.w / 2;
    const width = clamp(h === "o0" ? still - s : s - still, 200, 12000), at = Math.round(h === "o0" ? still - width / 2 : still + width / 2);
    return { plan: onFloor(base, floor, (g) => clampOpenings({ ...g, openings: each(g.openings, (x) => ({ ...x, w: Math.round(width), at })) })), guides: [] };
  }
  const s = snapPoint(f, p, o), q = round(s.p);
  if (h === "m1" || h === "m2") return { plan: onFloor(base, floor, (g) => ({ ...g, measures: each(g.measures, (m) => (h === "m1" ? { ...m, x1: q[0], y1: q[1] } : { ...m, x2: q[0], y2: q[1] })) })), guides: s.guides };
  const at = Number(h.slice(2)), bent = <T extends { id: string; pts: Pt[] }>(a: T): T => ({ ...a, pts: h[0] === "p" ? a.pts.map((x, i) => (i === at ? q : x)) : [...a.pts.slice(0, at + 1), q, ...a.pts.slice(at + 1)] });
  if (sel.kind === "deck") return { plan: onFloor(base, floor, (g) => ({ ...g, decks: each(g.decks ?? [], bent) })), guides: s.guides };
  return { plan: { ...base, areas: each(base.areas, bent) }, guides: s.guides };
}

const sized = ({ x, y, w, d }: Box) => ({ x, y, w: Math.min(w, 100_000), d: Math.min(d, 100_000) });

/** The shortest comfortable length for a stair up this far. */
export const goodRun = (rise: number) => Math.round((Math.ceil(rise / MAX_RISE) * 250) / 50) * 50;
