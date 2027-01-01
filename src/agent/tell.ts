import { DOORS, floorBase, type Floor, type Item, type Plan } from "../../shared/plan.ts";
import { defOf } from "../catalogue/index.ts";
import { hostOf, itemPoly, zOf } from "../editor/ops.ts";
import { roomAt, roomTop, stairRise } from "../geometry/levels.ts";
import { along, shapes } from "../geometry/walls.ts";
import { add, bounds, dot, rect, sub, unit, type Pt } from "../geometry/vec.ts";

/** A plan in words and numbers an agent can work from: everything with its id, place and size. */
export function tell(plan: Plan, only?: Floor) {
  return {
    units: "Whole millimetres. x goes right, y goes DOWN the page, turns are degrees clockwise. An item's x, y is its centre; at turn 0 its front faces +y.",
    floors: plan.floors.filter((f) => !only || f.id === only.id).map((f) => {
      const s = shapes(f);
      return {
        id: f.id, name: f.name, ceiling: f.height, above_ground: floorBase(plan, f.id), ...(f.mezz ? { mezzanine: true } : {}),
        rooms: s.rooms.map((r) => { const [x, y, w, d] = bounds(r.poly)!; return { name: r.name || null, at: r.at.map(Math.round), area_m2: +(r.area / 1e6).toFixed(2), inside: { from: [x, y].map(Math.round), to: [x + w, y + d].map(Math.round) }, ceiling: roomTop(f, r) - (r.info?.level ?? 0), ...(r.info?.level ? { level: r.info.level } : {}), ...(r.info?.finish ? { finish: r.info.finish } : {}), ...(r.info?.open ? { open_to_below: true } : {}) }; }),
        walls: [...s.walls.values()].map((w) => ({ id: w.wall.id, from: w.a.map(Math.round), to: w.b.map(Math.round), thickness: w.wall.t, ...(w.wall.h ? { height: w.wall.h } : {}) })),
        openings: f.openings.flatMap((o) => { const w = s.walls.get(o.wall); return w ? [{ id: o.id, kind: o.kind, at: along(w, o.at).map(Math.round), width: o.w, height: o.h, sill: o.sill, wall: o.wall }] : []; }),
        items: f.items.map((i) => ({ id: i.id, item: i.def, name: i.name || defOf(plan, i).name, x: i.x, y: i.y, turn: i.rot, width: i.w, depth: i.d, height: i.h, ...(zOf(plan, i) ? { z: zOf(plan, i) } : {}), ...(i.locked ? { locked: true } : {}), ...(i.roof ? { on_roof: i.roof } : {}), ...(roomAt(f, [i.x, i.y])?.name ? { room: roomAt(f, [i.x, i.y])!.name } : {}) })),
        ...(f.stairs.length ? { stairs: f.stairs.map((x) => ({ id: x.id, kind: x.kind, x: x.x, y: x.y, turn: x.rot, width: x.w, length: x.l, climbs: stairRise(plan, f, x), ...(x.to ? { to: x.to } : {}) })) } : {}),
        ...(f.decks?.length ? { platforms: f.decks.map((d) => ({ id: d.id, kind: d.kind, points: d.pts, ...(d.z ? { height: d.z } : {}), ...(d.rail ? { railing: d.rail } : {}) })) } : {}),
        ...(f.labels.length ? { labels: f.labels.map(({ id, x, y, text }) => ({ id, x, y, text })) } : {}),
      };
    }),
    ...(plan.roofs.length ? { roofs: plan.roofs.map((r) => ({ id: r.id, floor: r.floor, kind: r.kind, x: r.x, y: r.y, width: r.w, depth: r.d, turn: r.rot, pitch: r.pitch })) } : {}),
    ...(plan.areas.length ? { ground: plan.areas.map((a) => ({ id: a.id, kind: a.kind, points: a.pts, ...(a.name ? { name: a.name } : {}) })) } : {}),
  };
}

/** Whether two convex outlines share more than a sliver. */
function meets(a: Pt[], b: Pt[], slack = 5): boolean {
  // Most things are nowhere near each other, and this settles those quickly.
  for (const k of [0, 1] as const) if (Math.max(a[0][k], a[1][k], a[2][k], a[3][k]) < Math.min(b[0][k], b[1][k], b[2][k], b[3][k]) || Math.max(b[0][k], b[1][k], b[2][k], b[3][k]) < Math.min(a[0][k], a[1][k], a[2][k], a[3][k])) return false;
  for (const poly of [a, b]) for (let i = 0; i < poly.length; i++) {
    const u = unit(sub(poly[(i + 1) % poly.length], poly[i])), n: Pt = [-u[1], u[0]], sa = a.map((p) => dot(p, n)), sb = b.map((p) => dot(p, n));
    if (Math.min(Math.max(...sa), Math.max(...sb)) - Math.max(Math.min(...sa), Math.min(...sb)) < slack) return false;
  }
  return true;
}

/** What's in the way of what: items through walls, into each other, or blocking a door. */
export function problems(plan: Plan, only?: Floor): string[] {
  const out: string[] = [];
  for (const f of plan.floors) {
    if (only && f.id !== only.id) continue;
    const s = shapes(f), list = f.items.filter((i) => !i.roof).map((i) => ({ i, poly: itemPoly(plan, i), z: zOf(plan, i), def: defOf(plan, i), name: `${i.name || defOf(plan, i).name} (${i.id})` })), where = plan.floors.length > 1 ? ` on ${f.name}` : "";
    const held = (a: Item, b: Item) => { for (let h = hostOf(plan, f, a); h; h = hostOf(plan, f, h)) if (h.id === b.id) return true; return false; };
    for (const x of list) {
      if (x.def.on !== "wall") for (const w of s.walls.values()) if (meets(x.poly, rect((w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2, w.len, w.wall.t, (Math.atan2(w.u[1], w.u[0]) * 180) / Math.PI))) { out.push(`${x.name} goes into wall ${w.wall.id}${where}.`); break; }
      for (const o of f.openings) {
        const w = s.walls.get(o.wall);
        if (!w || !(DOORS as readonly string[]).includes(o.kind) || o.kind === "garage" || o.kind === "roller" || x.z > 1900 || x.i.h < 60) continue;
        // 600 mm clear on both sides is enough to walk through.
        if (meets(x.poly, rect(...(add(w.a, w.u, o.at) as Pt), o.w - 40, w.wall.t + 1200, (Math.atan2(w.u[1], w.u[0]) * 180) / Math.PI))) out.push(`${x.name} is in the way of door ${o.id}${where}.`);
      }
    }
    for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
      const x = list[a], y = list[b];
      if (x.i.h < 40 || y.i.h < 40 || Math.min(x.z + x.i.h, y.z + y.i.h) - Math.max(x.z, y.z) < 5 || !meets(x.poly, y.poly) || held(x.i, y.i) || held(y.i, x.i)) continue;
      out.push(`${x.name} and ${y.name} are in the same place${where}.`);
    }
  }
  return out;
}
