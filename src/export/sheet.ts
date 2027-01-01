import type { Plan } from "../../shared/plan.ts";
import { defOf } from "../catalogue/index.ts";
import { symbol } from "../catalogue/symbol.ts";
import { flatten, zOf } from "../editor/ops.ts";
import { outerDims } from "../geometry/dims.ts";
import { hostFloor, railRuns, roomLevel, stairRise, stairsInto } from "../geometry/levels.ts";
import { openingArt } from "../geometry/openings.ts";
import { roofLines } from "../geometry/roof.ts";
import { stairOpening, stairSteps, stairWalk } from "../geometry/stairs.ts";
import { fmt, fmtArea, type Units } from "../geometry/units.ts";
import { add, bounds, turn, unit, sub, type Pt } from "../geometry/vec.ts";
import { shapes, type Room } from "../geometry/walls.ts";
import { extent } from "../thumb.ts";

/*
 * One floor on paper, as a list of things to draw in millimetres of paper.
 * SVG, PDF and PNG are all made from this list, so they can't disagree.
 */

/** How strong a mark is: 0 is the paper, 1 the ink. */
export type Ink = number;
export type Op =
  | { k: "path"; pts: Pt[]; close?: boolean; fill?: Ink; line?: Ink; w?: number; dash?: [number, number]; role?: "wall" }
  | { k: "text"; at: Pt; text: string; size: number; ink: Ink; align?: "left" | "middle" | "right"; rot?: number };
export interface Sheet { w: number; h: number; ops: Op[]; paper: Paper; fits: boolean; look: "white" | "dark"; title: string }
export interface SheetOptions { scale: number; paper: "auto" | Paper; dims: boolean; items: boolean; names: boolean; look: "white" | "dark"; units: Units; title: string }

export const PAPERS = ["A4", "A3", "A2", "A1", "A0"] as const;
export type Paper = (typeof PAPERS)[number];
const SIZE: Record<Paper, [number, number]> = { A4: [297, 210], A3: [420, 297], A2: [594, 420], A1: [841, 594], A0: [1189, 841] };
export const SCALES = [20, 50, 100, 200];
const EDGE = 10, FOOT = 16;

