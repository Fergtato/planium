import { z } from "zod";
import { AREAS, DOORS, emptyFloor, FINISHES, LIMIT, newId, planSchema, RAILS, WINDOWS, type Deck, type Floor, type Item, type ItemDef, type Plan, type Stair } from "../../shared/plan.ts";
import { lookUp } from "../catalogue/index.ts";
import { addItem, addMezzanine, newItem, onFloor, removeFloor, removeSel, setDecks, setRoom, setWall, type Kind } from "../editor/ops.ts";
import { addRoom, addWall, clampOpenings, moveWalls } from "../geometry/edit.ts";
import { groundAt, roomAt, stairRise } from "../geometry/levels.ts";
import { OPENINGS } from "../geometry/openings.ts";
import { snapItem } from "../geometry/snap.ts";
import { goodRun } from "../editor/handles.ts";
import { onSegment, type Pt } from "../geometry/vec.ts";
import { shapes, sideOf } from "../geometry/walls.ts";

/*
 * What an AI agent can do to a plan. Each step says one thing in plain terms
 * and goes through the same operations the editor uses. A list of steps is
 * done whole or not at all.
 */

/** Something the agent asked for that can't be done, worded so it can put it right. */
export class StepError extends Error {}

const mm = z.number().min(-LIMIT).max(LIMIT).transform(Math.round), len = z.number().min(1).max(LIMIT).transform(Math.round), at = z.tuple([mm, mm]), id = z.string().min(1).max(64);
const floor = z.string().max(200).optional().describe("Floor id or name. Left out: the first floor."), text = z.string().trim().max(200), deg = z.number().min(-3600).max(3600);
const step = <N extends string, S extends z.ZodRawShape>(name: N, about: string, shape: S) => z.object({ do: z.literal(name), ...shape }).strict().describe(about);

