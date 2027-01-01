import type { Part } from "../../shared/plan.ts";
import { box, cyl, dim, glass, hi, item, legs, rod, row, slab, under, type Raw } from "./kit.ts";

/** A gantry router: rails, bed, bridge and spindle. */
const router = (id: string, name: string, w: number, d: number, h: number, stand: number, tags: string): Raw => {
  const m = h - stand;
  return item(id, name, w, d, h, [
    ...(stand ? [...legs(w, d, stand, 80, 40), box(0, 0, stand - 60, w - 80, d - 80, 60, under)] : []),
    box(0, 0, stand, w - 160, d - 60, 50, hi), ...row(Math.max(4, Math.round(w / 220)), w - 200, (x) => box(x, 0, stand + 50, 8, d - 80, 2, dim)),
    box(-w / 2 + 40, 0, stand, 80, d, m * 0.4), box(w / 2 - 40, 0, stand, 80, d, m * 0.4),
    box(-w / 2 + 40, -d * 0.12, stand + m * 0.4, 70, 190, m * 0.45, under), box(w / 2 - 40, -d * 0.12, stand + m * 0.4, 70, 190, m * 0.45, under),
    box(0, -d * 0.12, stand + m * 0.55, w, 110, m * 0.3), box(w * 0.08, -d * 0.12 + 100, stand + m * 0.3, 130, 90, m * 0.7), cyl(w * 0.08, -d * 0.12 + 110, stand + m * 0.18, 60, m * 0.12, under),
  ], { back: !!stand, ...(stand ? {} : { on: "top" as const }), tags: `cnc router gantry ${tags}` });
};
const laser = (id: string, name: string, w: number, d: number, h: number, tags: string, stand = 0): Raw => item(id, name, w, d, h, [
  box(0, 0, stand, w, d, (h - stand) * 0.7), box(0, 0, stand + (h - stand) * 0.7, w, d, (h - stand) * 0.3, hi), box(0, d * 0.05, h - 2, w * 0.7, d * 0.6, 2, glass), box(0, d / 2 - 1, stand + 30, w * 0.5, 2, 40, under),
  ...(stand ? [box(0, 0, 60, w * 0.96, d * 0.9, stand - 60), ...legs(w * 0.9, d * 0.8, 60, 60, 0, { ...dim, no2d: true })] : []),
], { ...(stand ? { back: true } : { on: "top" as const }), tags: `laser cutter engraver ${tags}` });
const lathe = (w: number, d: number, h: number, z: number): Part[] => [
  box(0, 0, z, w, d * 0.6, (h - z) * 0.35), box(-w * 0.36, 0, z + (h - z) * 0.35, w * 0.28, d * 0.8, (h - z) * 0.65), rod("x", -w * 0.17, 0, z + (h - z) * 0.5, d * 0.36, w * 0.1, hi),
  box(w * 0.1, d * 0.1, z + (h - z) * 0.35, w * 0.16, d * 0.8, (h - z) * 0.2, hi), box(w * 0.4, 0, z + (h - z) * 0.35, w * 0.2, d * 0.4, (h - z) * 0.4), box(0, -d * 0.45, z, w * 0.98, d * 0.1, (h - z) * 0.8, dim),
];