export function drawSheet(plan: Plan, floorId: string, o: SheetOptions): Sheet {
  const f = plan.floors.find((x) => x.id === floorId) ?? plan.floors[0], first = f === plan.floors[0], s = shapes(f), k = 1 / o.scale, room = o.dims ? 14 : 3;
  const b = bounds(extent(plan, f)) ?? [0, 0, 5000, 4000], need: Pt = [b[2] * k + room * 2, b[3] * k + room * 2];
  const holds = ([w, h]: readonly number[]) => need[0] <= w - EDGE * 2 && need[1] <= h - EDGE * 2 - FOOT;
  const tries = (o.paper === "auto" ? [...PAPERS] : [o.paper]).flatMap((p) => [{ p, s: SIZE[p] }, { p, s: [SIZE[p][1], SIZE[p][0]] as [number, number] }]);
  const pick = tries.find((t) => holds(t.s)), { p: paper, s: [W, H] } = pick ?? tries[need[0] >= need[1] ? tries.length - 2 : tries.length - 1];
  const mid: Pt = [W / 2, EDGE + (H - EDGE * 2 - FOOT) / 2], at = (p: Pt): Pt => [mid[0] + (p[0] - b[0] - b[2] / 2) * k, mid[1] + (p[1] - b[1] - b[3] / 2) * k];
  const sizeNote = (r: Room) => `${fmtArea(r.area, o.units)}${roomLevel(r) ? ` · ${roomLevel(r) > 0 ? "+" : ""}${fmt(roomLevel(r), o.units, true)}` : ""}`;
  const ops: Op[] = [], path = (pts: Pt[], x: Omit<Extract<Op, { k: "path" }>, "k" | "pts">) => { if (pts.length > 1) ops.push({ k: "path", pts: pts.map(at), ...x }); };
  const text = (p: Pt, t: string, size: number, ink: Ink, x: { align?: "left" | "middle" | "right"; rot?: number } = {}) => ops.push({ k: "text", at: p, text: t, size, ink, align: "middle", ...x });

  if (first) for (const a of plan.areas) path(a.pts, { close: true, fill: 0.03, line: 0.35, w: 0.13 });
  for (const r of s.rooms) path(r.poly, { close: true, fill: 0 });

  for (const [pts, hole] of [...(f.decks ?? []).map((d) => [d.pts as Pt[], d.kind === "void"] as const), ...(first ? [] : s.rooms.filter((r) => r.info?.open).map((r) => [r.poly, true] as const))]) {
    path(pts, { close: true, line: 0.8, w: 0.18, ...(hole ? {} : { fill: 0.02 }) });
    if (hole && pts.length === 4) { path([pts[0], pts[2]], { line: 0.5, w: 0.13 }); path([pts[1], pts[3]], { line: 0.5, w: 0.13 }); }
  }
  for (const d of f.decks ?? []) for (const r of railRuns(plan, f, d)) path(r, { line: 1, w: 0.35 });
  for (const g of plan.floors) if (g.mezz && g !== f && hostFloor(plan, g) === f) for (const d of g.decks ?? []) if (d.kind === "deck") path(d.pts, { close: true, line: 0.6, w: 0.18, dash: [3, 1.5] });
  for (const [x, from, up] of [...stairsInto(plan, f).map((q) => [q.s, q.from, true] as const), ...f.stairs.map((q) => [q, f, false] as const)]) {
    const rise = stairRise(plan, from, x);
    if (!up) for (const q of stairSteps(x, rise)) path(q.poly, { close: true, line: 0.6, w: 0.13 });
    path(stairOpening(x), { close: true, line: 0.8, w: 0.18, ...(up ? { dash: [1.5, 1] as [number, number] } : {}) });
    const walk = stairWalk(x), end = walk[walk.length - 1], u = unit(sub(end, walk[walk.length - 2])), v: Pt = [-u[1], u[0]];
    path(walk, { line: 0.8, w: 0.18 });
    path([add(add(end, u, -140), v, 80), end, add(add(end, u, -140), v, -80)], { line: 0.8, w: 0.18 });
  }

  if (o.items) for (const i of [...f.items].filter((x) => !x.roof).sort((x, y) => zOf(plan, x) - zOf(plan, y) || y.w * y.d - x.w * x.d)) {
    const def = defOf(plan, i), high = def.on === "ceiling" || zOf(plan, i) > 1900;
    for (const q of symbol(def)) path(q.pts.map(([x, y]) => add([i.x, i.y], turn([(x * i.w) / def.w * (i.mirror ? -1 : 1), (y * i.d) / def.d], i.rot))), { close: !(q.open && q.pts.length < 4), line: q.tone === "dim" ? 0.35 : 0.62, w: 0.13, ...(q.open || high ? {} : { fill: 0 }), ...(high ? { dash: [1, 0.8] as [number, number] } : {}) });
  }

  const solid = [...[...s.walls.values()].map((w) => w.poly), ...s.joints];
  for (const w of solid) path(w, { close: true, line: 1, w: 0.7, role: "wall" });
  for (const w of solid) path(w, { close: true, fill: o.look === "white" ? 1 : 0 });
  for (const x of f.openings) {
    const w = s.walls.get(x.wall);
    if (!w) continue;
    const art = openingArt(w, x), grown = art.cut.map((p, i): Pt => add(p, w.n, (i < 2 ? 1 : -1) * 0.4 * o.scale));
    path(grown, { close: true, fill: 0 });
    for (const l of art.lines) path(l.pts, { line: l.thin ? 0.6 : 1, w: l.thin ? 0.13 : 0.25, ...(l.dash ? { dash: [1, 0.8] as [number, number] } : {}) });
  }

  for (const r of plan.roofs) if (r.floor === f.id) for (const l of roofLines(r)) path(l, { close: true, line: 0.5, w: 0.13, dash: [3, 1.5] });
  if (o.items) for (const i of f.items) { const r = plan.roofs.find((x) => x.id === i.roof); if (!r) continue; const def = defOf(plan, i), fl = flatten(r, i); path(([[-1, -1], [1, -1], [1, 1], [-1, 1]] as Pt[]).map(([x, y]) => add([i.x, i.y], fl(turn([(x * i.w) / 2, (y * i.d) / 2], i.rot)))), { close: true, line: 0.5, w: 0.13, dash: [1, 0.8] }); void def; }

  if (o.names) for (const r of s.rooms) {
    // A name that won't fit its room is made smaller, down to what can still be read.
    const c = at(r.at), across = (bounds(r.poly)![2] * k) * 0.92, size = Math.min(3, Math.max(1.6, (across / Math.max(1, textWidth(r.name || "", 1)))));
    const lines = [r.name, across > 8 ? sizeNote(r) : ""], wide = Math.max(textWidth(lines[0], size), textWidth(lines[1], 2.2)) / 2 + 0.6;
    if (r.name || lines[1]) { const y0 = c[1] - size * 0.95, y1 = c[1] + (r.name && lines[1] ? size * 1.5 : size * 0.4); ops.push({ k: "path", pts: [[c[0] - wide, y0], [c[0] + wide, y0], [c[0] + wide, y1], [c[0] - wide, y1]], close: true, fill: 0 }); }
    if (r.name) text([c[0], c[1]], r.name, size, 1);
    if (across > 8) text([c[0], c[1] + (r.name ? size * 1.15 : 0)], sizeNote(r), Math.min(2.2, size), 0.6);
  }
  for (const l of f.labels) text(at([l.x, l.y]), l.text, Math.max(1.8, Math.min(12, (l.size ?? 200) * k)), 0.9);

  if (o.dims) for (const d of outerDims(f)) {
    const off = 7, m = (p: Pt): Pt => add(at(p), d.out, off), a = m(d.a), z = m(d.b), u = unit(sub(z, a)), line = (pts: Pt[], w = 0.13) => ops.push({ k: "path", pts, line: 0.7, w });
    line([a, z]);
    for (const [p, q] of [[d.a, a], [d.b, z]] as const) { line([add(at(p), d.out, 2), add(q, d.out, 1.2)]); line([add(add(q, u, -0.8), d.out, -0.8), add(add(q, u, 0.8), d.out, 0.8)], 0.3); }
    const label = fmt(d.len, o.units, true);
    if (d.len * k < textWidth(label, 2.3) + 1) continue;
    let deg = (Math.atan2(u[1], u[0]) * 180) / Math.PI;
    if (deg > 90.01 || deg <= -89.99) deg += 180;
    // Text reads from the bottom or the right, sitting on its line.
    const c: Pt = [(a[0] + z[0]) / 2, (a[1] + z[1]) / 2], up = turn([0, -1], deg);
    text(add(c, up, 0.9), label, 2.3, 1, { rot: deg });
  }

  // The strip along the bottom: name, floor, scale and a bar to check a print against.
  const y = H - EDGE;
  ops.push({ k: "path", pts: [[EDGE, y - FOOT + 4], [W - EDGE, y - FOOT + 4]], line: 0.5, w: 0.13 });
  text([EDGE, y - 5], o.title, 4, 1, { align: "left" });
  text([EDGE, y - 0.5], [plan.floors.length > 1 ? f.name : "", `1:${o.scale} at ${paper}`, o.units === "ft" ? "feet and inches" : `sizes in ${o.units}`].filter(Boolean).join(" · "), 2.5, 0.65, { align: "left" });
  const unitLen = o.units === "ft" ? 304.8 : 1000, steps = [1, 2, 5, 10, 20], n = steps.find((q) => q * unitLen * k * 2 >= 30) ?? 20, each = n * unitLen * k, x0 = W - EDGE - each * 2;
  for (const i of [0, 1]) ops.push({ k: "path", pts: [[x0 + each * i, y - 3], [x0 + each * (i + 1), y - 3], [x0 + each * (i + 1), y - 1.5], [x0 + each * i, y - 1.5]], close: true, line: 1, w: 0.18, fill: i ? 0 : 1 });
  for (const i of [0, 1, 2]) text([x0 + each * i, y - 4], `${n * i}${i === 2 ? (o.units === "ft" ? " ft" : " m") : ""}`, 2.3, 0.8, { align: i === 2 ? "right" : i ? "middle" : "left" });
  return { w: W, h: H, ops, paper, fits: !!pick, look: o.look, title: o.title };
}

/** Helvetica's letter widths, in thousandths, from the space to the tilde. */
const WIDTHS = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
export const textWidth = (t: string, size: number) => ([...t].reduce((s, c) => s + (WIDTHS[c.normalize("NFD").charCodeAt(0) - 32] ?? 556), 0) * size) / 1000;
/** The grey of an ink on its paper, 0 black to 1 white. */
export const grey = (ink: Ink, look: "white" | "dark") => (look === "white" ? 1 - ink * 0.92 : 0.035 + ink * 0.9);