export const stepSchema = z.discriminatedUnion("do", [
  step("add_room", "Four walls round a rectangle. from and to are opposite corners of the INSIDE space. Walls already there are shared.", { floor, from: at, to: at, wall: len.optional().describe("Wall thickness, 100 if left out"), name: text.optional(), finish: z.enum(FINISHES).optional() }),
  step("add_wall", "One wall along its centre line. It joins whatever it touches or crosses.", { floor, from: at, to: at, thickness: len.optional() }),
  step("move_wall", "Shift a wall sideways. Walls joined to it stretch.", { wall: id, by: at }),
  step("set_wall", "Change a wall's thickness or height.", { wall: id, thickness: len.optional(), height: len.nullable().optional().describe("null goes back to the floor's height") }),
  step("add_opening", "A door, window or plain opening in the wall nearest to a point.", { floor, kind: z.enum([...DOORS, ...WINDOWS, "opening"]), at, width: len.optional(), height: len.optional(), sill: z.number().min(0).max(20000).transform(Math.round).optional(), opens_towards: at.optional().describe("A point on the side it opens to"), other_hinge: z.boolean().optional() }),
  step("set_opening", "Change a door or window. at moves it along its own wall.", { opening: id, kind: z.enum([...DOORS, ...WINDOWS, "opening"]).optional(), at: at.optional(), width: len.optional(), height: len.optional(), sill: z.number().min(0).max(20000).transform(Math.round).optional(), opens_towards: at.optional(), other_hinge: z.boolean().optional() }),
  step("set_room", "Name a room or change its floor and ceiling. at is any point inside it.", { floor, at, name: text.optional(), finish: z.enum(FINISHES).optional(), level: z.number().min(-5000).max(5000).transform(Math.round).optional().describe("How far its floor is above the rest of this floor"), ceiling: z.number().min(1500).max(20000).transform(Math.round).nullable().optional().describe("Its own ceiling height. null: the floor's"), open_to_below: z.boolean().optional() }),
  step("add_item", "Put a library item down. x, y is its centre. Use search_library for ids and sizes.", { floor, item: id, x: mm, y: mm, turn: deg.optional().describe("Degrees clockwise. At 0 its front faces down the page (+y). Left out: its back goes to a wall close by"), z: mm.optional().describe("Height of its underside. Left out: where it belongs, such as on top of a bench under it"), width: len.optional(), depth: len.optional(), height: len.optional(), name: text.optional(), locked: z.boolean().optional() }),
  step("set_item", "Move, turn, resize, rename or lock an item.", { item: id, x: mm.optional(), y: mm.optional(), turn: deg.optional(), z: mm.optional(), width: len.optional(), depth: len.optional(), height: len.optional(), name: text.optional(), mirror: z.boolean().optional(), locked: z.boolean().optional() }),
  step("add_stairs", "Stairs. x, y is the centre. They start at the front (+y at turn 0) and climb towards -y.", { floor, kind: z.enum(["straight", "l", "u", "spiral"]), x: mm, y: mm, turn: deg.optional(), width: len.optional(), length: len.optional(), to: z.string().optional().describe("Floor id or name it goes up to. Left out: the next one"), handrails: z.boolean().optional(), mirror: z.boolean().optional() }),
  step("add_platform", "A raised platform to stand on, or a hole in the floor (kind void). On a mezzanine, platforms are its floor.", { floor, kind: z.enum(["deck", "void"]).optional(), points: z.array(at).min(3).max(400), railing: z.enum(RAILS).optional(), height: z.number().min(0).max(5000).transform(Math.round).optional() }),
  step("add_roof", "A roof over a rectangle. x, y is its centre. A gable's ridge runs along the depth.", { floor, kind: z.enum(["flat", "shed", "gable", "hip"]), x: mm, y: mm, width: len, depth: len, turn: deg.optional(), pitch: z.number().min(0).max(75).optional(), overhang: z.number().min(0).max(5000).transform(Math.round).optional() }),
  step("add_ground", "An area of ground outside.", { kind: z.enum(AREAS), points: z.array(at).min(3).max(400), name: text.optional() }),
  step("add_label", "Words on the drawing.", { floor, x: mm, y: mm, text: text.min(1), size: z.number().min(50).max(5000).transform(Math.round).optional() }),
  step("add_floor", "A new floor on top, or a mezzanine inside one.", { name: text.min(1).optional(), height: z.number().min(1500).max(20000).transform(Math.round).optional(), mezzanine_in: z.string().optional().describe("Floor id or name the mezzanine is inside"), points: z.array(at).min(3).max(400).optional().describe("The mezzanine's first platform") }),
  step("set_floor", "Rename a floor or change its ceiling height.", { floor: z.string(), name: text.min(1).optional(), height: z.number().min(1500).max(20000).transform(Math.round).optional(), above: z.number().min(500).max(18000).transform(Math.round).optional().describe("Mezzanines only: how far above the floor below") }),
  step("remove", "Delete things by id: items, walls, openings, stairs, roofs, platforms, ground, labels, or a whole floor.", { ids: z.array(id).min(1).max(500) }),
]);
export type Step = z.infer<typeof stepSchema>;

const has = (f: Floor, key: "items" | "walls" | "openings" | "stairs" | "labels" | "measures" | "decks", x: string) => (f[key] ?? []).some((o: { id: string }) => o.id === x);
export function findFloor(p: Plan, which?: string): Floor {
  if (!which) return p.floors[0];
  const f = p.floors.find((x) => x.id === which) ?? p.floors.find((x) => x.name.toLowerCase() === which.toLowerCase());
  if (!f) throw new StepError(`There's no floor "${which}". The floors are: ${p.floors.map((x) => `${x.name} (${x.id})`).join(", ")}.`);
  return f;
}
function holder(p: Plan, key: "items" | "walls" | "openings", x: string, what: string): Floor {
  const f = p.floors.find((g) => has(g, key, x));
  if (!f) throw new StepError(`There's no ${what} with the id ${x}. Use get_plan to see what's there.`);
  return f;
}
const given = <T extends object>(o: T): Partial<T> => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;

