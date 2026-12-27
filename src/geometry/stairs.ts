import type { Stair } from "../../shared/plan.ts";
import { add, turn, type Pt } from "./vec.ts";

/** The most a step may rise. */
export const MAX_RISE = 190;
const GAP = 100;

export interface Step { poly: Pt[]; /** Height of its top. */ top: number }

/** The space a stair takes: width and depth, before turning. */
export function stairSize(s: Pick<Stair, "kind" | "w" | "l">): { w: number; d: number } {
  if (s.kind === "u") return { w: s.w * 2 + GAP, d: Math.max(s.l, s.w + 600) };
  if (s.kind === "l") { const n = Math.max(s.l, s.w + 600); return { w: n, d: n }; }
  if (s.kind === "spiral") return { w: s.w, d: s.w };
  return { w: s.w, d: s.l };
}

const box = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const place = (s: Stair, pts: Pt[]) => pts.map((p) => add([s.x, s.y], turn(s.mirror ? [-p[0], p[1]] : p, s.rot)));

/** How many equal steps, and how high each is. */
export function risers(rise: number) { const n = Math.max(2, Math.ceil(rise / MAX_RISE - 1e-9)); return { n, r: rise / n }; }

/** Every step of a stair, from the bottom. It starts at the front (+y) and the last step is level with the floor above. */
export function stairSteps(s: Stair, rise: number): Step[] {
  const { n, r } = risers(rise), { w: W, d: D } = stairSize(s), out: Step[] = [];
  const push = (poly: Pt[]) => out.push({ poly: place(s, poly), top: (out.length + 1) * r });
  if (s.kind === "straight") {
    for (let i = 0; i < n; i++) push(box(-W / 2, D / 2 - (D * (i + 1)) / n, W / 2, D / 2 - (D * i) / n));
  } else if (s.kind === "u") {
    // Up one side, a landing across the back, then down the page on the other side.
    const a = Math.ceil((n - 1) / 2), b = n - 1 - a, run = D - s.w, y0 = D / 2;
    for (let i = 0; i < a; i++) push(box(-W / 2, y0 - (run * (i + 1)) / a, -W / 2 + s.w, y0 - (run * i) / a));
    push(box(-W / 2, -D / 2, W / 2, -D / 2 + s.w));
    for (let i = 0; i < b; i++) push(box(W / 2 - s.w, -D / 2 + s.w + (run * i) / b, W / 2, -D / 2 + s.w + (run * (i + 1)) / b));
  } else if (s.kind === "l") {
    const a = Math.ceil((n - 1) / 2), b = n - 1 - a, run = D - s.w;
    for (let i = 0; i < a; i++) push(box(-W / 2, D / 2 - (run * (i + 1)) / a, -W / 2 + s.w, D / 2 - (run * i) / a));
    push(box(-W / 2, -D / 2, -W / 2 + s.w, -D / 2 + s.w));
    for (let i = 0; i < b; i++) push(box(-W / 2 + s.w + (run * i) / b, -D / 2, -W / 2 + s.w + (run * (i + 1)) / b, -D / 2 + s.w));
  } else {
    const R = s.w / 2, core = Math.min(60, R / 6), sweep = Math.max(300, Math.min(400, n * 24));
    for (let i = 0; i < n; i++) {
      const t0 = 90 + (sweep * i) / n, t1 = 90 + (sweep * (i + 1)) / n;
      const arc = [0, 1, 2, 3].map((k): Pt => turn([R, 0], t0 + ((t1 - t0) * k) / 3));
      push([turn([core, 0], t0), ...arc, turn([core, 0], t1)]);
    }
  }
  return out;
}

/** The hole a stair needs in the floor above, which is also its outline. */
export function stairOpening(s: Stair): Pt[] {
  const { w: W, d: D } = stairSize(s);
  if (s.kind === "spiral") return place(s, Array.from({ length: 32 }, (_, i): Pt => turn([W / 2, 0], (i * 360) / 32)));
  if (s.kind === "l") return place(s, [[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, -D / 2 + s.w], [-W / 2 + s.w, -D / 2 + s.w], [-W / 2 + s.w, D / 2], [-W / 2, D / 2]]);
  return place(s, box(-W / 2, -D / 2, W / 2, D / 2));
}

/** The line people walk, from the bottom up, for the arrow on the drawing. */
export function stairWalk(s: Stair): Pt[] {
  const { w: W, d: D } = stairSize(s), h = s.w / 2;
  const pts: Pt[] = s.kind === "straight" ? [[0, D / 2 - 80], [0, -D / 2 + 80]]
    : s.kind === "u" ? [[-W / 2 + h, D / 2 - 80], [-W / 2 + h, -D / 2 + h], [W / 2 - h, -D / 2 + h], [W / 2 - h, D / 2 - 80]]
    : s.kind === "l" ? [[-W / 2 + h, D / 2 - 80], [-W / 2 + h, -D / 2 + h], [W / 2 - 80, -D / 2 + h]]
    : Array.from({ length: 20 }, (_, i): Pt => turn([W * 0.32, 0], 90 + (i * 290) / 19));
  return place(s, pts);
}
