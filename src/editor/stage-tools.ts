import { newId, type ItemDef, type Opening, type Plan, type Stair } from "../../shared/plan.ts";
import { addRoom, addWall, clampOpenings, fitRoom } from "../geometry/edit.ts";
import { OPENINGS } from "../geometry/openings.ts";
import { snapItem, snapPoint, type SnapOpts } from "../geometry/snap.ts";
import { floored, ground, stairRise, under } from "../geometry/levels.ts";
import { stairWalk } from "../geometry/stairs.ts";
import { parseLength, type Units } from "../geometry/units.ts";
import { add, area, bounds, clamp, dist, dot, inside, lockAxis, mod, onSegment, round, sub, turn, unit, type Pt } from "../geometry/vec.ts";
import { shapes, sideOf } from "../geometry/walls.ts";
import { getPrefs } from "../prefs";
import { addItem, floorOf, moveSel, newItem, onFloor, setDecks, turnSel, withRiders, type Sel } from "./ops.ts";
import { goodRun } from "./handles.ts";
import type { Draft, Editor } from "./store.ts";

/** What the tools do. The stage turns pointers into plan points and calls these. */

export const gridFor = (k: number) => (k > 0.12 ? 10 : k > 0.05 ? 50 : 100);
export function snapping(ed: Editor, alt: boolean): SnapOpts {
  const { plan, view } = ed.state;
  return { tol: 10 / view.k, grid: gridFor(view.k), free: alt || !getPrefs().magnet, below: under(plan, ed.floor) };
}

/** Two lengths typed for a room: "4000x3000", "4m by 3m". */
export function parsePair(text: string, units: Units): [number, number] | null {
  const parts = text.toLowerCase().split(/\s*(?:x|×|by|,\s)\s*/);
  if (parts.length !== 2) return null;
  const a = parseLength(parts[0], units), b = parseLength(parts[1], units);
  return a && b && a > 0 && b > 0 ? [a, b] : null;
}

/** Where a wall being drawn would end, with a typed length taking over. */
export function wallEnd(d: Extract<Draft, { is: "wall" }>, units: Units): Pt {
  const from = d.chain[d.chain.length - 1], typed = d.typed ? parseLength(d.typed, units) : null;
  return typed && typed > 0 && dist(from, d.to) > 1 ? round(add(from, unit(sub(d.to, from)), typed)) : d.to;
}
/** A room being drawn, with its sides on the faces of walls it's drawn against. */
export function roomRect(ed: Editor, d: Extract<Draft, { is: "rect" }>, units: Units): [Pt, Pt] {
  if (d.what !== "room" || (!d.typed && snapping(ed, false).free)) return [d.a, rectEnd(d, units)];
  const near = 8 / ed.state.view.k, [a] = fitRoom(ed.floor, d.a, d.b, near, false), b = rectEnd({ ...d, a }, units);
  return d.typed ? [a, b] : fitRoom(ed.floor, a, b, near);
}
export function rectEnd(d: Extract<Draft, { is: "rect" }>, units: Units): Pt {
  const p = d.typed ? parsePair(d.typed, units) : null;
  return p ? [d.a[0] + (d.b[0] < d.a[0] ? -p[0] : p[0]), d.a[1] + (d.b[1] < d.a[1] ? -p[1] : p[1])] : d.b;
}

export function commitWall(ed: Editor, to: Pt, on?: string): void {
  const d = ed.state.draft;
  if (d?.is !== "wall") return;
  const from = d.chain[d.chain.length - 1];
  if (dist(from, to) < 20) return ed.set({ draft: null, guides: [] });
  const closed = d.chain.length > 1 && dist(to, d.chain[0]) < 2;
  ed.change((p) => onFloor(p, ed.floor.id, (f) => addWall(f, from, to, getPrefs().wall)), { draft: closed || on === "wall" || on === "corner" ? null : { is: "wall", chain: [...d.chain, to], to, typed: "" }, guides: [] });
}

