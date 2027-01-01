import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from "three";
import { LAYERS, type Layer } from "./materials.ts";

/*
 * Basic textures, worked out here rather than downloaded. Each is a repeating
 * square of: red, how light it is (half is the material's own colour); green,
 * how rough; blue, how high, which gives the surface its relief.
 */
const N = 256;
/** How many metres one repeat covers, and how strong its relief is. */
export const SCALE: Record<Layer, [metres: number, relief: number]> = {
  plain: [1, 0], wood: [0.8, 0.25], fabric: [0.06, 0.5], leather: [0.16, 0.4], brushed: [0.3, 0.05], concrete: [1.6, 0.25], brick: [0.9, 1.2], foliage: [0.5, 0.8], planks: [1.2, 0.5], tiles: [1.2, 0.6], carpet: [0.12, 1], plaster: [1.4, 0.12], roof: [1.2, 1], grass: [1.1, 0.9], gravel: [0.7, 1], picture: [1.1, 0],
};

const hash = (x: number, y: number, s: number) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Smooth noise that repeats: `n` bumps across the square. */
function noise(u: number, v: number, nx: number, ny = nx, seed = 1): number {
  const x = u * nx, y = v * ny, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, e = f * f * (3 - 2 * f), h = g * g * (3 - 2 * g), at = (a: number, b: number) => hash(((a % nx) + nx) % nx, ((b % ny) + ny) % ny, seed);
  return (at(i, j) * (1 - e) + at(i + 1, j) * e) * (1 - h) + (at(i, j + 1) * (1 - e) + at(i + 1, j + 1) * e) * h;
}
const cloud = (u: number, v: number, n: number, seed = 1) => noise(u, v, n, n, seed) * 0.5 + noise(u, v, n * 2, n * 2, seed + 1) * 0.25 + noise(u, v, n * 4, n * 4, seed + 2) * 0.15 + noise(u, v, n * 8, n * 8, seed + 3) * 0.1;
type Dot = [light: number, rough: number, high: number];
/** Blocks in courses: how near the gap this spot is, and which block it's in. */
function blocks(u: number, v: number, across: number, rows: number, gap: number, shift: number): { edge: number; id: number } {
  const r = Math.floor(v * rows), x = u * across + (r * shift) % 1, c = Math.floor(x), e = Math.min((x - c) / across, (c + 1 - x) / across, (v * rows - r) / rows, (r + 1 - v * rows) / rows);
  return { edge: Math.min(1, e / gap), id: hash(((c % across) + across) % across, r, 9) };
}
const grain = (u: number, v: number, seed: number) => { const w = noise(u, v, 3, 2, seed) * 0.35, lines = noise(u + w * 0.02, v, 48, 2, seed + 1), fine = noise(u, v, 128, 6, seed + 2); return lines * 0.6 + fine * 0.4; };

const DRAW: Record<Layer, (u: number, v: number) => Dot> = {
  plain: () => [0.5, 0.5, 0.5],
  wood: (u, v) => { const g = grain(u, v, 3); return [0.38 + g * 0.24, 0.45 + g * 0.1, g]; },
  fabric: (u, v) => { const a = Math.sin(u * 16 * 2 * Math.PI), b = Math.sin(v * 16 * 2 * Math.PI), over = (Math.floor(u * 16) + Math.floor(v * 16)) % 2, t = over ? a * a : b * b; return [0.42 + t * 0.12 + cloud(u, v, 8) * 0.06, 0.5, t]; },
  leather: (u, v) => { const c = cloud(u, v, 24, 5), t = Math.abs(c - 0.5) * 4; return [0.45 + c * 0.1, 0.4 + t * 0.2, Math.min(1, t)]; },
  brushed: (u, v) => { const g = noise(u, v, 2, 128, 7); return [0.47 + g * 0.06, 0.4 + g * 0.2, g]; },
  concrete: (u, v) => { const c = cloud(u, v, 4, 11), p = noise(u, v, 90, 90, 12) > 0.93 ? 0.2 : 0; return [0.38 + c * 0.24 - p * 0.3, 0.5 + (c - 0.5) * 0.3, c * 0.5 + 0.4 - p]; },
  brick: (u, v) => { const b = blocks(u, v, 4, 12, 0.012, 0.5), c = cloud(u, v, 12, 21); return b.edge < 1 ? [0.72 + c * 0.1, 0.5, 0.2 * b.edge] : [0.36 + b.id * 0.22 + c * 0.08, 0.5, 0.75 + c * 0.25]; },
  foliage: (u, v) => { const c = cloud(u, v, 10, 31), l = noise(u, v, 40, 40, 32); return [0.25 + c * 0.35 + l * 0.15, 0.5, l]; },
  planks: (u, v) => { const b = blocks(v, u, 1, 8, 0.004, 0.37), g = grain(u + b.id, v + b.id * 0.5, 41); return b.edge < 1 ? [0.18, 0.7, 0] : [0.36 + g * 0.16 + b.id * 0.14, 0.45 + g * 0.1, 0.7 + g * 0.3]; },
  tiles: (u, v) => { const b = blocks(u, v, 2, 2, 0.005, 0), c = cloud(u, v, 5, 51); return b.edge < 1 ? [0.36, 0.9, 0] : [0.45 + b.id * 0.05 + c * 0.08, 0.45, 1]; },
  carpet: (u, v) => { const n = noise(u, v, 64, 64, 61); return [0.38 + n * 0.24, 0.5, n]; },
  plaster: (u, v) => { const c = cloud(u, v, 8, 71); return [0.48 + c * 0.04, 0.5, c]; },
  roof: (u, v) => { const b = blocks(u, v, 5, 6, 0.006, 0.5), c = cloud(u, v, 10, 81); return b.edge < 1 ? [0.28, 0.5, 0] : [0.38 + b.id * 0.16 + c * 0.1, 0.5, 0.4 + ((v * 6) % 1) * 0.6]; },
  grass: (u, v) => { const n = noise(u, v, 110, 60, 91), c = cloud(u, v, 5, 92); return [0.26 + n * 0.24 + c * 0.22, 0.5, n]; },
  picture: (u, v) => { const w = cloud(u, v, 2, 111), r = Math.sin((v * 2 + w * 3) * Math.PI * 2); return [0.2 + 0.45 * (0.5 + 0.5 * r) ** 2 + w * 0.15, 0.5, 0.5]; },
  gravel: (u, v) => { const n = noise(u, v, 44, 44, 101), k = noise(u, v, 80, 80, 102); return [0.28 + n * 0.3 + k * 0.14, 0.5, n * 0.7 + k * 0.3]; },
};

let made: DataArrayTexture | null = null;
/** All of them in one texture, made the first time Realistic is opened. */
export function textures(): DataArrayTexture {
  if (made) return made;
  const data = new Uint8Array(N * N * 4 * LAYERS.length);
  LAYERS.forEach((l, k) => { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = (k * N * N + j * N + i) * 4, [a, b, c] = DRAW[l]((i + 0.5) / N, (j + 0.5) / N); data[o] = a * 255; data[o + 1] = b * 255; data[o + 2] = c * 255; data[o + 3] = 255; } });
  made = new DataArrayTexture(data, N, N, LAYERS.length);
  Object.assign(made, { format: RGBAFormat, wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true });
  return made;
}
