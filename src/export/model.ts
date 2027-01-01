import type { Plan } from "../../shared/plan.ts";
import { pieces } from "../geometry/build.ts";
import type { V3 } from "../geometry/solid.ts";
import { floorBase } from "../../shared/plan.ts";
import { defOf } from "../catalogue/index.ts";
import { itemMatrix, triangles } from "../three/geo.ts";
import { MATERIALS } from "../three/materials.ts";
import { resized, type Model } from "../three/model.ts";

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

/** `models` go into a GLB in full detail. The other two kinds, for CAD and printing, get plain closed shapes. */
export function modelFile(plan: Plan, kind: ModelKind, only?: string, models?: Map<string, Model>): Uint8Array<ArrayBuffer> {
  const to = kind === "stl" ? zUp : yUp, list = pieces(plan, { only, roofs: true, ...(kind === "glb" && models ? { skip: (d) => models.has(d.id) } : {}) }).filter((p) => kind === "glb" || !p.name.endsWith("Floor finish")).map((p) => ({ name: p.name, mat: p.mat, tris: p.faces.flatMap(triangles).map(([a, b, c]): V3[] => [to(a), to(c), to(b)]) })).filter((p) => p.tris.length);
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
  return glb(list, kind === "glb" && models ? placed(plan, models, only) : []);
}

/** Every item that has a real model: which shape, and where it stands. Alike items share one shape. */
interface Placed { name: string; key: string; model: Model; matrix: number[] }
function placed(plan: Plan, models: Map<string, Model>, only?: string): Placed[] {
  const sized = new Map<string, Model>();
  return plan.floors.flatMap((f) => (only && f.id !== only ? [] : f.items.flatMap((i): Placed[] => {
    const def = defOf(plan, i), m = models.get(def.id);
    if (!m) return [];
    const own = !!m.keep && (i.w !== def.w || i.d !== def.d || i.h !== def.h), key = own ? `${def.id}:${i.w}x${i.d}x${i.h}` : def.id, model = own ? sized.get(key) ?? resized(m, i.w, i.d, i.h) : m;
    sized.set(key, model);
    const matrix = itemMatrix(plan, f, i, own ? { ...def, w: i.w, d: i.d, h: i.h } : def).toArray();
    matrix[13] += (only ? 0 : floorBase(plan, f.id)) / 1000;
    return [{ name: i.name || def.name, key, model, matrix }];
  })));
}

type Group = { name: string; mat: string; tris: V3[][] };
const FLOAT = 5126, INDEX = 5125;
function glb(list: Group[], items: Placed[]): Uint8Array<ArrayBuffer> {
  const materials: object[] = [], known = new Map<string, number>(), accessors: object[] = [], bufferViews: object[] = [], meshes: object[] = [], nodes: object[] = [], chunks: (Float32Array | Uint32Array)[] = [];
  let total = 0;
  const line = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const paint = (name: string, own?: number) => {
    const key = `${name}${own ?? ""}`, had = known.get(key);
    if (had !== undefined) return had;
    const m = MATERIALS[name] ?? MATERIALS.grey, c = own ?? m.colour, rgb = [16, 8, 0].map((s) => +line(((c >> s) & 255) / 255).toFixed(4)), a = m.clear;
    known.set(key, materials.length);
    return materials.push({ name, pbrMetallicRoughness: { baseColorFactor: [...rgb, a ?? 1], metallicFactor: m.metal, roughnessFactor: m.rough }, ...(a !== undefined ? { alphaMode: "BLEND", doubleSided: true } : {}), ...(m.glow ? { emissiveFactor: rgb } : {}) }) - 1;
  };
  const add = (data: Float32Array | Uint32Array, type: "VEC3" | "SCALAR", extra = {}) => {
    bufferViews.push({ buffer: 0, byteOffset: total, byteLength: data.byteLength, target: type === "VEC3" ? 34962 : 34963 });
    chunks.push(data); total += data.byteLength;
    return accessors.push({ bufferView: bufferViews.length - 1, componentType: type === "VEC3" ? FLOAT : INDEX, count: data.length / (type === "VEC3" ? 3 : 1), type, ...extra }) - 1;
  };
  const ends = (data: Float32Array) => { const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]; data.forEach((x, i) => { min[i % 3] = Math.min(min[i % 3], x); max[i % 3] = Math.max(max[i % 3], x); }); return { min, max }; };
  for (const p of list) {
    const pos = Float32Array.from(p.tris.flat(2)), nor = Float32Array.from(p.tris.flatMap((t) => { const n = normal(t); return [...n, ...n, ...n]; }));
    nodes.push({ name: p.name, mesh: meshes.push({ name: p.name, primitives: [{ attributes: { POSITION: add(pos, "VEC3", ends(pos)), NORMAL: add(nor, "VEC3") }, material: paint(p.mat) }] }) - 1 });
  }
  const shape = new Map<string, number>();
  for (const i of items) {
    if (!shape.has(i.key)) {
      const m = i.model, nor = new Float32Array(m.nor.length);
      for (let k = 0; k < nor.length; k += 3) { const l = Math.hypot(m.nor[k], m.nor[k + 1], m.nor[k + 2]) || 1; for (let j = 0; j < 3; j++) nor[k + j] = m.nor[k + j] / l; }
      const attributes = { POSITION: add(m.pos, "VEC3", ends(m.pos)), NORMAL: add(nor, "VEC3") }, runs = new Map<string, number[][]>();
      for (const g of m.groups) for (const [name, from, count] of g.fill) if (count) runs.set(name, [...(runs.get(name) ?? []), [from, count]]);
      const primitives = [...runs].map(([name, parts]) => { const idx = new Uint32Array(parts.reduce((n, [, c]) => n + c, 0)); let at = 0; for (const [from, count] of parts) { idx.set(m.idx.subarray(from, from + count), at); at += count; } return { attributes, indices: add(idx, "SCALAR"), material: paint(name, m.colours?.[name]) }; });
      shape.set(i.key, meshes.push({ name: i.name, primitives }) - 1);
    }
    nodes.push({ name: i.name, mesh: shape.get(i.key), matrix: i.matrix });
  }
  let json = JSON.stringify({ asset: { version: "2.0", generator: "Planium" }, scene: 0, scenes: [nodes.length ? { nodes: nodes.map((_, i) => i) } : {}], ...(nodes.length ? { nodes, meshes, accessors, bufferViews, buffers: [{ byteLength: total }], materials } : {}) });
  let head = new TextEncoder().encode(json);
  if (head.length % 4) { json += " ".repeat(4 - (head.length % 4)); head = new TextEncoder().encode(json); }
  const size = 20 + head.length + (total ? 8 + total : 0), out = new Uint8Array(size), v = new DataView(out.buffer);
  v.setUint32(0, 0x46546c67, true); v.setUint32(4, 2, true); v.setUint32(8, size, true);
  v.setUint32(12, head.length, true); v.setUint32(16, 0x4e4f534a, true); out.set(head, 20);
  if (total) { let o = 20 + head.length; v.setUint32(o, total, true); v.setUint32(o + 4, 0x004e4942, true); o += 8; for (const c of chunks) { out.set(new Uint8Array(c.buffer, c.byteOffset, c.byteLength), o); o += c.byteLength; } }
  return out;
}