export function commitRect(ed: Editor): void {
  const d = ed.state.draft;
  if (d?.is !== "rect") return;
  const [a, b] = roomRect(ed, d, getPrefs().units), w = Math.abs(b[0] - a[0]), h = Math.abs(b[1] - a[1]), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
  if (w < 200 || h < 200) return ed.set({ draft: null });
  if (d.what === "room") ed.change((p) => onFloor(p, ed.floor.id, (f) => addRoom(f, a, b, getPrefs().wall)), { draft: null, guides: [] });
  else if (d.what === "area") { const id = newId(); ed.change((p) => ({ ...p, areas: [...p.areas, { id, kind: ed.state.area, pts: [[Math.min(a[0], b[0]), Math.min(a[1], b[1])], [Math.max(a[0], b[0]), Math.min(a[1], b[1])], [Math.max(a[0], b[0]), Math.max(a[1], b[1])], [Math.min(a[0], b[0]), Math.max(a[1], b[1])]] }] }), { draft: null, guides: [], tool: "select", sel: [{ kind: "area", id }] }); }
  else if (d.what === "deck") addDeck(ed, [[Math.min(a[0], b[0]), Math.min(a[1], b[1])], [Math.max(a[0], b[0]), Math.min(a[1], b[1])], [Math.max(a[0], b[0]), Math.max(a[1], b[1])], [Math.min(a[0], b[0]), Math.max(a[1], b[1])]]);
  else addRoof(ed, x, y, w, h);
}
/** A platform or an opening in the floor. Over a floor that's already there, a platform starts as a step up. */
function addDeck(ed: Editor, pts: Pt[]): void {
  const { plan } = ed.state, f = ed.floor, first = ground(plan, f), kind = first ? "deck" : ed.state.deck, c = pts.reduce((m, p) => add(m, p, 1 / pts.length), [0, 0] as Pt), step = kind === "deck" && !f.mezz && floored(plan, f, c), id = newId();
  ed.change((p) => setDecks(p, f.id, (l) => [...l, { id, kind, pts, rail: step ? "none" : "steel", ...(step ? { z: 300 } : {}) }]), { draft: null, guides: [], tool: "select", sel: [{ kind: "deck", id }] });
}
/** A new stair stops at a platform it reaches, if there's one where it ends. */
export function stairTo(plan: Plan, from: string, s: Stair): Stair {
  const at = plan.floors.findIndex((f) => f.id === from), walk = stairWalk(s), end = walk[walk.length - 1], past = add(end, unit(sub(end, walk[walk.length - 2])), 250);
  const to = plan.floors.slice(at + 1).find((f) => f.mezz && (f.decks ?? []).some((d) => d.kind === "deck" && (inside(end, d.pts) || inside(past, d.pts))));
  return to ? { ...s, to: to.id } : s;
}
export function addRoof(ed: Editor, x: number, y: number, w: number, d: number): void {
  const id = newId(), kind = ed.state.roofKind, long = kind === "gable" && w > d;
  // A gable's ridge runs along the longer side.
  ed.change((p) => ({ ...p, roofs: [...p.roofs, { id, floor: ed.floor.id, kind, x: Math.round(x), y: Math.round(y), w: Math.round(long ? d : w), d: Math.round(long ? w : d), rot: long ? 90 : 0, pitch: kind === "flat" ? 0 : kind === "shed" ? 10 : 30, overhang: kind === "flat" ? 100 : 300 }] }), { draft: null, guides: [], tool: "select", sel: [{ kind: "roof", id }] });
}
/** A roof over the whole building, or over the outline that holds a point. */
export function coverBuilding(ed: Editor, p: Pt): boolean {
  const loops = shapes(ed.floor).outer.filter((o) => Math.abs(area(o)) > 1e6);
  if (!loops.length) return false;
  const hit = loops.find((o) => { const b = bounds(o)!; return p[0] > b[0] && p[0] < b[0] + b[2] && p[1] > b[1] && p[1] < b[1] + b[3]; }) ?? loops[0], b = bounds(hit)!;
  addRoof(ed, b[0] + b[2] / 2, b[1] + b[3] / 2, b[2], b[3]);
  return true;
}
export function commitPoly(ed: Editor): void {
  const d = ed.state.draft;
  if (d?.is !== "poly" || d.pts.length < 3) return ed.set({ draft: null });
  if (d.what === "deck") return addDeck(ed, d.pts);
  const id = newId();
  ed.change((p) => ({ ...p, areas: [...p.areas, { id, kind: ed.state.area, pts: d.pts }] }), { draft: null, guides: [], tool: "select", sel: [{ kind: "area", id }] });
}
export function commitMeasure(ed: Editor, b: Pt): void {
  const d = ed.state.draft;
  if (d?.is !== "measure") return;
  if (dist(d.a, b) < 10) return ed.set({ draft: null });
  ed.change((p) => onFloor(p, ed.floor.id, (f) => ({ ...f, measures: [...f.measures, { id: newId(), x1: d.a[0], y1: d.a[1], x2: b[0], y2: b[1] }] })), { draft: null, guides: [] });
}

