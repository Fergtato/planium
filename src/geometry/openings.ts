import type { Opening, OpeningKind } from "../../shared/plan.ts";
import { along, type WallShape } from "./walls.ts";
import type { Pt } from "./vec.ts";

export const OPENINGS: Record<OpeningKind, { name: string; w: number; h: number; sill: number; swings?: boolean }> = {
  single: { name: "Door", w: 900, h: 2050, sill: 0, swings: true },
  double: { name: "Double doors", w: 1600, h: 2050, sill: 0, swings: true },
  sliding: { name: "Sliding doors", w: 2400, h: 2100, sill: 0, swings: true },
  pocket: { name: "Pocket door", w: 900, h: 2050, sill: 0, swings: true },
  bifold: { name: "Bifold doors", w: 3600, h: 2100, sill: 0, swings: true },
  french: { name: "French doors", w: 1800, h: 2100, sill: 0, swings: true },
  glazed: { name: "Glazed door", w: 900, h: 2100, sill: 0, swings: true },
  stable: { name: "Stable door", w: 900, h: 2050, sill: 0, swings: true },
  garage: { name: "Sectional garage door", w: 3000, h: 2200, sill: 0, swings: true },
  roller: { name: "Roller shutter", w: 3000, h: 2400, sill: 0, swings: true },
  fixed: { name: "Fixed window", w: 1200, h: 1200, sill: 900 },
  casement: { name: "Casement window", w: 1200, h: 1200, sill: 900, swings: true },
  sash: { name: "Sash window", w: 900, h: 1500, sill: 800 },
  slider: { name: "Sliding window", w: 1800, h: 1200, sill: 900 },
  bay: { name: "Bay window", w: 2400, h: 1500, sill: 600, swings: true },
  full: { name: "Floor-to-ceiling window", w: 2400, h: 2300, sill: 0 },
  strip: { name: "High strip window", w: 2400, h: 450, sill: 1800 },
  opening: { name: "Opening", w: 1000, h: 2100, sill: 0 },
};
export const isWindow = (k: OpeningKind) => ["fixed", "casement", "sash", "slider", "bay", "full", "strip"].includes(k);

export interface Stroke { pts: Pt[]; dash?: boolean; thin?: boolean }
export interface OpeningArt { cut: Pt[]; lines: Stroke[] }

/** The leaf and its swing: a slim box at the hinge, and a quarter circle to the other side. */
function leaf(hinge: number, dir: 1 | -1, w: number, side: 1 | -1, face: number, P: (s: number, o: number) => Pt): Stroke[] {
  const t = 40, o0 = face * side, arc: Pt[] = [];
  for (let i = 0; i <= 14; i++) { const a = (i / 14) * (Math.PI / 2); arc.push(P(hinge + dir * w * Math.sin(a), o0 + side * w * Math.cos(a))); }
  return [
    { pts: [P(hinge, o0), P(hinge, o0 + side * w), P(hinge + dir * t, o0 + side * w), P(hinge + dir * t, o0), P(hinge, o0)] },
    { pts: arc, thin: true },
  ];
}

