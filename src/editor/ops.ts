import { emptyFloor, newId, type Deck, type Floor, type Item, type ItemDef, type Plan, type Roof, type RoomName } from "../../shared/plan.ts";
import { defOf, lookUp } from "../catalogue/index.ts";
import { U } from "../catalogue/kit.ts";
import { clampOpenings, moveWalls, removeWalls } from "../geometry/edit.ts";
import { ceilingAt, groundAt } from "../geometry/levels.ts";
import { onRoof, slopeAt } from "../geometry/roof.ts";
import { stairOpening, stairSize } from "../geometry/stairs.ts";
import { findRooms, shapes } from "../geometry/walls.ts";
import { add, area, bounds, dist, inside, mod, onSegment, rect, sub, turn, type Box, type Pt } from "../geometry/vec.ts";

/** What can be selected, and changes to it. Everything here is plain data in, plain data out. */

export type Kind = "item" | "wall" | "opening" | "stair" | "roof" | "area" | "label" | "measure" | "room" | "deck";
export interface Sel { kind: Kind; id: string }
export const same = (a: Sel, b: Sel) => a.kind === b.kind && a.id === b.id;

export const floorOf = (p: Plan, id: string) => p.floors.find((f) => f.id === id) ?? p.floors[0];
export const setFloor = (p: Plan, f: Floor): Plan => ({ ...p, floors: p.floors.map((x) => (x.id === f.id ? f : x)) });
export const onFloor = (p: Plan, id: string, fn: (f: Floor) => Floor): Plan => { const f = floorOf(p, id), g = fn(f); return f === g ? p : setFloor(p, g); };

/* ------------------------------------------------------------------- items */

/** An item's outline on the floor. On a roof it's as long as its slope makes it look from above. */
export function itemPoly(plan: Plan, i: Item): Pt[] {
  const pts = rect(0, 0, i.w, i.d, i.rot), r = i.roof ? plan.roofs.find((x) => x.id === i.roof) : undefined;
  return (r ? pts.map(flatten(r, i)) : pts).map((p) => add([i.x, i.y], p));
}
/** Shortens the down-slope direction by the cosine of the tilt. */
export function flatten(r: Roof, i: Pick<Item, "x" | "y">): (p: Pt) => Pt {
  const s = slopeAt(r, i.x, i.y), k = 1 - Math.cos((s.tilt * Math.PI) / 180);
  return (p) => { const a = (p[0] * s.down[0] + p[1] * s.down[1]) * k; return [p[0] - s.down[0] * a, p[1] - s.down[1] * a]; };
}

const heights = (def: ItemDef, i: Item) => (def.tops ?? []).map((t) => (t * i.h) / def.h);
export const zOf = (plan: Plan, i: Item) => i.z ?? lookUp(plan, i.def)?.z ?? 0;

/** The rack an item stands in or the thing it stands on. */
export function hostOf(plan: Plan, f: Floor, i: Item): Item | null {
  const z = zOf(plan, i), def = defOf(plan, i);
  if (z <= 0 || i.roof) return null;
  return f.items.find((h) => {
    if (h.id === i.id || !inside([i.x, i.y], rect(h.x, h.y, h.w, h.d, h.rot))) return false;
    const hd = defOf(plan, h), base = zOf(plan, h);
    if (def.units && hd.rack && z >= base && z < base + h.h) return true;
    return heights(hd, h).some((t) => Math.abs(base + t - z) < 5);
  }) ?? null;
}
/** Things standing on or in these items, which travel with them. */
export function withRiders(plan: Plan, f: Floor, ids: Set<string>): Set<string> {
  const all = new Set(ids);
  for (let grown = true; grown; ) {
    grown = false;
    for (const i of f.items) if (!all.has(i.id)) { const h = hostOf(plan, f, i); if (h && all.has(h.id)) { all.add(i.id); grown = true; } }
  }
  return all;
}