/** A door or window on the wall nearest a point, or null when none is near. */
export function openingAt(ed: Editor, p: Pt, o: Pick<Opening, "id" | "kind" | "w" | "h" | "sill" | "flip" | "hinge">, reach: number, free: boolean, follow = true): Opening | null {
  const f = ed.floor, all = [...shapes(f).walls.values()].filter((w) => w.to - w.from >= 250).map((w) => ({ w, s: onSegment(p, w.a, w.b) })).sort((a, b) => a.s.d - b.s.d);
  const best = all[0];
  if (!best || best.s.d > reach + best.w.wall.t / 2) return null;
  const w = best.w, width = Math.min(o.w, Math.floor(w.to - w.from)), grid = free ? 1 : 50;
  let at = Math.round((best.s.k * w.len) / grid) * grid;
  const mid = (w.from + w.to) / 2;
  if (!free && Math.abs(at - mid) < 10 / ed.state.view.k) at = Math.round(mid);
  at = Math.round(clamp(at, w.from + width / 2, w.to - width / 2));
  // The door swings towards the side the pointer is on.
  return { ...o, wall: w.wall.id, at, w: width, flip: follow ? sideOf(w, p) < 0 : o.flip };
}
export function placeOpening(ed: Editor, o: Opening): void {
  const id = newId();
  ed.change((p) => onFloor(p, ed.floor.id, (f) => clampOpenings({ ...f, openings: [...f.openings, { ...o, id }] })), { draft: null, tool: "select", sel: [{ kind: "opening", id }] });
}
export const freshOpening = (kind: Opening["kind"]) => ({ id: "new", kind, w: OPENINGS[kind].w, h: OPENINGS[kind].h, sill: OPENINGS[kind].sill });

export function stairAt(ed: Editor, p: Pt): Extract<Draft, { is: "stair" }> {
  const kind = ed.state.stair, old = ed.state.draft?.is === "stair" ? ed.state.draft.s : null, rise = stairRise(ed.state.plan, ed.floor, { id: "new", kind, x: p[0], y: p[1], rot: old?.rot ?? 0, w: 900, l: 3000 });
  const s = snapPoint(ed.floor, p, { ...snapping(ed, false), tol: 0 }).p;
  return { is: "stair", s: { id: "new", kind, x: Math.round(s[0]), y: Math.round(s[1]), rot: old?.rot ?? 0, w: kind === "spiral" ? 1800 : 900, l: kind === "straight" ? goodRun(rise) : Math.round(goodRun(rise) / 2 + 600), ...(old?.mirror ? { mirror: true } : {}) } };
}

