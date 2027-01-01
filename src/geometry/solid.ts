import type { Part } from "../../shared/plan.ts";
import { ring } from "../catalogue/symbol.ts";
import { add, turn, type Pt } from "./vec.ts";

export type V3 = [number, number, number];
/** An edge on a rounded surface, and a point on the face to each side: it's only drawn where the surface turns away from you. */
export type Soft = [V3, V3, V3, V3];
/** Flat faces (each a loop of points, seen from outside anticlockwise) and the edges worth drawing. */
export interface Solid { faces: V3[][]; edges: [V3, V3][]; soft?: Soft[] }

/**
 * A part as plain geometry, in the item's own millimetres (x across, y
 * towards the front, z up). Used by the 3D view, exports and size checks, so
 * they can't disagree.
 */
export function solid(p: Part): Required<Solid> {
  const faces: V3[][] = [], edges: [V3, V3][] = [], soft: Soft[] = [];
  const axis = p.s === "cyl" || p.s === "cone" ? (p.axis ?? "z") : "z";
  const plane = p.s === "prism" ? (p.plane ?? "top") : "top";
  /** Outline shares (u, v) and the third direction k to a point in the part's box, centred. */
  const at = (u: number, v: number, k: number): V3 =>
    plane === "side" || axis === "x" ? [k * p.w, u * p.d, v * p.h] : plane === "front" || axis === "y" ? [u * p.w, k * p.d, v * p.h] : [u * p.w, v * p.d, k * p.h];
  if (p.s === "ball") {
    const N = 24, M = 12;
    const s = (i: number, j: number): V3 => { const a = (i / N) * 2 * Math.PI, b = (j / M) * Math.PI; return at((Math.cos(a) * Math.sin(b)) / 2, (Math.sin(a) * Math.sin(b)) / 2, -Math.cos(b) / 2); };
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) faces.push(j === 0 ? [s(0, 0), s(i + 1, 1), s(i, 1)] : j === M - 1 ? [s(i, j), s(i + 1, j), s(0, M)] : [s(i, j), s(i + 1, j), s(i + 1, j + 1), s(i, j + 1)]);
    for (let i = 0; i < N; i++) {
      for (let j = 1; j < M; j++) soft.push([s(i, j), s(i + 1, j), s(i, j - 1), s(i, j + 1)]);
      for (let j = 0; j < M; j++) { const k = j ? j : 1; soft.push([s(i, j), s(i, j + 1), s(i - 1, k), s(i + 1, k)]); }
    }
  } else {
    const sides = Math.max(p.w, p.d) > 250 ? 48 : 24;
    const flat = p.s === "cyl" || p.s === "cone" ? Array.from({ length: sides }, (_, i): Pt => [Math.cos((i / sides) * 2 * Math.PI) / 2, Math.sin((i / sides) * 2 * Math.PI) / 2]) : p.s === "prism" ? (p.pts ?? []) : ring(p);
    const signed = flat.reduce((s, a, i) => { const b = flat[(i + 1) % flat.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0);
    const loop = signed < 0 ? [...flat].reverse() : flat;
    const k = p.s === "cone" ? (p.top ?? 0) : (p.top ?? 1), n = loop.length;
    // A top wider than the base grows outwards, but the box it's given is the base's.
    const lo = loop.map(([u, v]) => at(u, v, -0.5)), hi = loop.map(([u, v]) => at(u * k, v * k, 0.5));
    const flip = plane === "front" || axis === "y"; // this mapping mirrors, so faces are turned back round
    const face = (f: V3[]) => faces.push(flip ? [...f].reverse() : f);
    face([...lo].reverse());
    if (k > 0.001) face(hi);
    const round = p.s === "cyl" || p.s === "cone";
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      face(k > 0.001 ? [lo[i], lo[j], hi[j], hi[i]] : [lo[i], lo[j], hi[i]]);
      edges.push([lo[i], lo[j]]);
      if (k > 0.001) edges.push([hi[i], hi[j]]);
      const a = loop[(i + n - 1) % n], b = loop[i], c = loop[j];
      const bend = Math.abs(Math.atan2((b[0] - a[0]) * p.w * (c[1] - b[1]) * p.d - (b[1] - a[1]) * p.d * (c[0] - b[0]) * p.w, (b[0] - a[0]) * (c[0] - b[0]) * p.w ** 2 + (b[1] - a[1]) * (c[1] - b[1]) * p.d ** 2));
      if (!round && bend > 0.6) edges.push([lo[i], hi[i]]);
      else if (round || bend > 0.01) soft.push([lo[i], hi[i], lo[(i + n - 1) % n], lo[j]]);
    }
  }
  const r = ((p.lean ?? 0) * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  const move = ([x, y, z]: V3): V3 => {
    const [y2, z2] = p.lean ? [y * c - z * s, y * s + z * c] : [y, z];
    const [px, py] = add([p.x, p.y], turn([x, y2], p.turn ?? 0));
    return [px, py, z2 + p.z + p.h / 2];
  };
  return { faces: faces.map((f) => f.map(move)), edges: edges.map(([a, b]) => [move(a), move(b)]), soft: soft.map((e) => e.map(move) as Soft) };
}