export const rackSlots = (plan: Plan, f: Floor, rack: Item): { from: number; to: number; id: string }[] => {
  const r = defOf(plan, rack).rack!, base = zOf(plan, rack) + r.z;
  return f.items.flatMap((i) => { const d = defOf(plan, i); return d.units && i.id !== rack.id && dist([i.x, i.y], [rack.x, rack.y]) < 400 && zOf(plan, i) < base + r.units * U && hostOf(plan, f, i)?.id === rack.id ? [{ from: Math.round((zOf(plan, i) - base) / U), to: Math.round((zOf(plan, i) - base) / U) + d.units, id: i.id }] : []; });
};
export const atSlot = (plan: Plan, rack: Item, slot: number) => Math.round(zOf(plan, rack) + defOf(plan, rack).rack!.z + slot * U);

/**
 * Settles an item where it has been put: into a rack, onto a bench, against
 * the ceiling or onto a roof. `keep` is its own id when it's already there.
 */
export function settle(plan: Plan, f: Floor, i: Item): Item {
  const def = defOf(plan, i), p: Pt = [i.x, i.y];
  const roof = def.on === "roof" ? plan.roofs.filter((r) => r.floor === f.id && onRoof(r, p)).at(-1) : undefined;
  if (roof) {
    // Panels line up with the slope, their back to the top of it.
    const s = slopeAt(roof, i.x, i.y), back = mod((Math.atan2(s.down[1], s.down[0]) * 180) / Math.PI - 90, 360);
    const off = mod(i.rot - back, 90);
    return { ...i, roof: roof.id, z: undefined, rot: i.roof ? (off < 12 || off > 78 ? mod(back + Math.round((i.rot - back) / 90) * 90, 360) : i.rot) : back };
  }
  const { roof: _drop, ...rest } = i;
  const it: Item = i.roof ? rest : i;
  const under = f.items.filter((h) => h.id !== i.id && inside(p, rect(h.x, h.y, h.w, h.d, h.rot)));
  if (def.units) {
    const rack = under.find((h) => defOf(plan, h).rack);
    if (rack) {
      const rd = defOf(plan, rack).rack!, taken = rackSlots(plan, f, rack).filter((s) => s.id !== i.id), n = Math.ceil(def.units);
      const free = (s: number) => s >= 0 && s + n <= rd.units && !taken.some((t) => s < t.to && s + n > t.from);
      const want = i.z ? Math.round((i.z - zOf(plan, rack) - rd.z) / U) : -1;
      const slot = free(want) ? want : Array.from({ length: rd.units }, (_, s) => s).find(free);
      if (slot !== undefined) {
        // Fronts line up with the rack's front posts.
        const at = add([rack.x, rack.y], turn([0, rack.d / 2 - 60 - i.d / 2], rack.rot));
        return { ...it, x: Math.round(at[0]), y: Math.round(at[1]), rot: rack.rot, z: atSlot(plan, rack, slot) };
      }
    }
  }
  if (def.on === "top") {
    const tops = under.flatMap((h) => heights(defOf(plan, h), h).map((t) => zOf(plan, h) + t));
    if (!tops.length) return { ...it, z: groundAt(f, p) };
    return { ...it, z: Math.round(i.z && tops.some((t) => Math.abs(t - i.z!) < 5) ? i.z : Math.max(...tops)) };
  }
  if (def.on === "ceiling") return { ...it, z: Math.max(0, ceilingAt(f, p) - i.h) };
  return it;
}

export const newItem = (def: ItemDef, x: number, y: number, rot = 0): Item => ({ id: newId(), def: def.id, x, y, rot, w: def.w, d: def.d, h: def.h, ...(def.z ? { z: def.z } : {}) });
export const addItem = (plan: Plan, floor: string, def: ItemDef, i: Item): Plan => {
  const p = def.id.startsWith("my:") && !plan.custom[def.id] ? { ...plan, custom: { ...plan.custom, [def.id]: def } } : plan;
  return onFloor(p, floor, (f) => ({ ...f, items: [...f.items, settle(p, f, raised(p, f, i, groundAt(f, [i.x, i.y])))] }));
};
export const editItems = (plan: Plan, floor: string, ids: Set<string>, fn: (i: Item) => Item): Plan => onFloor(plan, floor, (f) => ({ ...f, items: f.items.map((i) => (ids.has(i.id) ? fn(i) : i)) }));

