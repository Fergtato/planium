import { SLAB, type Deck, type Floor, type Plan, type Stair } from "../../shared/plan.ts";
import { raise } from "./joinery.ts";
import { ground, holeIn, railRuns, roomLevel, roomTop, stairsInto, voids } from "./levels.ts";
import { plate } from "./plate.ts";
import type { Solid, V3 } from "./solid.ts";
import { stairOpening, stairSteps, stairWalk } from "./stairs.ts";
import { add, area, dist, inside, sub, unit, type Pt } from "./vec.ts";
import { shapes } from "./walls.ts";

/** What a level is made of besides its walls, as solids with the name of what each is made of. */
export interface Fabric { kind: "slab" | "floor" | "deck" | "rail" | "ceiling"; mat: string; solid: Solid; glass?: boolean; /** The platform it belongs to. */ id?: string }

const BOARD = 3;
const outline = (loops: Pt[][], z: number): [V3, V3][] => loops.flatMap((l) => l.map((a, i): [V3, V3] => { const b = l[(i + 1) % l.length]; return [[a[0], a[1], z], [b[0], b[1], z]]; }));
const cuts = (poly: Pt[], holes: Pt[][]) => holes.map((h) => holeIn(poly, h)).filter((h) => h !== null);

export function fabric(plan: Plan, f: Floor): Fabric[] {
  const out: Fabric[] = [], s = shapes(f), first = ground(plan, f), gone = voids(plan, f), thick = first ? 40 : SLAB;
  const stepped = s.rooms.filter((r) => roomLevel(r) && !r.info?.open);
  // The structure, with holes where stairs come up, where a room is open, and where a room sits at another level.
  if (!f.mezz) for (const o of s.outer) if (Math.abs(area(o)) > 1e5) {
    const holes = cuts(o, [...gone, ...stepped.filter((r) => roomLevel(r) < 0).map((r) => r.poly)]);
    // Above the ground its edge is part of the outside wall.
    out.push({ kind: "slab", mat: first ? "slab" : "wall", solid: { faces: plate(o, holes, -thick, 0), edges: first ? [] : [...outline([o], -thick), ...outline(holes, 0)] } });
  }
  for (const r of stepped) { const z = roomLevel(r); out.push({ kind: "slab", mat: "slab", solid: { faces: plate(r.poly, [...r.holes, ...cuts(r.poly, gone)], z < 0 ? z - thick : 0, z), edges: outline([r.poly], z) } }); }
  for (const r of s.rooms) if (!r.info?.open) {
    const z = roomLevel(r) + BOARD, holes = [...r.holes, ...cuts(r.poly, gone)];
    out.push({ kind: "floor", mat: `floor_${r.info?.finish ?? "concrete"}`, solid: { faces: plate(r.poly, holes, z - 2, z).filter((t) => t.every((q) => q[2] === z)), edges: [] } });
  }
  for (const d of f.decks ?? []) out.push(...deck(plan, f, d, gone));
  for (const { s: x, arrives } of stairsInto(plan, f)) if (x.rail && arrives) for (const run of railRuns(plan, f, { id: "", kind: "void", pts: stairOpening(x), rail: "steel" })) out.push(...railing(run[0], run[1], 0, "steel"));
  return out;
}

function deck(plan: Plan, f: Floor, d: Deck, gone: Pt[][]): Fabric[] {
  const pts = d.pts as Pt[], z = d.z ?? 0, out: Fabric[] = [];
  if (d.kind === "deck") {
    const solidDown = ground(plan, f) || z > 0, low = solidDown ? Math.min(0, z - 1) : -Math.min(200, SLAB), holes = cuts(pts, gone.filter((g) => g !== d.pts));
    out.push({ kind: "deck", mat: "slab", id: d.id, solid: { faces: plate(pts, holes, low, z), edges: [...outline([pts, ...holes], z), ...outline([pts], low), ...pts.map((p): [V3, V3] => [[...p, low], [...p, z]])] } });
    out.push({ kind: "deck", mat: "floor_wood", id: d.id, solid: { faces: plate(pts, holes, z, z + BOARD).filter((t) => t.every((q) => q[2] === z + BOARD)), edges: [] } });
  }
  if (d.rail && d.rail !== "none") for (const [a, b] of railRuns(plan, f, d)) out.push(...railing(a, b, z, d.rail).map((x) => ({ ...x, id: d.id })));
  return out;
}

