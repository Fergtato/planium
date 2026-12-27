import type { Part } from "../../shared/plan.ts";
import { ball, box, cone, cyl, dim, fronts, front, glass, hi, item, legs, rod, row, slab, under, type Raw } from "./kit.ts";

/** A round tree: trunk and a crown of overlapping balls. */
const tree = (id: string, name: string, dia: number, h: number): Raw => item(id, name, dia, dia, h, [
  cyl(0, 0, 0, dia * 0.07, h * 0.55, under), ...row(6, 360, (a, i) => { const t = (a * Math.PI) / 180, r = dia * 0.24, s = dia * 0.5; return ball(Math.cos(t) * r, Math.sin(t) * r, h * (0.34 + (i % 2) * 0.12), s, s, h * 0.4, hi); }), ball(0, 0, h * 0.45, dia, dia, h * 0.55, hi), cyl(0, 0, h - 2, dia * 0.12, 2, dim),
], { tags: "garden plant foliage" });
const fence = (id: string, name: string, w: number, h: number, slats: number): Raw => item(id, name, w, 100, h, [box(-w / 2 + 50, 0, 0, 100, 100, h), box(w / 2 - 50, 0, 0, 100, 100, h), ...[h * 0.2, h * 0.75].map((z) => box(0, -20, z, w - 200, 40, 70, under)), ...row(slats, w - 200, (x, _i, s) => box(x, 10, 50, s * 0.88, 20, h - 90, hi))], { tags: "garden boundary panel" });
/** A small building with a pitched roof along its depth. */
const shed = (id: string, name: string, w: number, d: number, h: number, eaves: number, tags: string, o: Partial<Part> = {}): Raw => item(id, name, w, d, h, [
  box(0, 0, 0, w - 160, d - 160, eaves, o), front(0, 0, eaves, w, d, h - eaves, [[-0.5, -0.5], [0.5, -0.5], [0.5, -0.4], [0, 0.5], [-0.5, -0.4]], { ...hi, ...o }), box(0, d / 2 - 78, 40, Math.min(900, w * 0.45), 6, Math.min(1900, eaves - 150), { ...hi, no2d: true }), box(0, 0, h - 1, 6, d, 1, dim),
], { tags: `garden building ${tags}` });