/** An item moved up or down with the floor under it. Ones on the ceiling or on top of something see to themselves. */
function raised(plan: Plan, _f: Floor, i: Item, by: number): Item {
  if (!by || i.roof) return i;
  return { ...i, z: zOf(plan, i) + by };
}

/* --------------------------------------------------------------- everything */

const pick = (sel: Sel[], kind: Kind) => new Set(sel.filter((s) => s.kind === kind).map((s) => s.id));

export function removeSel(plan: Plan, floor: string, sel: Sel[]): Plan {
  let p = onFloor(plan, floor, (f) => {
    const items = pick(sel, "item"), locked = f.items.filter((i) => i.locked && items.has(i.id));
    locked.forEach((i) => items.delete(i.id));
    let g: Floor = {
      ...f, items: f.items.filter((i) => !items.has(i.id)), openings: f.openings.filter((o) => !pick(sel, "opening").has(o.id)),
      stairs: f.stairs.filter((s) => !pick(sel, "stair").has(s.id)), labels: f.labels.filter((s) => !pick(sel, "label").has(s.id)), measures: f.measures.filter((s) => !pick(sel, "measure").has(s.id)),
      ...(f.decks ? { decks: f.decks.filter((s) => !pick(sel, "deck").has(s.id)) } : {}),
    };
    const walls = pick(sel, "wall");
    // Things that stood on what's gone come down to the floor, with whatever is on them.
    if (items.size) {
      const drop = (i: Item): number => { const h = hostOf(plan, f, i); return !h ? 0 : items.has(h.id) ? zOf(plan, i) : drop(h); };
      g = { ...g, items: g.items.map((i) => { const d = drop(i); return d ? { ...i, z: Math.max(0, zOf(plan, i) - d) } : i; }) };
    }
    if (walls.size) g = removeWalls(g, walls);
    return g;
  });
  const roofs = pick(sel, "roof"), areas = pick(sel, "area");
  if (roofs.size) p = { ...p, roofs: p.roofs.filter((r) => !roofs.has(r.id)), floors: p.floors.map((f) => ({ ...f, items: f.items.filter((i) => !i.roof || !roofs.has(i.roof)) })) };
  if (areas.size) p = { ...p, areas: p.areas.filter((a) => !areas.has(a.id)) };
  return p;
}

const shift = <T extends { x: number; y: number }>(o: T, by: Pt): T => ({ ...o, x: Math.round(o.x + by[0]), y: Math.round(o.y + by[1]) });

