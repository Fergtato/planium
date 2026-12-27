import type { Plan } from "../../shared/plan.ts";
import { pieces } from "../geometry/build.ts";
import type { V3 } from "../geometry/solid.ts";
import { triangles } from "../three/geo.ts";

/*
 * 3D files, written by hand so they need nothing from the browser.
 *
 * The plan has y down the page and z up, which is left-handed, so every way
 * out of it mirrors one axis and turns the triangles round:
 *   GLB and OBJ  metres, y up      (x, z, y)
 *   STL          millimetres, z up (x, -y, z), as slicers and CAD expect
 */
export type ModelKind = "glb" | "obj" | "stl";
const yUp = ([x, y, z]: V3): V3 => [x / 1000, z / 1000, y / 1000], zUp = ([x, y, z]: V3): V3 => [x, -y, z];

function normal([a, b, c]: V3[]): V3 {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n);
  return l > 1e-12 ? [n[0] / l, n[1] / l, n[2] / l] : [0, 1, 0];
}

export function modelFile(plan: Plan, kind: ModelKind, only?: string): Uint8Array<ArrayBuffer> {
  const to = kind === "stl" ? zUp : yUp, list = pieces(plan, { only, roofs: true }).map((p) => ({ name: p.name, glass: !!p.glass, tris: p.faces.flatMap(triangles).map(([a, b, c]): V3[] => [to(a), to(c), to(b)]) })).filter((p) => p.tris.length);
  if (kind === "stl") {
    const n = list.reduce((s, p) => s + p.tris.length, 0), out = new Uint8Array(84 + n * 50), v = new DataView(out.buffer);
    out.set(new TextEncoder().encode("Planium, millimetres"));
    v.setUint32(80, n, true);
    let o = 84;
    for (const p of list) for (const t of p.tris) { for (const q of [normal(t), ...t]) for (const x of q) { v.setFloat32(o, x, true); o += 4; } o += 2; }
    return out;
  }
  if (kind === "obj") {
    const lines = ["# Planium, metres, y up"], f = (x: number) => String(+x.toFixed(4));
    let n = 1;
    list.forEach((p, i) => {
      lines.push(`o ${p.name.replace(/\s+/g, "_")}_${i + 1}`);
      const seen = new Map<string, number>(), faces: string[] = [];
      for (const t of p.tris) faces.push(`f ${t.map((q) => { const k = q.map(f).join(" "); if (!seen.has(k)) { seen.set(k, n++); lines.push(`v ${k}`); } return seen.get(k); }).join(" ")}`);
      lines.push(...faces);
    });
    return new TextEncoder().encode(`${lines.join("\n")}\n`) as Uint8Array<ArrayBuffer>;
  }
  return glb(list);
}

type Group = { name: string; glass: boolean; tris: V3[][] };
function glb(list: Group[]): Uint8Array<ArrayBuffer> {
  // Plain greys: whoever opens it will want their own materials.
  const paint = (name: string, rgb: number, a = 1) => ({ name, pbrMetallicRoughness: { baseColorFactor: [rgb, rgb, rgb, a], metallicFactor: 0, roughnessFactor: 0.9 }, ...(a < 1 ? { alphaMode: "BLEND" } : {}) });
  const materials = [paint("Walls", 0.85), paint("Floors", 0.45), paint("Items", 0.6), paint("Glass", 0.8, 0.25)];
  const which = (p: Group) => (p.glass ? 3 : /(^|\s)(Wall|Gable|Roof|Opening)$/.test(p.name) ? 0 : /(^|\s)(Floor|Stairs)$/.test(p.name) ? 1 : 2);
  const total = list.reduce((s, p) => s + p.tris.length * 72, 0), bin = new Float32Array(total / 4), accessors: object[] = [], bufferViews: object[] = [];
  let at = 0;
  const nodes = list.map((p, i) => {
    const count = p.tris.length * 3, min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity], start = at;
    for (const t of p.tris) for (const q of t) for (let k = 0; k < 3; k++) { const x = Math.fround(q[k]); bin[at++] = x; min[k] = Math.min(min[k], x); max[k] = Math.max(max[k], x); }
    for (const t of p.tris) { const n = normal(t); for (let j = 0; j < 3; j++) { bin.set(n, at); at += 3; } }
    for (const [off, extra] of [[start, { min, max }], [start + count * 3, {}]] as const) {
      accessors.push({ bufferView: bufferViews.length, componentType: 5126, count, type: "VEC3", ...extra });
      bufferViews.push({ buffer: 0, byteOffset: off * 4, byteLength: count * 12, target: 34962 });
    }
    return { name: p.name, mesh: i };
  });
  const meshes = list.map((p, i) => ({ name: p.name, primitives: [{ attributes: { POSITION: i * 2, NORMAL: i * 2 + 1 }, material: which(p) }] }));
  let json = JSON.stringify({ asset: { version: "2.0", generator: "Planium" }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, ...(list.length ? { meshes, accessors, bufferViews, buffers: [{ byteLength: total }] } : {}), materials });
  let head = new TextEncoder().encode(json);
  if (head.length % 4) { json += " ".repeat(4 - (head.length % 4)); head = new TextEncoder().encode(json); }
  const size = 20 + head.length + (total ? 8 + total : 0), out = new Uint8Array(size), v = new DataView(out.buffer);
  v.setUint32(0, 0x46546c67, true); v.setUint32(4, 2, true); v.setUint32(8, size, true);
  v.setUint32(12, head.length, true); v.setUint32(16, 0x4e4f534a, true); out.set(head, 20);
  if (total) { const o = 20 + head.length; v.setUint32(o, total, true); v.setUint32(o + 4, 0x004e4942, true); out.set(new Uint8Array(bin.buffer), o + 8); }
  return out;
}
