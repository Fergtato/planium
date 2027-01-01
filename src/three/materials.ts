/*
 * What the models are made of. Each material has the colour, roughness and
 * shine of the real thing for Realistic, a texture, and a tone for Shaded,
 * where everything is a shade of the theme's greys.
 */
export const LAYERS = ["plain", "wood", "fabric", "leather", "brushed", "concrete", "brick", "foliage", "planks", "tiles", "carpet", "plaster", "roof", "grass", "gravel", "picture"] as const;
export type Layer = (typeof LAYERS)[number];
export interface Material {
  colour: number; rough: number; metal: number; layer: Layer;
  /** Shaded: 0 is the quietest grey, 1 the brightest. */
  tone: number;
  /** Gives off light. */
  glow?: number;
  /** See-through: how solid it is. */
  clear?: number;
  /** Fine detail that would only be clutter in a drawing. */
  only?: "real";
}
const m = (colour: number, rough: number, metal: number, layer: Layer, tone: number, more: Partial<Material> = {}): Material => ({ colour, rough, metal, layer, tone, ...more });

export const MATERIALS: Record<string, Material> = {
  paint: m(0x9aa3a8, 0.28, 0.25, "plain", 0.75), paint2: m(0x6f7579, 0.4, 0.2, "plain", 0.6), fleck: m(0x8d8f90, 0.5, 0.1, "plain", 0.5), chrome: m(0xe4e7ea, 0.12, 1, "plain", 1), steel: m(0xb4b8bc, 0.36, 0.9, "brushed", 0.8), iron: m(0x3a3d40, 0.55, 0.7, "plain", 0.35), alu: m(0xc9ccd0, 0.42, 0.85, "brushed", 0.85), brass: m(0xc39a4e, 0.3, 0.95, "plain", 0.9), copper: m(0xb8704a, 0.32, 0.95, "plain", 0.8),
  black: m(0x17181a, 0.5, 0.05, "plain", 0.15), dark: m(0x2b2d30, 0.6, 0.05, "plain", 0.25), grey: m(0x83878b, 0.6, 0.02, "plain", 0.5), light: m(0xd9dbdc, 0.5, 0.02, "plain", 0.9), white: m(0xf2f2ef, 0.38, 0.02, "plain", 1), rubber: m(0x141414, 0.88, 0, "plain", 0.08), enamel: m(0xf7f7f4, 0.12, 0, "plain", 1), powder: m(0x1f2123, 0.7, 0.2, "plain", 0.2),
  red: m(0xa3221d, 0.4, 0.05, "plain", 0.6), orange: m(0xd0641c, 0.45, 0.05, "plain", 0.7), yellow: m(0xdca51f, 0.45, 0.05, "plain", 0.8), green: m(0x3f6b43, 0.5, 0.05, "plain", 0.5), blue: m(0x2c5a8c, 0.45, 0.05, "plain", 0.5), teal: m(0x2b8c82, 0.45, 0.05, "plain", 0.6), pcb: m(0x1e5b39, 0.5, 0.1, "plain", 0.4),
  wood: m(0xa97a4c, 0.62, 0, "wood", 0.65), oak: m(0xc29a66, 0.6, 0, "wood", 0.75), walnut: m(0x6a4630, 0.55, 0, "wood", 0.45), pine: m(0xd9b27c, 0.66, 0, "wood", 0.8), ply: m(0xcfae7e, 0.7, 0, "wood", 0.8), cedar: m(0x9a6238, 0.72, 0, "wood", 0.6), grey_wood: m(0x8f8678, 0.8, 0, "wood", 0.55),
  fabric: m(0x7c8186, 0.95, 0, "fabric", 0.55), linen: m(0xd8d0c2, 0.95, 0, "fabric", 0.9), bedding: m(0xefece6, 0.92, 0, "fabric", 1), charcoal: m(0x3b3e42, 0.95, 0, "fabric", 0.3), leather: m(0x5a3b28, 0.5, 0, "leather", 0.45), black_leather: m(0x1d1c1c, 0.46, 0, "leather", 0.18), mesh: m(0x26282a, 0.9, 0, "fabric", 0.2), rug: m(0x9a8f80, 1, 0, "carpet", 0.6),
  concrete: m(0x9b9a96, 0.88, 0, "concrete", 0.6), stone: m(0xb9b4aa, 0.6, 0, "concrete", 0.8), slate: m(0x3d4144, 0.7, 0, "concrete", 0.3), marble: m(0xeae7e1, 0.25, 0, "concrete", 1), brick: m(0x96503a, 0.9, 0, "brick", 0.5), clay: m(0xa8603f, 0.85, 0, "concrete", 0.6), soil: m(0x33261c, 1, 0, "gravel", 0.2), ash: m(0x56524d, 1, 0, "gravel", 0.3),
  leaves: m(0x4d7a3d, 0.75, 0, "plain", 0.5, { only: "real" }), needles: m(0x2f5538, 0.8, 0, "plain", 0.35, { only: "real" }), blossom: m(0xc98aa0, 0.8, 0, "plain", 0.7, { only: "real" }), petal: m(0xb9566a, 0.7, 0, "plain", 0.7),
  leaf: m(0x47703a, 0.8, 0, "foliage", 0.5), pine_leaf: m(0x2f5136, 0.85, 0, "foliage", 0.35), bark: m(0x5d4937, 0.95, 0, "wood", 0.35), straw: m(0xc8ae73, 0.95, 0, "fabric", 0.8),
  amberglass: m(0xd06a1c, 0.06, 0, "plain", 1, { clear: 0.38 }), glass: m(0xcfe0e2, 0.04, 0, "plain", 1, { clear: 0.16 }), tint: m(0x10171a, 0.05, 0.1, "plain", 1, { clear: 0.62 }), frosted: m(0xe2ecec, 0.5, 0, "plain", 1, { clear: 0.45 }), water: m(0x4d93a3, 0.06, 0, "plain", 1, { clear: 0.55 }), netting: m(0x202224, 0.95, 0, "plain", 0.3, { clear: 0.35 }),
  screen: m(0x0c1216, 0.12, 0.1, "plain", 0.1), picture: m(0x2f5a73, 0.2, 0, "picture", 0.5, { glow: 0.45 }), lamp: m(0xfff0d2, 0.6, 0, "plain", 1, { glow: 1 }), led: m(0x59e3a7, 0.5, 0, "plain", 1, { glow: 0.9 }), fire: m(0xff8a3c, 0.9, 0, "plain", 0.9, { glow: 0.9 }), headlight: m(0xbfc9ce, 0.06, 0.75, "plain", 1, { glow: 0.03 }), tail: m(0x8c1512, 0.2, 0.05, "plain", 0.5, { glow: 0.08 }), amber: m(0xd57a1b, 0.25, 0.05, "plain", 0.7), solar: m(0x131b2c, 0.14, 0.35, "plain", 0.25),
  // The building.
  wall: m(0xe9e6e0, 0.92, 0, "plaster", 0.5), slab: m(0xa5a39e, 0.9, 0, "concrete", 0.4), frame: m(0xf0efec, 0.5, 0, "plain", 0.9), door: m(0xe6e3dc, 0.55, 0, "plain", 0.8), tread: m(0xb98d5c, 0.6, 0, "wood", 0.7), roof: m(0x4b4e52, 0.85, 0, "roof", 0.4),
  floor_wood: m(0xb58a58, 0.5, 0, "planks", 0.5), floor_concrete: m(0xa09e99, 0.7, 0, "concrete", 0.5), floor_tile: m(0xd5d2cb, 0.3, 0, "tiles", 0.6), floor_carpet: m(0x8d8a86, 1, 0, "carpet", 0.5), floor_epoxy: m(0x7f8588, 0.22, 0, "plain", 0.5),
  drive: m(0x55565a, 0.95, 0, "gravel", 0.3), gravel: m(0xa39c8f, 1, 0, "gravel", 0.5), patio: m(0xbdb5a7, 0.85, 0, "tiles", 0.6), grass: m(0x5f7f3f, 1, 0, "grass", 0.4), planting: m(0x46603a, 1, 0, "foliage", 0.3), decking: m(0x9c7a55, 0.8, 0, "planks", 0.5), ground: m(0x64774a, 1, 0, "grass", 0.25),
};