/** Moves what's selected. A room moves its walls and everything standing in it. */
export function moveSel(plan: Plan, floor: string, sel: Sel[], by: Pt, opts: { settle?: boolean } = {}): Plan {
  if (!by[0] && !by[1]) return plan;
  let p = onFloor(plan, floor, (f) => {
    const unlocked = new Set([...pick(sel, "item")].filter((id) => !f.items.find((i) => i.id === id)?.locked));
    const riders = withRiders(plan, f, unlocked), walls = pick(sel, "wall");
    let g = walls.size ? moveWalls(f, [...walls], by) : f;
    g = {
      ...g, items: g.items.map((i) => (riders.has(i.id) ? shift(i, by) : i)), stairs: g.stairs.map((s) => (pick(sel, "stair").has(s.id) ? shift(s, by) : s)),
      labels: g.labels.map((s) => (pick(sel, "label").has(s.id) ? shift(s, by) : s)),
      measures: g.measures.map((m) => (pick(sel, "measure").has(m.id) ? { ...m, x1: Math.round(m.x1 + by[0]), y1: Math.round(m.y1 + by[1]), x2: Math.round(m.x2 + by[0]), y2: Math.round(m.y2 + by[1]) } : m)),
    };
    if (g.decks && pick(sel, "deck").size) g = { ...g, decks: g.decks.map((d) => (pick(sel, "deck").has(d.id) ? { ...d, pts: d.pts.map(([x, y]): Pt => [Math.round(x + by[0]), Math.round(y + by[1])]) } : d)) };
    // Carried onto a raised floor or a platform, or off it.
    if (g.decks || g.rooms.some((r) => r.level)) {
      const lift = new Map<string, number>();
      for (const id of riders) { let top = f.items.find((i) => i.id === id)!; for (let h = hostOf(plan, f, top); h && riders.has(h.id); h = hostOf(plan, f, top)) top = h; lift.set(id, groundAt(g, [top.x + by[0], top.y + by[1]]) - groundAt(f, [top.x, top.y])); }
      if (pick(sel, "deck").size) for (const i of f.items) if (!riders.has(i.id) && lookUp(plan, i.def)?.on !== "ceiling") lift.set(i.id, groundAt(g, [i.x, i.y]) - groundAt(f, [i.x, i.y]));
      g = { ...g, items: g.items.map((i) => raised(plan, g, i, lift.get(i.id) ?? 0)) };
    }
    if (opts.settle && unlocked.size) g = { ...g, items: g.items.map((i) => (unlocked.has(i.id) && !(hostOf(plan, g, i) && riders.has(hostOf(plan, g, i)!.id)) ? settle(plan, g, i) : i)) };
    return g;
  });
  const roofs = pick(sel, "roof"), areas = pick(sel, "area");
  if (roofs.size) p = { ...p, roofs: p.roofs.map((r) => (roofs.has(r.id) ? shift(r, by) : r)), floors: p.floors.map((f) => ({ ...f, items: f.items.map((i) => (i.roof && roofs.has(i.roof) ? shift(i, by) : i)) })) };
  if (areas.size) p = { ...p, areas: p.areas.map((a) => (areas.has(a.id) ? { ...a, pts: a.pts.map(([x, y]) => [Math.round(x + by[0]), Math.round(y + by[1])]) } : a)) };
  return p;
}

/** Turns what's selected about its middle. */
export function turnSel(plan: Plan, floor: string, sel: Sel[], deg: number): Plan {
  const f0 = floorOf(plan, floor), b = boxOf(plan, f0, sel);
  if (!b) return plan;
  const mid: Pt = [b[0] + b[2] / 2, b[1] + b[3] / 2];
  const ids = withRiders(plan, f0, new Set([...pick(sel, "item")].filter((id) => !f0.items.find((i) => i.id === id)?.locked)));
  const go = <T extends { x: number; y: number; rot: number }>(o: T, c: Pt = mid): T => { const [x, y] = add(c, turn(sub([o.x, o.y], c), deg)); return { ...o, x: Math.round(x), y: Math.round(y), rot: Math.round(mod(o.rot + deg, 360) * 100) / 100 }; };
  // One item turns about its own centre, so a quarter turn four times brings it back exactly.
  const only = sel.length === 1 && sel[0].kind === "item" ? f0.items.find((i) => i.id === sel[0].id) : undefined;
  const c: Pt = only ? [only.x, only.y] : mid;
  let p = onFloor(plan, floor, (f) => ({ ...f, items: f.items.map((i) => (ids.has(i.id) ? go(i, c) : i)), stairs: f.stairs.map((s) => (pick(sel, "stair").has(s.id) ? go(s, sel.length === 1 ? [s.x, s.y] : c) : s)) }));
  if (pick(sel, "roof").size) p = { ...p, roofs: p.roofs.map((r) => (pick(sel, "roof").has(r.id) ? go(r, sel.length === 1 ? [r.x, r.y] : c) : r)) };
  return p;
}

export function flipSel(plan: Plan, floor: string, sel: Sel[]): Plan {
  const items = pick(sel, "item"), stairs = pick(sel, "stair"), openings = pick(sel, "opening");
  return onFloor(plan, floor, (f) => ({
    ...f, items: f.items.map((i) => (items.has(i.id) ? { ...i, mirror: !i.mirror } : i)), stairs: f.stairs.map((s) => (stairs.has(s.id) ? { ...s, mirror: !s.mirror } : s)),
    openings: f.openings.map((o) => (openings.has(o.id) ? { ...o, hinge: !o.hinge } : o)),
  }));
}

