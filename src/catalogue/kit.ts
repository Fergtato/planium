import type { ItemDef, Part } from "../../shared/plan.ts";

/*
 * Short ways to write an item's parts. Millimetres; x is across, y is front
 * to back (the front is +y, the back is -y), z is up. x and y are centres,
 * z is the underside.
 */

type O = Partial<Omit<Part, "s" | "x" | "y" | "z" | "w" | "d" | "h">>;
export const hi: O = { tone: "hi" };
export const dim: O = { tone: "dim" };
export const glass: O = { tone: "glass" };
export const under: O = { no2d: true };

export const box = (x: number, y: number, z: number, w: number, d: number, h: number, o: O = {}): Part => ({ s: "box", x, y, z, w, d, h, ...o });
/** Upright cylinder. */
export const cyl = (x: number, y: number, z: number, dia: number, h: number, o: O = {}): Part => ({ s: "cyl", x, y, z, w: dia, d: dia, h, ...o });
/** Lying cylinder: `l` long, along x or y. */
export const rod = (axis: "x" | "y", x: number, y: number, z: number, dia: number, l: number, o: O = {}): Part =>
  ({ s: "cyl", x, y, z, w: axis === "x" ? l : dia, d: axis === "y" ? l : dia, h: dia, axis, ...o });
export const cone = (x: number, y: number, z: number, dia: number, h: number, top = 0, o: O = {}): Part => ({ s: "cone", x, y, z, w: dia, d: dia, h, top, ...o });
export const ball = (x: number, y: number, z: number, w: number, d = w, h = w, o: O = {}): Part => ({ s: "ball", x, y, z, w, d, h, ...o });
/** A box with rounded corners, seen from above. */
export function slab(x: number, y: number, z: number, w: number, d: number, h: number, r: number, o: O = {}): Part {
  const rx = Math.min(r / w, 0.5), ry = Math.min(r / d, 0.5), pts: [number, number][] = [];
  for (const [cx, cy, a] of [[0.5 - rx, 0.5 - ry, 0], [-0.5 + rx, 0.5 - ry, 1], [-0.5 + rx, -0.5 + ry, 2], [0.5 - rx, -0.5 + ry, 3]])
    for (let i = 0; i <= 4; i++) { const t = ((a + i / 4) * Math.PI) / 2; pts.push([+(cx + rx * Math.cos(t)).toFixed(4), +(cy + ry * Math.sin(t)).toFixed(4)]); }
  return { s: "prism", x, y, z, w, d, h, pts, ...o };
}
/** An outline seen from the side: points run back to front, then up (shares, -0.5 to 0.5). */
export const side = (x: number, y: number, z: number, w: number, d: number, h: number, pts: [number, number][], o: O = {}): Part => ({ s: "prism", plane: "side", x, y, z, w, d, h, pts, ...o });
export const front = (x: number, y: number, z: number, w: number, d: number, h: number, pts: [number, number][], o: O = {}): Part => ({ s: "prism", plane: "front", x, y, z, w, d, h, pts, ...o });
export const shape = (x: number, y: number, z: number, w: number, d: number, h: number, pts: [number, number][], o: O = {}): Part => ({ s: "prism", x, y, z, w, d, h, pts, ...o });

/** Four square legs, set in from the edges. */
export const legs = (w: number, d: number, h: number, t = 50, inset = 0, o: O = under): Part[] =>
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => box(i * (w / 2 - t / 2 - inset), j * (d / 2 - t / 2 - inset), 0, t, t, h, o));
/** Even spacing of n things across a length, centred. */
export const row = <T>(n: number, length: number, f: (at: number, i: number, step: number) => T): T[] => Array.from({ length: n }, (_, i) => f(-length / 2 + (length / n) * (i + 0.5), i, length / n));
/** Drawer or door fronts: thin panels standing on the front face. They take 10 mm of the depth. */
export const fronts = (w: number, d: number, z: number, h: number, cols: number, rows: number, o: O = hi): Part[] =>
  row(cols, w, (x, _i, cw) => row(rows, h, (v, _j, rh) => box(x, d / 2 - 5, z + h / 2 + v - rh / 2 + 6, cw - 12, 10, rh - 12, { no2d: true, ...o }))).flat();
/** A cabinet body behind its fronts. */
export const cabinet = (w: number, d: number, z: number, h: number, cols: number, rows: number, o: O = hi): Part[] => [box(0, -5, z, w, d - 10, h, o), ...fronts(w, d, z, h, cols, rows, o)];

type Extra = Partial<Pick<ItemDef, "tags" | "on" | "z" | "back" | "tops" | "units" | "rack">>;
export type Raw = Omit<ItemDef, "group">;
/** One item: id, name, width, depth, height, parts, and anything special about it. */
export const item = (id: string, name: string, w: number, d: number, h: number, parts: Part[], x: Extra = {}): Raw => ({ id, name, w, d, h, parts, ...x });
export const U = 44.45;