/** How a door or window is drawn from above. The cut is the piece of wall it takes out. */
export function openingArt(w: WallShape, o: Pick<Opening, "kind" | "at" | "w" | "h" | "flip" | "hinge">): OpeningArt {
  const t = w.wall.t / 2, a = o.at - o.w / 2, b = o.at + o.w / 2, side: 1 | -1 = o.flip ? -1 : 1;
  const P = (s: number, off: number) => along(w, s, off);
  const cut = [P(a, t), P(b, t), P(b, -t), P(a, -t)];
  const jambs: Stroke[] = [{ pts: [P(a, t), P(a, -t)] }, { pts: [P(b, t), P(b, -t)] }];
  const box = (s0: number, s1: number, o0: number, o1: number, more: Partial<Stroke> = {}): Stroke => ({ pts: [P(s0, o0), P(s1, o0), P(s1, o1), P(s0, o1), P(s0, o0)], ...more });
  const line = (s0: number, o0: number, s1: number, o1: number, more: Partial<Stroke> = {}): Stroke => ({ pts: [P(s0, o0), P(s1, o1)], ...more });
  const lines = [...jambs], mid = o.at, hingeAt = o.hinge ? b : a, dir: 1 | -1 = o.hinge ? -1 : 1;
  switch (o.kind) {
    case "single": case "glazed": case "stable":
      lines.push(...leaf(hingeAt, dir, o.w, side, t, P));
      if (o.kind === "glazed") lines.push(line(hingeAt + dir * 20, side * (t + 100), hingeAt + dir * 20, side * (t + o.w - 100), { thin: true }));
      if (o.kind === "stable") lines.push(line(hingeAt, side * (t + o.w / 2), hingeAt + dir * 40, side * (t + o.w / 2)));
      break;
    case "double": case "french":
      lines.push(...leaf(a, 1, o.w / 2, side, t, P), ...leaf(b, -1, o.w / 2, side, t, P));
      if (o.kind === "french") for (const [h, d] of [[a, 20], [b, -20]]) lines.push(line(h + d, side * (t + 80), h + d, side * (t + o.w / 2 - 80), { thin: true }));
      break;
    case "sliding": {
      const p = Math.min(40, t * 0.8), over = o.w * 0.04, near = side * p * 0.5;
      lines.push(box(a, mid + over, near - p / 2, near + p / 2), box(mid - over, b, -near - p / 2, -near + p / 2));
      const f = o.hinge ? mid + o.w * 0.12 : mid - o.w * 0.12, e = o.hinge ? b - o.w * 0.12 : a + o.w * 0.12, q = side * (t + 120), k = Math.sign(e - f) * 90;
      lines.push({ pts: [P(f, q), P(e, q)], thin: true }, { pts: [P(e - k, q - 45), P(e, q), P(e - k, q + 45)], thin: true });
      break;
    }
    case "pocket": {
      const s = o.hinge ? 1 : -1, e = o.hinge ? b : a;
      lines.push(box(e - s * o.w * 0.55, e, -20, 20), box(e, e + s * o.w * 0.5, -20, 20, { dash: true, thin: true }));
      break;
    }
    case "bifold": {
      const n = Math.max(2, Math.round(o.w / 900)), each = o.w / n, fold = each * 0.18, z: Pt[] = [];
      for (let i = 0; i <= n; i++) z.push(P(hingeAt + dir * i * fold, side * (t + (i % 2 ? each * 0.98 : 0))));
      lines.push({ pts: z }, line(a, 0, b, 0, { thin: true, dash: true }));
      break;
    }
    case "garage": lines.push(box(a, b, side * t, side * (t - 45)), box(a, b, side * t, side * (t + o.h), { dash: true, thin: true })); break;
    case "roller": lines.push(box(a, b, side * t, side * (t - 30)), box(a - 60, b + 60, side * t, side * (t + 300), { dash: true, thin: true })); break;
    case "opening": lines.push(line(a, t, b, t, { dash: true, thin: true }), line(a, -t, b, -t, { dash: true, thin: true })); break;
    case "bay": {
      const out = side * (t + Math.min(700, o.w * 0.3)), i = Math.min(500, o.w * 0.22);
      for (const k of [0, 60]) lines.push({ pts: [P(a + k * 0.6, side * t), P(a + i + k * 0.4, out - side * k), P(b - i - k * 0.4, out - side * k), P(b - k * 0.6, side * t)] });
      lines.push(line(a, -side * t, b, -side * t, { thin: true }));
      break;
    }
    default: {
      const dash = o.kind === "strip";
      lines.push(line(a, t, b, t, { dash }), line(a, -t, b, -t, { dash }));
      if (o.kind === "slider") lines.push(line(a, 15, mid + o.w * 0.05, 15), line(mid - o.w * 0.05, -15, b, -15));
      else if (o.kind === "sash") lines.push(line(a, 18, b, 18, { thin: true }), line(a, -18, b, -18, { thin: true }));
      else if (o.kind === "full") lines.push(line(a, 12, b, 12), line(a, -12, b, -12));
      else lines.push(line(a, 0, b, 0, { thin: true, dash }));
      const panes = o.kind === "full" || o.kind === "casement" ? Math.max(1, Math.round(o.w / (o.kind === "full" ? 1200 : 700))) : 1;
      for (let i = 1; i < panes; i++) lines.push(line(a + (o.w * i) / panes, -t, a + (o.w * i) / panes, t, { thin: true }));
      if (o.kind === "casement") {
        const e = Math.min(o.w / panes, 700), k = Math.SQRT1_2;
        lines.push({ pts: [P(hingeAt, side * t), P(hingeAt + dir * e * k * 0.6, side * (t + e * k * 0.6))], thin: true });
      }
    }
  }
  return { cut, lines };
}