/** The underside of the storey above, for when you're standing inside. Rooms open to above have none. */
export function ceilings(plan: Plan, f: Floor): Fabric[] {
  const at = plan.floors.findIndex((x) => x.id === f.id), above = plan.floors.slice(at + 1).filter((g) => !g.mezz)[0], holes = above && !f.mezz ? voids(plan, above) : [], up = above ? shapes(above) : null;
  if (f.mezz) return [];
  return shapes(f).rooms.flatMap((r): Fabric[] => {
    const z = roomTop(f, r), own = !!r.info?.ceiling;
    if (!own && holes.some((h) => inside(r.at, h)) && up) return [];
    return [{ kind: "ceiling", mat: "wall", solid: { faces: plate(r.poly, [...r.holes, ...(own ? [] : cuts(r.poly, holes))], z - 12, z), edges: [] } }];
  });
}

/* ------------------------------------------------------------------ railings */

/** A square bar between two points at any slope. */
export function bar(a: V3, b: V3, w: number, h = w): Solid {
  const d: Pt = [b[0] - a[0], b[1] - a[1]], up = Math.hypot(...d) < 1, u = up ? ([1, 0] as Pt) : unit(d), n: Pt = [(-u[1] * w) / 2, (u[0] * w) / 2];
  if (up) return raise([[a[0] - w / 2, a[1] - h / 2], [a[0] + w / 2, a[1] - h / 2], [a[0] + w / 2, a[1] + h / 2], [a[0] - w / 2, a[1] + h / 2]], Math.min(a[2], b[2]), Math.max(a[2], b[2]));
  const end = (p: V3): V3[] => [[p[0] + n[0], p[1] + n[1], p[2] - h / 2], [p[0] - n[0], p[1] - n[1], p[2] - h / 2], [p[0] - n[0], p[1] - n[1], p[2] + h / 2], [p[0] + n[0], p[1] + n[1], p[2] + h / 2]], A = end(a), B = end(b);
  return { faces: [A, [...B].reverse(), ...A.map((p, i) => [p, B[i], B[(i + 1) % 4], A[(i + 1) % 4]])], edges: A.map((p, i) => [p, B[i]]) };
}
const HIGH = 1050;
function railing(a: Pt, b: Pt, z: number, kind: "steel" | "glass"): Fabric[] {
  const L = dist(a, b), u = unit(sub(b, a)), at = (s: number, h: number): V3 => { const p = add(a, u, s); return [p[0], p[1], z + h]; }, one = (solid: Solid, mat = "powder", glass = false): Fabric => ({ kind: "rail", mat, solid, glass });
  const gaps = Math.max(1, Math.round(L / 1200)), out = [one(bar(at(0, HIGH), at(L, HIGH), 50, 25), kind === "glass" ? "steel" : "powder")];
  for (let i = 0; i <= gaps; i++) out.push(one(bar(at(20 + ((L - 40) * i) / gaps, 0), at(20 + ((L - 40) * i) / gaps, HIGH - 12), 40), kind === "glass" ? "steel" : "powder"));
  for (let i = 0; i < gaps; i++) {
    const s0 = 20 + ((L - 40) * i) / gaps + 30, s1 = 20 + ((L - 40) * (i + 1)) / gaps - 30;
    if (s1 - s0 < 40) continue;
    if (kind === "glass") { const p = at(s0, 0), q = at(s1, 0), n: Pt = [-u[1] * 6, u[0] * 6]; out.push(one(raise([[p[0] + n[0], p[1] + n[1]], [q[0] + n[0], q[1] + n[1]], [q[0] - n[0], q[1] - n[1]], [p[0] - n[0], p[1] - n[1]]], z + 80, z + HIGH - 60), "glass", true)); continue; }
    out.push(one(bar(at(s0 - 30, 90), at(s1 + 30, 90), 20)));
    const k = Math.max(1, Math.round((s1 - s0) / 110));
    for (let j = 0; j <= k; j++) out.push(one(bar(at(s0 + ((s1 - s0) * j) / k, 90), at(s0 + ((s1 - s0) * j) / k, HIGH - 12), 14)));
  }
  return out;
}
/** Handrails up both sides of a stair, or round the outside of a spiral. */
export function stairRails(s: Stair, rise: number): Solid[] {
  const steps = stairSteps(s, rise), walk = stairWalk(s), out: Solid[] = [], spiral = s.kind === "spiral", side = s.w / 2 - 45;
  const line = (k: number): Pt[] => {
    if (spiral) return Array.from({ length: 49 }, (_, i): Pt => { const a = (s.mirror ? -1 : 1) * (((90 + (Math.max(300, Math.min(400, steps.length * 24)) * i) / 48) * Math.PI) / 180), r = s.w / 2 - 30, c = (s.rot * Math.PI) / 180, x = Math.cos(a) * r * (s.mirror ? -1 : 1), y = Math.sin(a) * r * (s.mirror ? -1 : 1); return [s.x + x * Math.cos(c) - y * Math.sin(c), s.y + x * Math.sin(c) + y * Math.cos(c)]; });
    return walk.map((p, i): Pt => { const u = i ? unit(sub(p, walk[i - 1])) : unit(sub(walk[1], p)), v = i < walk.length - 1 ? unit(sub(walk[i + 1], p)) : u, n: Pt = [-u[1] - v[1], u[0] + v[0]], l = (n[0] ** 2 + n[1] ** 2) / 2 || 1; return add(p, n, (side * k) / l); });
  };
  for (const k of spiral ? [1] : [1, -1]) {
    const path = line(k), pts: V3[] = [];
    path.forEach((a, i) => { const b = path[i + 1]; if (!b) return; const n = Math.max(1, Math.round(dist(a, b) / 125)); for (let j = i ? 1 : 0; j <= n; j++) { const p = add(a, sub(b, a), j / n), on = spiral ? steps[Math.min(steps.length - 1, Math.floor(((i + j / n) / 48) * steps.length))] : steps.filter((x) => inside(p, x.poly)).at(-1); if (on) pts.push([p[0], p[1], on.top]); } });
    // The rail runs straight through the middle of each step, and level along a landing.
    const marks: [number, number][] = [];
    for (let i = 0; i < pts.length;) { let j = i; while (pts[j + 1]?.[2] === pts[i][2]) j++; if (j - i >= 4) marks.push([i, pts[i][2]], [j, pts[i][2]]); else marks.push([(i + j) / 2, pts[i][2]]); i = j + 1; }
    const level = (i: number) => { if (marks.length < 2) return marks[0][1]; const n = Math.max(1, Math.min(marks.length - 1, marks.findIndex((m) => m[0] >= i) < 0 ? marks.length - 1 : marks.findIndex((m) => m[0] >= i))), [a, b] = [marks[n - 1], marks[n]]; return a[1] + ((b[1] - a[1]) * (i - a[0])) / (b[0] - a[0]); };
    const smooth = pts.map((p, i): V3 => [p[0], p[1], level(i)]);
    smooth.forEach((p, i) => { const q = smooth[i + 1]; if (q) out.push(bar([p[0], p[1], p[2] + 950], [q[0], q[1], q[2] + 950], 45, 35)); out.push(bar([p[0], p[1], pts[i][2] - 5], [p[0], p[1], p[2] + 940], i % 8 ? 14 : 36)); });
  }
  return out;
}