export const cnc: Raw[] = [
  router("cnc-desktop", "Desktop CNC, 300 x 180", 460, 400, 380, 0, "3018 genmitsu small"),
  router("cnc-600", "Bench CNC router, 600 x 600", 1000, 1000, 500, 0, "shapeoko x-carve onefinity"),
  router("shapeoko-5-pro", "Shapeoko 5 Pro 4x4", 1524, 1499, 533, 0, "carbide 3d 1200"),
  router("cnc-1212", "CNC router on a stand, 1200 x 1200", 1700, 1700, 1400, 750, "workbee onefinity"),
  router("cnc-2412", "Full sheet CNC router, 2440 x 1220", 2000, 3200, 1700, 700, "8x4 plywood sheet industrial"),
  item("cnc-mill-desktop", "Desktop CNC mill, enclosed", 700, 640, 700, [box(0, 0, 0, 700, 640, 110), box(0, -120, 110, 120, 200, 560, under), slab(0, 0, 110, 700, 640, 590, 40, glass), box(0, 60, 180, 360, 180, 40, hi), box(0, 40, 380, 100, 140, 200, under)], { on: "top", tags: "cnc milling nomad carvera makera aluminium" }),
  item("mill-bench", "Milling machine", 1100, 900, 1900, [box(0, -50, 0, 500, 700, 750), box(0, -320, 750, 300, 260, 1000), box(0, 60, 1000, 1100, 260, 90, hi), box(0, 60, 750, 280, 300, 250, under), box(0, -60, 1450, 220, 520, 330), cyl(0, 110, 1280, 110, 170), cyl(0, 110, 1780, 180, 120), box(0, 360, 800, 60, 180, 60, dim)], { back: true, tags: "vertical mill bridgeport metalwork machine" }),
  item("vmc", "Machining centre", 2200, 2100, 2500, [box(0, -100, 0, 2200, 1900, 2100), box(0, -300, 2100, 1100, 1100, 400, dim), box(-200, 851, 700, 1100, 2, 1100, { ...glass, no2d: true }), box(900, 950, 900, 350, 200, 900, hi), box(-200, 950, 0, 1300, 200, 500)], { back: true, tags: "vmc haas tormach cnc mill industrial metalwork" }),
  item("lathe-bench", "Bench lathe", 900, 420, 420, lathe(900, 420, 420, 0), { on: "top", tags: "metal turning mini lathe machine" }),
  item("lathe-floor", "Metal lathe", 1700, 750, 1250, [box(-550, 0, 0, 450, 500, 700), box(550, 0, 0, 400, 500, 700), ...lathe(1700, 750, 1250, 700)], { back: true, tags: "turning engineering machine" }),
  item("lathe-wood", "Wood lathe", 1500, 500, 1200, [box(-560, 0, 0, 120, 500, 850), box(560, 0, 0, 120, 500, 850), box(0, 0, 850, 1500, 180, 80), box(-600, 0, 930, 250, 260, 270), rod("x", -400, 0, 950, 180, 60, hi), box(0, 60, 930, 60, 200, 130), box(550, 0, 930, 180, 160, 230)], { tags: "turning woodwork machine" }),
  laser("xtool-p2s", "xTool P2S", 1000, 639, 268, "co2 55w"),
  laser("laser-diode", "Diode laser engraver", 720, 750, 200, "xtool d1 sculpfun ortur open frame"),
  laser("laser-co2", "CO2 laser, 900 x 600 bed", 1400, 1000, 1050, "thunder omtech 80w 100w", 350),
  item("laser-fibre", "Fibre laser marker", 460, 700, 750, [box(0, 0, 0, 460, 700, 90), box(0, -230, 90, 90, 90, 660), box(0, 20, 560, 110, 480, 110), box(0, 230, 470, 120, 120, 90, hi), box(0, 230, 90, 180, 180, 15, hi)], { on: "top", tags: "fiber engraver metal" }),
  item("vinyl-cutter", "Vinyl cutter", 860, 300, 260, [box(0, 0, 60, 860, 300, 200), rod("x", 0, 60, 252, 8, 700, hi), box(-380, 0, 0, 60, 280, 60, dim), box(380, 0, 0, 60, 280, 60, dim)], { on: "top", tags: "cricut silhouette plotter" }),
  item("plasma-table", "CNC plasma table", 1700, 1700, 1200, [box(0, 0, 500, 1600, 1600, 200), ...legs(1700, 1700, 750, 80), ...row(14, 1500, (x) => box(x, 0, 700, 6, 1500, 60, hi)), box(0, 0, 900, 1700, 100, 120), box(200, 90, 780, 90, 80, 420), box(-810, 0, 750, 80, 200, 150, under), box(810, 0, 750, 80, 200, 150, under)], { tags: "metal cutting" }),
  item("laser-s1", "Enclosed diode laser, xTool S1", 765, 561, 268, [slab(0, 0, 0, 765, 561, 268, 25), slab(0, 17, 267, 630, 395, 1, 10, hi)], { on: "top", tags: "laser cutter engraver diode enclosed" }),
  item("laser-glow", "Desktop CO2 laser cutter", 965, 527, 210, [slab(0, 0, 0, 965, 527, 210, 25), slab(-100, 16, 209, 640, 305, 1, 10, hi)], { on: "top", tags: "laser cutter engraver glowforge co2" }),
  item("laser-galvo", "Portable laser engraver", 180, 230, 350, [slab(0, 0, 0, 180, 230, 350, 20, hi)], { on: "top", tags: "laser engraver marker fibre diode xtool f1" }),
  item("laser-co2-large", "CO2 laser cutter, 1300 by 900 bed", 1870, 1500, 1150, [slab(0, 0, 90, 1870, 1500, 1060, 25), slab(-260, 90, 1149, 1200, 870, 1, 10, hi), ...legs(1870, 1500, 90, 100, 60, { ...dim, no2d: true })], { tags: "laser cutter engraver 100w 130w thunder omtech" }),
  item("laser-sheet", "Fibre laser for sheet metal, 3 by 1.5 m", 4700, 2300, 1950, [box(-300, 0, 0, 4000, 2140, 640), box(-300, 0, 640, 3600, 1740, 90, hi), box(-100, 0, 730, 420, 2180, 430), box(2050, -770, 0, 560, 640, 1950, dim), box(2090, 750, 0, 420, 400, 900, hi), box(0, 1149, 0, 1200, 2, 100, under), box(0, -1149, 0, 1200, 2, 100, under), box(-2325, 0, 0, 50, 100, 100, under), box(2340, 0, 0, 20, 100, 100, under)], { tags: "laser cutter metal industrial steel fabrication 3015" }),
];
