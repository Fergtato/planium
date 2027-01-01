import { z } from "zod";

/*
 * The plan document. Lengths are whole millimetres, angles degrees clockwise
 * on screen, y points down. It is treated as immutable: every edit makes a
 * new one, which is what undo, history and saving rely on.
 */

export const LIMIT = 1_000_000; // 1 km each way
const mm = z.number().int().min(-LIMIT).max(LIMIT);
const size = z.number().int().min(1).max(LIMIT);
const deg = z.number().min(-3600).max(3600);
const id = z.string().regex(/^[a-z0-9:_-]{1,64}$/i);
const text = z.string().max(200);

/* ------------------------------------------------------------- library items */

/**
 * One simple solid. x and y are its centre from the item's centre, z its
 * underside from the item's underside. w, d, h are its box before `turn`.
 */
export const partSchema = z.object({
  s: z.enum(["box", "cyl", "cone", "ball", "prism"]),
  x: z.number().min(-20000).max(20000),
  y: z.number().min(-20000).max(20000),
  z: z.number().min(-20000).max(20000),
  w: z.number().positive().max(20000),
  d: z.number().positive().max(20000),
  h: z.number().positive().max(20000),
  /** Which way a cylinder or cone points. */
  axis: z.enum(["x", "y", "z"]).optional(),
  /** Turn on the floor, in degrees. */
  turn: deg.optional(),
  /** Lean: degrees about the part's own x axis, applied before `turn`. */
  lean: deg.optional(),
  /** Cone: top size as a share of the bottom. Prism: outline as shares of w and d, from -0.5 to 0.5. */
  top: z.number().min(0).max(4).optional(),
  pts: z.array(z.tuple([z.number().min(-1).max(1), z.number().min(-1).max(1)])).min(3).max(40).optional(),
  /** Prism only: "side" stands the outline up, seen from the item's side (pts are along depth and height). */
  plane: z.enum(["top", "side", "front"]).optional(),
  /** hi: storage and highlights, teal in Shaded. dim: quiet detail. glass: see-through. */
  tone: z.enum(["hi", "dim", "glass"]).optional(),
  /** Leave out of the 2D symbol (tiny or hidden detail). */
  no2d: z.boolean().optional(),
});
export type Part = z.infer<typeof partSchema>;

export const itemDefSchema = z.object({
  id,
  name: z.string().min(1).max(80),
  group: z.string().max(40),
  tags: z.string().max(300).optional(),
  w: size, d: size, h: size,
  /** Where it goes: standing on the floor, on a wall, on another item, under the ceiling, on a roof. */
  on: z.enum(["floor", "wall", "top", "ceiling", "roof"]).optional(),
  /** Height of its underside when it doesn't stand on the floor. */
  z: mm.optional(),
  /** Its back (top edge in 2D) turns to the nearest wall. */
  back: z.boolean().optional(),
  /** Heights that other items can stand on. */
  tops: z.array(z.number()).max(80).optional(),
  /** Rack gear: how many units tall. */
  units: z.number().min(0).max(60).optional(),
  /** A rack: where its first unit starts, and how many. */
  rack: z.object({ z: z.number(), units: z.number().int().min(1).max(60) }).optional(),
  parts: z.array(partSchema).min(1).max(160),
});
export type ItemDef = z.infer<typeof itemDefSchema>;

/* ----------------------------------------------------------------- the plan */

export const cornerSchema = z.object({ id, x: mm, y: mm });
export const wallSchema = z.object({ id, a: id, b: id, t: size.max(2000), h: size.max(20000).optional() });

export const DOORS = ["single", "double", "sliding", "pocket", "bifold", "french", "glazed", "stable", "garage", "roller"] as const;
export const WINDOWS = ["fixed", "casement", "sash", "slider", "bay", "full", "strip"] as const;
export const openingSchema = z.object({
  id, wall: id,
  kind: z.enum([...DOORS, ...WINDOWS, "opening"]),
  /** Centre, along the wall from corner a. */
  at: mm, w: size.max(30000), h: size.max(20000), sill: mm.min(0),
  /** Opens to the other side of the wall / hinged at the other end. */
  flip: z.boolean().optional(), hinge: z.boolean().optional(),
});
export const FINISHES = ["wood", "concrete", "tile", "carpet", "epoxy"] as const;
export const roomSchema = z.object({
  id, x: mm, y: mm, name: text,
  /** How far its floor is above (or below) the rest of this level. */
  level: mm.min(-5000).max(5000).optional(),
  /** From its own floor to its ceiling. Left out: the level's. */
  ceiling: size.min(1500).max(20000).optional(),
  /** No floor here: it looks down into the room below. */
  open: z.boolean().optional(),
  finish: z.enum(FINISHES).optional(),
});
export const itemSchema = z.object({
  id, def: id, x: mm, y: mm, z: mm.optional(), rot: deg, w: size, d: size, h: size,
  mirror: z.boolean().optional(), locked: z.boolean().optional(), group: id.optional(), name: text.optional(),
  /** Drawn in the accent colour, because the person marked it. */
  accent: z.boolean().optional(),
  /** Belongs outside: stays with the ground whichever floor is shown. */
  roof: id.optional(),
});
export const stairSchema = z.object({
  id, kind: z.enum(["straight", "l", "u", "spiral"]), x: mm, y: mm, rot: deg,
  /** Width of a flight, and the footprint's length (spiral: its diameter is w). */
  w: size, l: size, mirror: z.boolean().optional(),
  /** The level it arrives at. Left out: the next floor up. */
  to: id.optional(),
  /** Instead of a level, this far up. */
  rise: size.min(100).max(20000).optional(),
  /** Has handrails. */
  rail: z.boolean().optional(),
});
export const RAILS = ["none", "steel", "glass"] as const;
/** A platform to stand on, or a hole in the floor, drawn as an outline. */
export const deckSchema = z.object({ id, kind: z.enum(["deck", "void"]), pts: z.array(z.tuple([mm, mm])).min(3).max(400), rail: z.enum(RAILS).optional(), /** How high its top is above this level's floor. */ z: mm.min(0).max(5000).optional() });
export const labelSchema = z.object({ id, x: mm, y: mm, text, size: size.max(5000) });
export const measureSchema = z.object({ id, x1: mm, y1: mm, x2: mm, y2: mm, off: mm.optional() });
export const floorSchema = z.object({
  id, name: text, height: size.min(1500).max(20000),
  corners: z.array(cornerSchema).max(4000), walls: z.array(wallSchema).max(4000), openings: z.array(openingSchema).max(4000),
  rooms: z.array(roomSchema).max(1000), items: z.array(itemSchema).max(6000), stairs: z.array(stairSchema).max(100),
  labels: z.array(labelSchema).max(1000), measures: z.array(measureSchema).max(1000),
  decks: z.array(deckSchema).max(200).optional(),
  /** A mezzanine: this far above the floor before it in the list, inside that floor's height. */
  mezz: size.min(500).max(18000).optional(),
});
export const roofSchema = z.object({
  id, floor: id, kind: z.enum(["flat", "shed", "gable", "hip"]),
  x: mm, y: mm, w: size, d: size, rot: deg, pitch: z.number().min(0).max(75), overhang: mm.min(0).max(5000),
  /** How high it sits above its floor. Left out: on top of the walls. */
  z: mm.min(0).max(20000).optional(),
});
export const AREAS = ["drive", "gravel", "patio", "grass", "planting", "decking"] as const;
export const areaSchema = z.object({ id, kind: z.enum(AREAS), pts: z.array(z.tuple([mm, mm])).min(3).max(400), name: text.optional() });