/** One step. Returns the new plan and the ids of what it made. */
function one(p: Plan, s: Step, find: (id: string) => ItemDef | undefined): { plan: Plan; ids: string[] } {
  const made = (plan: Plan, ids: string[] = []) => ({ plan, ids });
  switch (s.do) {
    case "add_room": {
      const f = findFloor(p, s.floor), old = new Set(f.walls.map((w) => w.id));
      if (Math.abs(s.to[0] - s.from[0]) < 200 || Math.abs(s.to[1] - s.from[1]) < 200) throw new StepError("A room has to be at least 200 mm each way.");
      let q = onFloor(p, f.id, (g) => addRoom(g, s.from, s.to, s.wall ?? 100));
      const g = findFloor(q, f.id), mid: Pt = [(s.from[0] + s.to[0]) / 2, (s.from[1] + s.to[1]) / 2], r = roomAt(g, mid);
      if (r && (s.name || s.finish)) q = setRoom(q, f.id, r.key, given({ name: s.name, finish: s.finish }));
      return made(q, g.walls.filter((w) => !old.has(w.id)).map((w) => w.id));
    }
    case "add_wall": {
      const f = findFloor(p, s.floor), old = new Set(f.walls.map((w) => w.id)), q = onFloor(p, f.id, (g) => addWall(g, s.from, s.to, s.thickness ?? 100)), ids = findFloor(q, f.id).walls.filter((w) => !old.has(w.id)).map((w) => w.id);
      if (!ids.length) throw new StepError("That wall is too short, or there's already one there.");
      return made(q, ids);
    }
    case "move_wall": { const f = holder(p, "walls", s.wall, "wall"); return made(onFloor(p, f.id, (g) => moveWalls(g, [s.wall], s.by)), [s.wall]); }
    case "set_wall": { const f = holder(p, "walls", s.wall, "wall"); return made(setWall(p, f.id, new Set([s.wall]), { ...(s.thickness ? { t: s.thickness } : {}), ...(s.height !== undefined ? { h: s.height ?? undefined } : {}) }), [s.wall]); }
    case "add_opening": {
      const f = findFloor(p, s.floor), near = [...shapes(f).walls.values()].map((w) => ({ w, on: onSegment(s.at, w.a, w.b) })).sort((a, b) => a.on.d - b.on.d)[0], usual = OPENINGS[s.kind];
      if (!near || near.on.d > 1000) throw new StepError(`There's no wall within 1 m of ${s.at.join(", ")} to put a ${usual.name.toLowerCase()} in.`);
      const o = { id: newId(), wall: near.w.wall.id, kind: s.kind, at: Math.round(near.on.k * near.w.len), w: s.width ?? usual.w, h: s.height ?? usual.h, sill: s.sill ?? usual.sill, ...(s.opens_towards && sideOf(near.w, s.opens_towards) < 0 ? { flip: true } : {}), ...(s.other_hinge ? { hinge: true } : {}) };
      const q = onFloor(p, f.id, (g) => clampOpenings({ ...g, openings: [...g.openings, o] }));
      if (!has(findFloor(q, f.id), "openings", o.id)) throw new StepError("That wall is too short for it.");
      return made(q, [o.id]);
    }
    case "set_opening": {
      const f = holder(p, "openings", s.opening, "door or window"), o = f.openings.find((x) => x.id === s.opening)!, w = shapes(f).walls.get(o.wall);
      const next = { ...o, ...given({ kind: s.kind, w: s.width, h: s.height, sill: s.sill, hinge: s.other_hinge, at: s.at && w ? Math.round(onSegment(s.at, w.a, w.b).k * w.len) : undefined, flip: s.opens_towards && w ? sideOf(w, s.opens_towards) < 0 : undefined }) };
      return made(onFloor(p, f.id, (g) => clampOpenings({ ...g, openings: g.openings.map((x) => (x.id === o.id ? next : x)) })), [o.id]);
    }
    case "set_room": {
      const f = findFloor(p, s.floor), r = roomAt(f, s.at);
      if (!r) throw new StepError(`${s.at.join(", ")} isn't inside a room on ${f.name}. A room needs walls all the way round.`);
      return made(setRoom(p, f.id, r.key, { ...given({ name: s.name, finish: s.finish, level: s.level, open: s.open_to_below }), ...(s.ceiling !== undefined ? { ceiling: s.ceiling ?? undefined } : {}) }));
    }
    case "add_item": {
      const f = findFloor(p, s.floor), def = find(s.item);
      if (!def) throw new StepError(`There's no library item "${s.item}". Use search_library to find its id.`);
      const i = { ...newItem(def, s.x, s.y, s.turn ?? 0), ...given({ w: s.width, d: s.depth, h: s.height, name: s.name, locked: s.locked }) } as Item;
      const mount = def.on === "wall", snap = mount || (s.turn === undefined && def.back) ? snapItem(f, i, { tol: 300, grid: 1, back: true, mount, others: f.items.filter((x) => !x.roof) }) : null;
      if (snap) Object.assign(i, { x: snap.x, y: snap.y, rot: snap.rot });
      let q = addItem(p, f.id, def, i);
      if (s.z !== undefined) q = onFloor(q, f.id, (g) => ({ ...g, items: g.items.map((x) => (x.id === i.id ? { ...x, z: s.z } : x)) }));
      return made(q, [i.id]);
    }
    case "set_item": {
      const f = holder(p, "items", s.item, "item"), i = f.items.find((x) => x.id === s.item)!;
      if (i.locked && s.locked !== false) throw new StepError(`${i.name || s.item} is locked. Ask the person first, then send locked: false with the change.`);
      const next = { ...i, ...given({ x: s.x, y: s.y, rot: s.turn, z: s.z, w: s.width, d: s.depth, h: s.height, name: s.name, mirror: s.mirror, locked: s.locked }) } as Item;
      // Moving onto a raised floor takes it up, as it does by hand.
      if (s.z === undefined && (s.x !== undefined || s.y !== undefined) && !i.roof) { const by = groundAt(f, [next.x, next.y]) - groundAt(f, [i.x, i.y]); if (by) next.z = (i.z ?? lookUp(p, i.def)?.z ?? 0) + by; }
      return made(onFloor(p, f.id, (g) => ({ ...g, items: g.items.map((x) => (x.id === i.id ? next : x)) })), [i.id]);
    }
    case "add_stairs": {
      const f = findFloor(p, s.floor), to = s.to ? findFloor(p, s.to).id : undefined, base: Stair = { id: newId(), kind: s.kind, x: s.x, y: s.y, rot: s.turn ?? 0, w: s.width ?? (s.kind === "spiral" ? 1800 : 900), l: s.length ?? 3000, ...(to ? { to } : {}), ...(s.handrails ? { rail: true } : {}), ...(s.mirror ? { mirror: true } : {}) };
      const run = goodRun(stairRise(p, f, base)), stair = { ...base, l: s.length ?? (s.kind === "straight" ? run : Math.round(run / 2 + 600)) };
      return made(onFloor(p, f.id, (g) => ({ ...g, stairs: [...g.stairs, stair] })), [stair.id]);
    }
    case "add_platform": {
      const f = findFloor(p, s.floor), d: Deck = { id: newId(), kind: s.kind ?? "deck", pts: s.points, ...(s.railing ? { rail: s.railing } : {}), ...(s.height ? { z: s.height } : {}) };
      return made(setDecks(p, f.id, (x) => [...x, d]), [d.id]);
    }
    case "add_roof": { const f = findFloor(p, s.floor), r = { id: newId(), floor: f.id, kind: s.kind, x: s.x, y: s.y, w: s.width, d: s.depth, rot: s.turn ?? 0, pitch: s.pitch ?? (s.kind === "flat" ? 0 : s.kind === "shed" ? 10 : 30), overhang: s.overhang ?? (s.kind === "flat" ? 100 : 300) }; return made({ ...p, roofs: [...p.roofs, r] }, [r.id]); }
    case "add_ground": { const a = { id: newId(), kind: s.kind, pts: s.points, ...(s.name ? { name: s.name } : {}) }; return made({ ...p, areas: [...p.areas, a] }, [a.id]); }
    case "add_label": { const f = findFloor(p, s.floor), l = { id: newId(), x: s.x, y: s.y, text: s.text, size: s.size ?? 250 }; return made(onFloor(p, f.id, (g) => ({ ...g, labels: [...g.labels, l] })), [l.id]); }
    case "add_floor": {
      if (s.mezzanine_in) {
        const host = findFloor(p, s.mezzanine_in);
        if (host.mezz) throw new StepError("A mezzanine goes inside an ordinary floor, not another mezzanine.");
        const r = addMezzanine(p, host.id, s.points ?? null);
        return made(onFloor(r.plan, r.id, (g) => ({ ...g, ...given({ name: s.name, height: s.height }) })), [r.id]);
      }
      const f = { ...emptyFloor(s.name ?? `Floor ${p.floors.filter((x) => !x.mezz).length + 1}`), ...given({ height: s.height }) };
      return made({ ...p, floors: [...p.floors, f] }, [f.id]);
    }
    case "set_floor": {
      const f = findFloor(p, s.floor);
      if (s.above !== undefined && !f.mezz) throw new StepError(`${f.name} isn't a mezzanine. Only a mezzanine has "above".`);
      return made(onFloor(p, f.id, (g) => ({ ...g, ...given({ name: s.name, height: s.height, mezz: s.above }) })), [f.id]);
    }
    case "remove": {
      let q = p;
      for (const x of s.ids) {
        if (q.floors.some((f) => f.id === x)) { const r = removeFloor(q, x); if (r === q) throw new StepError("The first floor can't be removed while it's the only one, or with a mezzanine left in its place."); q = r; continue; }
        const kinds: [Kind, (f: Floor) => boolean][] = [["item", (f) => has(f, "items", x)], ["wall", (f) => has(f, "walls", x)], ["opening", (f) => has(f, "openings", x)], ["stair", (f) => has(f, "stairs", x)], ["label", (f) => has(f, "labels", x)], ["measure", (f) => has(f, "measures", x)], ["deck", (f) => has(f, "decks", x)]];
        let hit: { kind: Kind; floor: string } | null = null;
        for (const f of q.floors) for (const [kind, test] of kinds) if (test(f)) hit = { kind, floor: f.id };
        if (q.roofs.some((r) => r.id === x)) hit = { kind: "roof", floor: q.floors[0].id };
        if (q.areas.some((a) => a.id === x)) hit = { kind: "area", floor: q.floors[0].id };
        // A wall's doors go with it, so one removed just before may already be gone.
        if (!hit) { if (p.floors.some((f) => has(f, "openings", x) || has(f, "walls", x))) continue; throw new StepError(`There's nothing with the id ${x}.`); }
        if (hit.kind === "item" && q.floors.some((f) => f.items.some((i) => i.id === x && i.locked))) throw new StepError(`Item ${x} is locked. Ask the person first, then unlock it with set_item.`);
        q = hit.kind === "deck" ? setDecks(q, hit.floor, (d) => d.filter((k) => k.id !== x)) : removeSel(q, hit.floor, [{ kind: hit.kind, id: x }]);
      }
      return made(q);
    }
  }
}

/** Every step in order, or a StepError that says which one and why, with nothing changed. */
export function runSteps(plan: Plan, steps: Step[], mine: ItemDef[] = []): { plan: Plan; ids: string[][] } {
  let p = plan;
  const ids: string[][] = [], find = (x: string) => lookUp(p, x) ?? mine.find((d) => d.id === x);
  steps.forEach((s, n) => {
    try { const r = one(p, s, find); p = r.plan; ids.push(r.ids); }
    catch (e) { throw e instanceof StepError ? new StepError(`Step ${n + 1} (${s.do}): ${e.message} Nothing was changed.`) : e; }
  });
  const ok = planSchema.safeParse(p);
  if (!ok.success) throw new StepError(`That would make a plan that isn't valid: ${ok.error.issues.slice(0, 3).map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}. Nothing was changed.`);
  return { plan: p, ids };
}