export const outside: Raw[] = [
  tree("tree-small", "Small tree", 2000, 3000), tree("tree-medium", "Tree", 3500, 5500), tree("tree-large", "Large tree", 6000, 9000),
  item("tree-conifer", "Conifer", 2200, 2200, 5000, [cyl(0, 0, 0, 160, 700, under), cone(0, 0, 500, 2200, 2200, 0.15, hi), cone(0, 0, 1700, 1700, 2000, 0.12, hi), cone(0, 0, 3000, 1150, 2000, 0, hi)], { tags: "garden plant evergreen pine foliage" }),
  item("bush", "Bush", 1000, 1000, 900, [ball(0, 0, 0, 1000, 1000, 850, hi), ball(-180, 120, 200, 600, 600, 700, hi), ball(200, -100, 150, 560, 560, 700, hi)], { tags: "garden plant shrub foliage" }),
  item("hedge", "Hedge", 2000, 600, 1500, [slab(0, 0, 0, 2000, 600, 1500, 150, hi)], { tags: "garden plant boundary" }),
  item("planter", "Raised planter", 1800, 800, 700, [box(0, 0, 0, 1800, 800, 450), box(0, 0, 449, 1700, 700, 2, dim), ...row(5, 1600, (x, i) => ball(x, (i % 2) * 160 - 80, 400, 320, 320, 300, hi))], { tags: "garden vegetable bed" }),
  fence("fence-panel", "Fence panel", 1900, 1800, 12), fence("fence-low", "Low fence", 1900, 1000, 10),
  item("gate-single", "Garden gate", 1100, 100, 1800, [box(-525, 0, 0, 50, 100, 1800), box(525, 0, 0, 50, 100, 1800), ...row(7, 960, (x, _i, s) => box(x, 0, 50, s * 0.88, 40, 1680, hi))], { tags: "garden fence" }),
  item("gate-drive", "Driveway gate", 3600, 150, 1700, [box(-1725, 0, 0, 150, 150, 1700), box(1725, 0, 0, 150, 150, 1700), ...[-1, 1].flatMap((i) => [box(i * 820, 0, 80, 1580, 50, 100), box(i * 820, 0, 1450, 1580, 50, 100), ...row(10, 1560, (x) => box(i * 820 + x, 0, 180, 60, 30, 1270, hi))])], { tags: "electric entrance fence car" }),
  shed("shed-small", "Garden shed, 8 x 6", 1830, 2440, 2300, 1750, "storage"), shed("shed-large", "Workshop shed, 12 x 8", 2440, 3660, 2600, 1950, "storage log cabin"),
  shed("greenhouse", "Greenhouse", 1950, 2560, 2200, 1450, "plants glass", glass),
  item("container", "Shipping container, 20 ft", 2438, 6058, 2591, [box(0, 0, 0, 2438, 6058, 160), box(0, 0, 160, 2398, 6018, 2300, hi), box(0, 0, 2460, 2438, 6058, 131), ...row(14, 5800, (y) => box(0, y, 2590, 2200, 40, 1, dim))], { tags: "storage workshop building" }),
  item("carport", "Carport", 3200, 5500, 2500, [...[-1, 1].flatMap((i) => [-2400, 0, 2400].map((y) => box(i * 1450, y, 0, 100, 100, 2380, under))), box(0, 0, 2380, 3200, 5500, 120, glass), ...row(6, 5200, (y) => box(0, y, 2499, 3100, 40, 1, hi))], { tags: "garage car shelter parking" }),
  item("log-store", "Log store", 1800, 700, 1600, [...legs(1800, 700, 1450, 70, 0), box(0, 0, 1450, 1800, 700, 150, { top: 0.94 }), box(0, 0, 80, 1700, 600, 40, under), ...row(7, 1550, (x) => row(6, 1260, (v) => rod("y", x, 0, 770 + v - 95, 190, 560, { ...hi, no2d: true }))).flat()], { back: true, tags: "firewood wood storage" }),
  item("garden-table", "Garden table and chairs", 1900, 1900, 850, [cyl(0, 0, 700, 1100, 40, hi), cyl(0, 0, 0, 90, 700, under), ...[0, 90, 180, 270].flatMap((a) => { const t = (a * Math.PI) / 180, s = Math.sin(t), c = Math.cos(t); return [slab(s * 680, c * 680, 420, 480, 440, 40, 50, { turn: -a }), box(s * 925, c * 925, 460, 460, 50, 390, { turn: -a })]; })], { tags: "patio furniture seating" }),
  item("picnic-bench", "Picnic bench", 1800, 1500, 750, [...row(5, 720, (y, _i, s) => box(0, y, 710, 1800, s - 12, 40, hi)), ...[-1, 1].map((i) => box(0, i * 620, 430, 1800, 260, 40, hi)), ...[-1, 1].flatMap((i) => [box(i * 600, 0, 390, 60, 1400, 40, under), box(i * 600, 300, 0, 60, 60, 710, under), box(i * 600, -300, 0, 60, 60, 710, under)])], { tags: "garden table seating" }),
  item("lounger", "Sun lounger", 700, 2000, 800, [box(0, 230, 280, 700, 1540, 50, hi), box(0, -685, 300, 680, 760, 50, { ...hi, lean: 38 }), ...legs(700, 1500, 280, 50, 20).map((p) => ({ ...p, y: p.y + 230 })), box(0, -999, 400, 10, 2, 10, under), box(0, 0, 799, 1, 1, 1, under)], { tags: "garden patio chair" }),
  item("bbq", "Barbecue", 1300, 600, 1150, [box(0, 0, 100, 700, 540, 700), box(0, 0, 800, 700, 560, 80), rod("x", 0, 0, 700, 450, 700, hi), box(-500, 0, 820, 300, 500, 40), box(500, 0, 820, 300, 500, 40), box(0, 0, 0, 640, 480, 100, dim), box(0, 290, 950, 500, 20, 20), box(0, -295, 500, 100, 10, 100, dim)], { tags: "grill garden patio" }),
  item("fire-pit", "Fire pit", 900, 900, 400, [cone(0, 0, 0, 600, 400, 1.5, hi), cyl(0, 0, 399, 760, 1, dim)], { tags: "garden patio" }),
  item("hot-tub", "Hot tub", 2100, 2100, 900, [slab(0, 0, 0, 2100, 2100, 900, 250), slab(0, 0, 899, 1760, 1760, 1, 300, hi)], { tags: "garden spa jacuzzi" }),
  item("bin", "Wheelie bin", 580, 740, 1070, [box(0, 20, 60, 480, 600, 920, { top: 1.15 }), box(0, 0, 980, 580, 740, 90, hi), rod("x", 0, -260, 0, 200, 520, dim)], { back: true, tags: "waste rubbish recycling" }),
  item("bin-store", "Bin store, 2 bins", 1500, 850, 1250, [box(-725, 0, 0, 50, 850, 1200), box(725, 0, 0, 50, 850, 1200), box(0, 0, 1200, 1500, 850, 50, hi), ...fronts(1400, 850, 60, 1100, 2, 1)], { back: true, tags: "waste storage" }),
  item("water-butt", "Water butt", 600, 600, 950, [cone(0, 0, 0, 520, 900, 1.1), cyl(0, 0, 900, 600, 50, hi)], { back: true, tags: "rain tank garden" }),
  item("oil-tank", "Water or fuel tank, 1000 litres", 1000, 1200, 1160, [box(0, 0, 0, 1000, 1200, 140), slab(0, 0, 140, 960, 1160, 1000, 60, glass), ...row(5, 1000, (x) => box(x * 0.98, 0, 140, 20, 1200, 20, under)), cyl(0, 0, 1140, 220, 20, hi)], { tags: "ibc storage rain" }),
  item("washing-line", "Rotary washing line", 2988, 2988, 1900, [cyl(0, 0, 0, 50, 1900), ...[45, 135].map((t) => box(0, 0, 1700, 4200, 25, 25, { turn: t })), ...[0.95, 0.7, 0.45].flatMap((k) => [0, 90, 180, 270].map((t) => box(t % 180 ? (t === 90 ? 1 : -1) * 1485 * k : 0, t % 180 ? 0 : (t ? 1 : -1) * 1485 * k, 1705, t % 180 ? 6 : 2970 * k, t % 180 ? 2970 * k : 6, 6, hi)))], { tags: "laundry garden dryer" }),
  item("trampoline", "Trampoline", 3050, 3050, 800, [cyl(0, 0, 720, 3050, 80), cyl(0, 0, 799, 2500, 1, hi), ...row(6, 360, (a) => { const t = (a * Math.PI) / 180; return cyl(Math.cos(t) * 1400, Math.sin(t) * 1400, 0, 50, 720, under); })], { tags: "garden play" }),
];