export const planSchema = z.object({
  format: z.literal(1),
  floors: z.array(floorSchema).min(1).max(20),
  roofs: z.array(roofSchema).max(100),
  areas: z.array(areaSchema).max(500),
  /** The person's own items used here, kept inside so copies and old versions never change. */
  custom: z.record(z.string(), itemDefSchema),
});

export type Plan = z.infer<typeof planSchema>;
export type Floor = z.infer<typeof floorSchema>;
export type Corner = z.infer<typeof cornerSchema>;
export type Wall = z.infer<typeof wallSchema>;
export type Opening = z.infer<typeof openingSchema>;
export type OpeningKind = Opening["kind"];
export type Item = z.infer<typeof itemSchema>;
export type Stair = z.infer<typeof stairSchema>;
export type Label = z.infer<typeof labelSchema>;
export type Measure = z.infer<typeof measureSchema>;
export type Roof = z.infer<typeof roofSchema>;
export type Area = z.infer<typeof areaSchema>;
export type RoomName = z.infer<typeof roomSchema>;
export type Deck = z.infer<typeof deckSchema>;
export type Finish = (typeof FINISHES)[number];

/** Thickness of the floor between two storeys. */
export const SLAB = 300;

const ABC = "abcdefghijkmnpqrstuvwxyz23456789";
/** A short id. Not crypto.randomUUID: that needs https, and Planium may be opened at a plain LAN address. */
export function newId(): string {
  const a = new Uint8Array(12);
  crypto.getRandomValues(a);
  return Array.from(a, (n) => ABC[n % ABC.length]).join("");
}

export const emptyFloor = (name = "Ground floor"): Floor => ({ id: newId(), name, height: 2700, corners: [], walls: [], openings: [], rooms: [], items: [], stairs: [], labels: [], measures: [] });
export const emptyPlan = (): Plan => ({ format: 1, floors: [emptyFloor()], roofs: [], areas: [], custom: {} });

/** How high a floor's finished surface is above the ground. */
export function floorBase(plan: Plan, floorId: string): number {
  let z = 0, host = 0;
  for (const f of plan.floors) {
    // A mezzanine stands inside the floor before it, so the next floor up is where it would have been.
    if (f.mezz) { if (f.id === floorId) return host + f.mezz; continue; }
    if (f.id === floorId) return z;
    host = z;
    z += f.height + SLAB;
  }
  return 0;
}

/* ------------------------------------------------------------ what is listed */

/** A plan's small line drawing: SVG path data only, so a saved one can't carry anything else. */
export const thumbSchema = z.object({
  box: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  walls: z.string().max(200_000).regex(/^[MLZ0-9 .,-]*$/),
  items: z.string().max(400_000).regex(/^[MLZ0-9 .,-]*$/),
});
export type Thumb = z.infer<typeof thumbSchema>;

export interface PlanInfo { id: string; name: string; rev: number; createdAt: number; updatedAt: number; thumb: Thumb | null }
export interface PlanFull extends PlanInfo { doc: Plan }
export interface VersionInfo { id: string; at: number; name: string | null; auto: boolean; thumb: Thumb | null }
export interface Instance { needsSetup: boolean; version: string }

/** The person's own items in a backup that they don't have now. One they still have stays as it is. */
export function itemsToAdd(raw: unknown, have: { id: string }[]): ItemDef[] {
  const ids = new Set(have.map((d) => d.id));
  return (Array.isArray(raw) ? raw : []).flatMap((i) => { const d = itemDefSchema.safeParse(i); return d.success && d.data.id.startsWith("my:") && !ids.has(d.data.id) ? [d.data] : []; });
}