export interface Clip { floor: Pick<Floor, "items" | "stairs" | "labels" | "measures" | "decks">; custom: Plan["custom"]; roofs: Roof[]; areas: Plan["areas"] }
export function copySel(plan: Plan, floor: string, sel: Sel[]): Clip | null {
  const f = floorOf(plan, floor), ids = withRiders(plan, f, pick(sel, "item"));
  const c: Clip = {
    floor: { items: f.items.filter((i) => ids.has(i.id)), stairs: f.stairs.filter((s) => pick(sel, "stair").has(s.id)), labels: f.labels.filter((s) => pick(sel, "label").has(s.id)), measures: f.measures.filter((s) => pick(sel, "measure").has(s.id)), decks: f.decks?.filter((s) => pick(sel, "deck").has(s.id)) },
    custom: {}, roofs: plan.roofs.filter((r) => pick(sel, "roof").has(r.id)), areas: plan.areas.filter((a) => pick(sel, "area").has(a.id)),
  };
  for (const i of c.floor.items) if (plan.custom[i.def]) c.custom[i.def] = plan.custom[i.def];
  return c.floor.items.length + c.floor.stairs.length + c.floor.labels.length + c.floor.measures.length + (c.floor.decks?.length ?? 0) + c.roofs.length + c.areas.length ? c : null;
}
/** Puts a copy down, moved by an amount, and says what to select. */
export function pasteClip(plan: Plan, floor: string, c: Clip, by: Pt): { plan: Plan; sel: Sel[] } {
  const groups = new Map<string, string>(), sel: Sel[] = [];
  const fresh = <T extends { id: string }>(kind: Kind, o: T): T => { const id = newId(); sel.push({ kind, id }); return { ...o, id }; };
  const items = c.floor.items.map((i) => { const { roof: _r, ...n } = shift(fresh("item", i), by); return i.group ? { ...n, group: groups.get(i.group) ?? groups.set(i.group, newId()).get(i.group)! } : n; });
  let p: Plan = { ...plan, custom: { ...c.custom, ...plan.custom }, roofs: [...plan.roofs, ...c.roofs.map((r) => ({ ...shift(fresh("roof", r), by), floor }))], areas: [...plan.areas, ...c.areas.map((a) => ({ ...fresh("area", a), pts: a.pts.map(([x, y]): Pt => [Math.round(x + by[0]), Math.round(y + by[1])]) }))] };
  p = onFloor(p, floor, (f) => ({
    ...f, items: [...f.items, ...items], stairs: [...f.stairs, ...c.floor.stairs.map((s) => shift(fresh("stair", s), by))], labels: [...f.labels, ...c.floor.labels.map((s) => shift(fresh("label", s), by))],
    measures: [...f.measures, ...c.floor.measures.map((m) => ({ ...fresh("measure", m), x1: Math.round(m.x1 + by[0]), y1: Math.round(m.y1 + by[1]), x2: Math.round(m.x2 + by[0]), y2: Math.round(m.y2 + by[1]) }))],
    ...(c.floor.decks?.length ? { decks: [...(f.decks ?? []), ...c.floor.decks.map((d) => ({ ...fresh("deck", d), pts: d.pts.map(([x, y]): Pt => [Math.round(x + by[0]), Math.round(y + by[1])]) }))] } : {}),
  }));
  // A copied solar panel settles onto whichever roof it lands on.
  p = onFloor(p, floor, (f) => ({ ...f, items: f.items.map((i) => (items.some((n) => n.id === i.id) && defOf(p, i).on === "roof" ? settle(p, f, i) : i)) }));
  return { plan: p, sel };
}

