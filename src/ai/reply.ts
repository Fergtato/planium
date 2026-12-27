import { z } from "zod";
import { itemDefSchema, newId, partSchema, type ItemDef, type Part } from "../../shared/plan.ts";
import { solid } from "../geometry/solid.ts";
import { turn, type Pt } from "../geometry/vec.ts";

/*
 * Turns what an AI wrote into an item, or says why not. Nothing it sends is
 * run: it's a list of shapes and sizes, checked here before anything else
 * sees it.
 */

/** What was wrong with a reply, worded so it can be sent back to the AI. */
export class ReplyError extends Error {}
export interface Wanted { w?: number; d?: number; h?: number }
export const MAX_PARTS = 80, MAX_SIZE = 20_000;

const Reply = z.object({
  name: z.string().trim().min(1).max(80).catch("My item"),
  w: z.number().positive().max(MAX_SIZE).optional().catch(undefined), d: z.number().positive().max(MAX_SIZE).optional().catch(undefined), h: z.number().positive().max(MAX_SIZE).optional().catch(undefined),
  on: z.enum(["floor", "wall", "top", "ceiling", "roof"]).optional().catch(undefined), z: z.number().min(0).max(MAX_SIZE).optional().catch(undefined),
  tops: z.array(z.number().positive().max(MAX_SIZE)).max(12).optional().catch(undefined),
  parts: z.array(partSchema),
});

function find(text: string): unknown {
  const t = text.replace(/<think>[\s\S]*?<\/think>/g, ""), from = t.indexOf("{"), to = t.lastIndexOf("}");
  if (from < 0 || to < from) throw new ReplyError("The reply had no JSON object in it.");
  try { return JSON.parse(t.slice(from, to + 1)); } catch { throw new ReplyError("The reply wasn't valid JSON."); }
}

/** The box round every part: size, centre on the floor, and underside. */
export function sizeOfParts(parts: Part[]) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const p of parts) for (const f of solid(p).faces) for (const q of f) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], q[i]); hi[i] = Math.max(hi[i], q[i]); }
  return { w: hi[0] - lo[0], d: hi[1] - lo[1], h: hi[2] - lo[2], x: (lo[0] + hi[0]) / 2, y: (lo[1] + hi[1]) / 2, z: lo[2] };
}

/** A turned upright shape as an outline, which can be stretched either way without skewing. */
function untwist(p: Part): Part {
  const a = p.turn ?? 0, upright = !p.lean && (p.s === "box" || (p.s === "cyl" && (p.axis ?? "z") === "z") || (p.s === "prism" && (p.plane ?? "top") === "top"));
  if (!a || !upright) return p;
  const { turn: _t, ...rest } = p;
  if (p.s === "cyl" && Math.abs(p.w - p.d) < 0.01) return rest;
  const shares: Pt[] = p.s === "prism" ? (p.pts ?? []) : p.s === "cyl" ? Array.from({ length: 32 }, (_, i): Pt => [Math.cos((i / 16) * Math.PI) / 2, Math.sin((i / 16) * Math.PI) / 2]) : [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  if (shares.length < 3) return p;
  const pts = shares.map(([x, y]) => turn([x * p.w, y * p.d], a)), xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]), w = Math.max(...xs) - Math.min(...xs), d = Math.max(...ys) - Math.min(...ys), cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  return { ...rest, s: "prism", x: p.x + cx, y: p.y + cy, w, d, pts: pts.map(([x, y]): Pt => [(x - cx) / w, (y - cy) / d]) };
}

function stretch(p: Part, kx: number, ky: number, kz: number): Part {
  const a = ((p.turn ?? 0) * Math.PI) / 180, l = ((p.lean ?? 0) * Math.PI) / 180, across = Math.hypot(kx * Math.cos(a), ky * Math.sin(a)), deep = Math.hypot(kx * Math.sin(a), ky * Math.cos(a));
  return { ...p, x: p.x * kx, y: p.y * ky, z: p.z * kz, w: p.w * across, d: p.d * Math.hypot(deep * Math.cos(l), kz * Math.sin(l)), h: p.h * Math.hypot(deep * Math.sin(l), kz * Math.cos(l)) };
}

export function parseItemReply(text: string, wanted: Wanted): ItemDef {
  const raw = find(text) as { parts?: unknown };
  if (!Array.isArray(raw.parts) || !raw.parts.length) throw new ReplyError("There were no parts in the reply.");
  if (raw.parts.length > MAX_PARTS) throw new ReplyError(`There were ${raw.parts.length} parts. The most is ${MAX_PARTS}.`);
  const r = Reply.safeParse(raw);
  if (!r.success) throw new ReplyError(`Not valid: ${r.error.issues.slice(0, 4).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}. No size may be over ${MAX_SIZE} mm.`);
  let parts = r.data.parts.map(untwist), b = sizeOfParts(parts);
  if (![b.w, b.d, b.h].every((v) => Number.isFinite(v) && v > 0.5)) throw new ReplyError("The shape is flat or empty.");
  const first = b, to = { w: Math.round(wanted.w ?? r.data.w ?? b.w), d: Math.round(wanted.d ?? r.data.d ?? b.d), h: Math.round(wanted.h ?? r.data.h ?? b.h) };
  if (Math.max(to.w, to.d, to.h) > MAX_SIZE || Math.min(to.w, to.d, to.h) < 1) throw new ReplyError(`Its size must be between 1 and ${MAX_SIZE} mm.`);
  // Leaning parts don't stretch evenly, so it closes in on the size over a few goes.
  for (let i = 0; i < 60; i++) {
    parts = parts.map((p) => ({ ...p, x: p.x - b.x, y: p.y - b.y, z: p.z - b.z })).map((p) => stretch(p, to.w / b.w, to.d / b.d, to.h / b.h));
    b = sizeOfParts(parts);
    if (Math.max(Math.abs(b.w - to.w), Math.abs(b.d - to.d), Math.abs(b.h - to.h), Math.abs(b.x), Math.abs(b.y), Math.abs(b.z)) < 0.02) break;
  }
  if (Math.abs(b.w / to.w - 1) > 0.02 || Math.abs(b.d / to.d - 1) > 0.02 || Math.abs(b.h / to.h - 1) > 0.02) throw new ReplyError(`The parts can't be made to fill ${to.w} x ${to.d} x ${to.h} mm. Use fewer leaning parts.`);
  const n = (v: number) => Math.round(v * 100) / 100, on = r.data.on === "floor" ? undefined : r.data.on;
  const def = {
    id: `my:${newId()}`, name: r.data.name, group: "My items", ...to, ...(on ? { on } : {}), ...(on && r.data.z ? { z: Math.round(r.data.z) } : {}), ...(on === "wall" ? { back: true } : {}),
    ...(r.data.tops?.length ? { tops: r.data.tops.map((t) => n((t * to.h) / (r.data.h ?? first.h))).filter((t) => t <= to.h + 1) } : {}),
    parts: parts.map((p) => ({ ...p, x: n(p.x), y: n(p.y), z: n(p.z), w: Math.max(0.1, n(p.w)), d: Math.max(0.1, n(p.d)), h: Math.max(0.1, n(p.h)) })),
  };
  const ok = itemDefSchema.safeParse(def);
  if (!ok.success) throw new ReplyError(`Not valid: ${ok.error.issues[0].path.join(".")}: ${ok.error.issues[0].message}`);
  return ok.data;
}