const others = (ed: Editor, plan: Plan, skip: Set<string>) => floorOf(plan, ed.floor.id).items.filter((i) => !skip.has(i.id) && !i.roof);
export function itemAt(ed: Editor, def: ItemDef, p: Pt, free: boolean): Extract<Draft, { is: "item" }> & { guides: { a: Pt; b: Pt }[] } {
  const old = ed.state.draft?.is === "item" ? ed.state.draft.i : null, i = newItem(def, p[0], p[1], old?.rot ?? 0), o = snapping(ed, free);
  const s = snapItem(ed.floor, i, { tol: o.tol, grid: Math.max(10, o.grid), free: o.free, back: def.back, mount: def.on === "wall" && !free, others: others(ed, ed.state.plan, new Set()) });
  return { is: "item", i: { ...i, id: "new", x: s.x, y: s.y, rot: s.rot }, guides: s.guides };
}
export function placeItem(ed: Editor, def: ItemDef, at: { x: number; y: number; rot: number }, keep = false): void {
  const i = newItem(def, at.x, at.y, at.rot);
  ed.change((p) => addItem(p, ed.floor.id, def, i), keep ? { guides: [] } : { draft: null, guides: [], placing: null, tool: "select", sel: [{ kind: "item", id: i.id }] });
}

/** One step of dragging what's selected. */
export function dragSel(ed: Editor, base: Plan, sel: Sel[], from: Pt, to: Pt, alt: boolean, straight = false): void {
  const f = floorOf(base, ed.floor.id), o = snapping(ed, alt), raw = straight ? lockAxis(sub(to, from)) : sub(to, from), one = sel.length === 1 ? sel[0] : null, grid = o.free ? 1 : Math.max(10, o.grid);
  if (one?.kind === "item") {
    const i = f.items.find((x) => x.id === one.id);
    if (!i || i.locked) return;
    const def = ed.defOf(i), skip = withRiders(base, f, new Set([i.id]));
    if (i.roof || def.on === "roof") return ed.show(moveSel(base, f.id, sel, [Math.round(raw[0] / grid) * grid, Math.round(raw[1] / grid) * grid], { settle: true }), { guides: [] });
    const s = snapItem(f, { ...i, x: i.x + raw[0], y: i.y + raw[1] }, { tol: o.tol, grid, free: o.free, back: def.back, mount: def.on === "wall", others: others(ed, base, skip) });
    // Held to one direction: nothing it passes may pull it sideways or turn it.
    if (straight) { if (raw[0]) s.y = i.y; else s.x = i.x; s.rot = i.rot; s.guides = []; }
    const turned = s.rot !== i.rot ? turnSel(base, f.id, sel, mod(s.rot - i.rot, 360)) : base;
    return ed.show(moveSel(turned, f.id, sel, [s.x - i.x, s.y - i.y], { settle: true }), { guides: s.guides });
  }
  if (one?.kind === "opening") {
    const op = f.openings.find((x) => x.id === one.id), w = op && shapes(f).walls.get(op.wall);
    if (!op || !w) return;
    const start = add(w.a, w.u, op.at), next = openingAt(ed, add(start, raw), op, 1e9, !!o.free, false);
    if (next) ed.show(onFloor(base, f.id, (g) => clampOpenings({ ...g, openings: g.openings.map((x) => (x.id === op.id ? { ...op, wall: next.wall, at: next.at } : x)) })), { guides: [] });
    return;
  }
  if (one?.kind === "wall") {
    const w = shapes(f).walls.get(one.id);
    if (!w) return;
    // A wall slides sideways, and lines up with other walls on the way.
    let off = dot(raw, w.n), best = o.tol;
    off = Math.round(off / grid) * grid;
    if (!o.free) for (const x of shapes(f).walls.values()) if (x !== w && Math.abs(dot(x.u, w.n)) < 0.01) { const d = dot(sub(x.a, w.a), w.n), by = Math.abs(d - dot(raw, w.n)); if (by < best) { best = by; off = d; } }
    return ed.show(moveSel(base, f.id, sel, round(turn([w.n[0] * off, w.n[1] * off], 0))), { guides: [] });
  }
  ed.show(moveSel(base, f.id, sel, [Math.round(raw[0] / grid) * grid, Math.round(raw[1] / grid) * grid], { settle: true }), { guides: [] });
}