export type Align = "left" | "middle" | "right" | "top" | "centre" | "bottom" | "across" | "down";
export function alignSel(plan: Plan, floor: string, sel: Sel[], how: Align): Plan {
  const f = floorOf(plan, floor), ids = pick(sel, "item"), list = f.items.filter((i) => ids.has(i.id) && !i.locked).map((i) => ({ i, b: bounds(itemPoly(plan, i))! }));
  if (list.length < 2) return plan;
  const all = bounds(list.flatMap(({ b }) => [[b[0], b[1]], [b[0] + b[2], b[1] + b[3]]] as Pt[]))!, by = new Map<string, Pt>();
  if (how === "across" || how === "down") {
    const k = how === "across" ? 0 : 1, s = [...list].sort((p, q) => p.b[k] + p.b[k + 2] / 2 - q.b[k] - q.b[k + 2] / 2);
    const gap = (all[k + 2] - s.reduce((n, x) => n + x.b[k + 2], 0)) / (s.length - 1);
    let at = all[k];
    for (const x of s) { const d = at - x.b[k]; by.set(x.i.id, k ? [0, d] : [d, 0]); at += x.b[k + 2] + gap; }
  } else for (const { i, b } of list) {
    by.set(i.id, how === "left" ? [all[0] - b[0], 0] : how === "right" ? [all[0] + all[2] - b[0] - b[2], 0] : how === "middle" ? [all[0] + all[2] / 2 - b[0] - b[2] / 2, 0]
      : how === "top" ? [0, all[1] - b[1]] : how === "bottom" ? [0, all[1] + all[3] - b[1] - b[3]] : [0, all[1] + all[3] / 2 - b[1] - b[3] / 2]);
  }
  return [...by].reduce((p, [id, d]) => moveSel(p, floor, [{ kind: "item", id }], d), plan);
}

/** Selecting one of a group selects all of it. */
export function withGroups(f: Floor, sel: Sel[]): Sel[] {
  const groups = new Set(sel.flatMap((s) => (s.kind === "item" ? f.items.find((i) => i.id === s.id)?.group ?? [] : [])));
  if (!groups.size) return sel;
  return [...sel, ...f.items.filter((i) => i.group && groups.has(i.group) && !sel.some((s) => s.kind === "item" && s.id === i.id)).map((i): Sel => ({ kind: "item", id: i.id }))];
}

export function polyOf(plan: Plan, f: Floor, s: Sel): Pt[] | null {
  const by = <T extends { id: string }>(l: T[]) => l.find((x) => x.id === s.id);
  switch (s.kind) {
    case "item": { const i = by(f.items); return i ? itemPoly(plan, i) : null; }
    case "wall": return shapes(f).walls.get(s.id)?.poly ?? null;
    case "opening": { const o = by(f.openings), w = o && shapes(f).walls.get(o.wall); return o && w ? [[o.at - o.w / 2, 1], [o.at + o.w / 2, 1], [o.at + o.w / 2, -1], [o.at - o.w / 2, -1]].map(([q, k]) => add(add(w.a, w.u, q), w.n, (k * w.wall.t) / 2)) : null; }
    case "stair": { const x = by(f.stairs); if (!x) return null; const z = stairSize(x); return rect(x.x, x.y, z.w, z.d, x.rot); }
    case "roof": { const r = by(plan.roofs); return r ? rect(r.x, r.y, r.w, r.d, r.rot) : null; }
    case "area": return by(plan.areas)?.pts ?? null;
    case "deck": return by(f.decks ?? [])?.pts ?? null;
    case "label": { const l = by(f.labels); return l ? rect(l.x, l.y, Math.max(1, l.text.length) * l.size * 0.55, l.size * 1.2) : null; }
    case "measure": { const m = by(f.measures); return m ? [[m.x1, m.y1], [m.x2, m.y2]] : null; }
    case "room": return findRooms(f).find((r) => r.key === s.id)?.poly ?? null;
  }
}
export const boxOf = (plan: Plan, f: Floor, sel: Sel[]): Box | null => bounds(sel.flatMap((s) => polyOf(plan, f, s) ?? []));

/** What's under a point: small things win over the big things they're on. */
export function hit(plan: Plan, f: Floor, p: Pt, tol: number, roofs = false): Sel | null {
  const near = (a: Pt, b: Pt, d: number) => onSegment(p, a, b).d <= d;
  for (const l of f.labels) if (inside(p, polyOf(plan, f, { kind: "label", id: l.id })!)) return { kind: "label", id: l.id };
  for (const m of f.measures) if (near([m.x1, m.y1], [m.x2, m.y2], tol)) return { kind: "measure", id: m.id };
  const { walls, rooms } = shapes(f);
  for (const o of f.openings) { const w = walls.get(o.wall); if (w && near(add(w.a, w.u, o.at - o.w / 2), add(w.a, w.u, o.at + o.w / 2), Math.max(w.wall.t / 2, tol))) return { kind: "opening", id: o.id }; }
  const ground = f === plan.floors[0];
  const items = f.items.filter((i) => (roofs || !i.roof) && (inside(p, itemPoly(plan, i)) || (Math.min(i.w, i.d) < tol * 2 && dist([i.x, i.y], p) < Math.max(tol, i.w / 2) && inside(p, rect(i.x, i.y, Math.max(i.w, tol * 2), Math.max(i.d, tol * 2), i.rot)))));
  if (items.length) return { kind: "item", id: items.sort((a, b) => a.w * a.d - b.w * b.d || zOf(plan, b) - zOf(plan, a))[0].id };
  for (const w of walls.values()) if (inside(p, w.poly) || near(w.a, w.b, tol)) return { kind: "wall", id: w.wall.id };
  for (const s of f.stairs) if (inside(p, stairOpening(s))) return { kind: "stair", id: s.id };
  if (roofs) for (const r of [...plan.roofs].reverse()) if (r.floor === f.id && onRoof(r, p)) return { kind: "roof", id: r.id };
  const decks = (f.decks ?? []).filter((d) => inside(p, d.pts)).sort((a, b) => Math.abs(area(a.pts)) - Math.abs(area(b.pts)));
  if (decks.length) return { kind: "deck", id: decks[0].id };
  const room = rooms.find((r) => inside(p, r.poly) && !r.holes.some((h) => inside(p, h)));
  if (room) return { kind: "room", id: room.key };
  if (!roofs) for (const r of plan.roofs) if (r.floor === f.id) { const c = rect(r.x, r.y, r.w + r.overhang * 2, r.d + r.overhang * 2, r.rot); if (c.some((a, i) => near(a, c[(i + 1) % 4], tol))) return { kind: "roof", id: r.id }; }
  if (ground) for (const a of [...plan.areas].sort((x, y) => Math.abs(area(x.pts)) - Math.abs(area(y.pts)))) if (inside(p, a.pts)) return { kind: "area", id: a.id };
  return null;
}

/** Everything a dragged box takes in completely. */
export function inBox(plan: Plan, f: Floor, a: Pt, b: Pt): Sel[] {
  const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
  const all: Sel[] = [...f.items.filter((i) => !i.locked && !i.roof).map((i): Sel => ({ kind: "item", id: i.id })), ...f.walls.map((w): Sel => ({ kind: "wall", id: w.id })), ...f.stairs.map((s): Sel => ({ kind: "stair", id: s.id })), ...f.labels.map((s): Sel => ({ kind: "label", id: s.id })), ...f.measures.map((s): Sel => ({ kind: "measure", id: s.id }))];
  return all.filter((s) => polyOf(plan, f, s)?.every((p) => p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1));
}

export const setWall = (plan: Plan, floor: string, ids: Set<string>, change: { t?: number; h?: number | undefined }) =>
  onFloor(plan, floor, (f) => clampOpenings({ ...f, walls: f.walls.map((w) => (ids.has(w.id) ? { ...w, ...change } : w)) }));

/** Changes a level's platforms and openings. What stands there goes up or down with them. */
export function setDecks(plan: Plan, floor: string, fn: (d: Deck[]) => Deck[]): Plan {
  return onFloor(plan, floor, (f) => { const { decks: _d, ...rest } = f, next = fn(f.decks ?? []); return relift(plan, f, next.length ? { ...rest, decks: next } : rest); });
}
function relift(plan: Plan, was: Floor, now: Floor): Floor {
  let any = false;
  const items = now.items.map((i) => { if (i.roof || lookUp(plan, i.def)?.on === "ceiling") return i; const at: Pt = [i.x, i.y], by = groundAt(now, at) - groundAt(was, at); any ||= !!by; return raised(plan, now, i, by); });
  return any ? { ...now, items } : now;
}
/** Changes what's kept about a room: its name, level, ceiling, floor. Its things go up and down with it. */
export function setRoom(plan: Plan, floor: string, key: string, change: Partial<Omit<RoomName, "id" | "x" | "y">>): Plan {
  return onFloor(plan, floor, (f) => {
    const r = findRooms(f).find((x) => x.key === key);
    if (!r) return f;
    const next: RoomName = { name: r.name, ...r.info, ...change, id: r.nameId ?? newId(), x: Math.round(r.at[0]), y: Math.round(r.at[1]) };
    for (const k of Object.keys(next) as (keyof RoomName)[]) if (next[k] === undefined || next[k] === false || (k === "level" && !next.level)) delete next[k];
    const plain = !next.name && Object.keys(next).length === 4, rooms = f.rooms.filter((x) => x.id !== r.nameId), g: Floor = { ...f, rooms: plain ? rooms : [...rooms, next] };
    const within = (p: Pt) => inside(p, r.poly) && !r.holes.some((h) => inside(p, h));
    return { ...g, items: f.items.map((i) => { const at: Pt = [i.x, i.y]; if (!within(at) || i.roof) return i; return lookUp(plan, i.def)?.on === "ceiling" ? settle(plan, g, i) : raised(plan, g, i, groundAt(g, at) - groundAt(f, at)); }) };
  });
}
export const nameRoom = (plan: Plan, floor: string, key: string, name: string): Plan => setRoom(plan, floor, key, { name: name.trim().slice(0, 200) });

/** A mezzanine inside a floor, with a platform over part of it to start from. */
export function addMezzanine(plan: Plan, host: string, pts: Pt[] | null): { plan: Plan; id: string } {
  const at = plan.floors.findIndex((f) => f.id === host), h = plan.floors[at], tall = Math.max(h.height, ...findRooms(h).map((r) => ceilingAt(h, r.at))), mezz = Math.max(500, Math.round(Math.min(tall / 2, 2700) / 50) * 50);
  const others = plan.floors.filter((f) => f.mezz).length, fresh: Floor = { ...emptyFloor(others ? `Mezzanine ${others + 1}` : "Mezzanine"), mezz, height: Math.max(1500, tall - mezz), ...(pts ? { decks: [{ id: newId(), kind: "deck", pts, rail: "steel" }] } : {}) };
  let end = at + 1;
  while (plan.floors[end]?.mezz) end++;
  return { plan: { ...plan, floors: [...plan.floors.slice(0, end), fresh, ...plan.floors.slice(end)] }, id: fresh.id };
}
/** A level gone, and with it any mezzanine inside it and every roof on it. */
export function removeFloor(plan: Plan, id: string): Plan {
  const at = plan.floors.findIndex((f) => f.id === id), gone = new Set([id]);
  if (!plan.floors[at]?.mezz) for (let i = at + 1; plan.floors[i]?.mezz; i++) gone.add(plan.floors[i].id);
  const floors = plan.floors.filter((f) => !gone.has(f.id)).map((f) => (f.stairs.some((s) => s.to && gone.has(s.to)) ? { ...f, stairs: f.stairs.map((s) => { if (!s.to || !gone.has(s.to)) return s; const { to: _t, ...rest } = s; return rest; }) } : f));
  return floors.length && !floors[0].mezz ? { ...plan, floors, roofs: plan.roofs.filter((r) => !gone.has(r.floor)) } : plan;
}
