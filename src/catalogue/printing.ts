import type { Part } from "../../shared/plan.ts";
import { box, cyl, dim, glass, hi, item, legs, rod, row, slab, under, type Raw } from "./kit.ts";

const spool = (x: number, y: number, z: number, axis: "x" | "y" = "x", t = 66): Part[] => [rod(axis, x, y, z, 200, t, hi), rod(axis, x, y, z + 72, 55, t + 0.5, dim)];

/** An enclosed printer: shell, glass door and lid, bed inside. */
const enclosed = (id: string, name: string, w: number, d: number, h: number, bed: number, tags: string): Raw => item(id, name, w, d, h, [
  box(0, 0, 0, w, d, 70), box(-w / 2 + 10, 0, 70, 20, d, h - 100, under), box(w / 2 - 10, 0, 70, 20, d, h - 100, under), box(0, -d / 2 + 10, 70, w - 40, 20, h - 100, under),
  box(0, 0, h - 30, w, d, 30), box(0, 10, h - 2, w - 60, d - 90, 2, glass), box(0, d / 2 - 4, 80, w - 50, 8, h - 120, { ...glass, no2d: true }),
  slab(0, 0, 130, bed, bed, 8, 12, { ...hi, no2d: true }), box(0, 0, h - 120, w - 40, 26, 22, under), box(20, 14, h - 160, 60, 54, 80, under),
], { on: "top", tags: `3d printer fdm corexy enclosed ${tags}`, tops: [h] });

/** A bed-slinger: base, moving bed, gantry over it. */
const slinger = (id: string, name: string, w: number, d: number, h: number, bed: number, one: boolean, tags: string): Raw => item(id, name, w, d, h, [
  box(0, 0, 0, w, d * 0.42, 70), box(0, 0, 40, bed * 0.4, d, 30, dim), slab(0, 0, 78, bed, bed, 8, 12, hi),
  ...(one ? [box(w / 2 - 35, -d * 0.12, 70, 70, 70, h - 70)] : [box(-w / 2 + 25, -d * 0.12, 70, 40, 40, h - 110), box(w / 2 - 25, -d * 0.12, 70, 40, 40, h - 110), box(0, -d * 0.12, h - 40, w, 40, 40)]),
  box(0, -d * 0.12 + 30, h * 0.55, w - 20, 24, 32), box(-w * 0.08, -d * 0.12 + 62, h * 0.48, 62, 60, 92, under),
], { on: "top", tags: `3d printer fdm bed slinger open ${tags}` });

export const printing: Raw[] = [
  slinger("bambu-a1-mini", "Bambu Lab A1 mini", 347, 315, 365, 184, true, "bambulab"),
  slinger("bambu-a1", "Bambu Lab A1", 385, 410, 430, 256, false, "bambulab"),
  enclosed("bambu-p1s", "Bambu Lab P1S", 389, 389, 457, 256, "bambulab p1p"),
  enclosed("bambu-p2s", "Bambu Lab P2S", 392, 406, 478, 256, "bambulab"),
  enclosed("bambu-x1c", "Bambu Lab X1 Carbon", 389, 389, 457, 256, "bambulab x1c"),
  enclosed("bambu-h2d", "Bambu Lab H2D", 492, 514, 626, 340, "bambulab dual nozzle laser"),
  item("ams", "Filament changer, 4 spools", 368, 283, 224, [slab(0, 0, 0, 368, 283, 90, 30), slab(0, 0, 90, 368, 283, 134, 60, glass), ...row(4, 312, (x) => spool(x, 0, 16)).flat()], { on: "top", tags: "ams bambu multi colour 3d printing" }),
  slinger("prusa-mk4s", "Prusa MK4S", 500, 550, 400, 250, false, "original prusa i3 mk3"),
  enclosed("prusa-core-one", "Prusa CORE One", 415, 444, 555, 250, "original prusa"),
  enclosed("prusa-core-one-l", "Prusa CORE One L", 469, 521, 635, 300, "original prusa"),
  item("prusa-xl", "Prusa XL", 700, 720, 900, [box(0, 0, 0, 700, 720, 90), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => box(i * 330, j * 340, 90, 40, 40, 780)), box(0, -340, 850, 700, 40, 50), box(0, 340, 850, 700, 40, 50), box(-330, 0, 850, 40, 640, 50), box(330, 0, 850, 40, 640, 50), slab(0, 0, 260, 360, 360, 12, 12, hi), ...row(5, 500, (x) => box(x, -280, 640, 60, 70, 130)), box(0, 0, 780, 620, 30, 30)], { on: "top", tags: "3d printer original prusa tool changer corexy large" }),
  enclosed("corexy-350", "CoreXY kit printer, 350 bed", 510, 510, 600, 350, "voron 2.4 trident ratrig diy"),
  item("printer-ender", "Budget 3D printer, 220 bed", 440, 440, 465, slinger("x", "x", 440, 440, 465, 235, false, "").parts, { on: "top", tags: "3d printer creality ender anycubic elegoo neptune" }),
  item("resin-printer", "Resin printer, 10 inch", 327, 329, 548, [box(0, 0, 0, 327, 329, 200), slab(0, 0, 200, 327, 329, 348, 30, glass), box(0, 10, 214, 240, 150, 30, hi), box(0, -110, 200, 70, 40, 320, under), box(0, 10, 360, 220, 124, 40, under)], { on: "top", tags: "3d printer sla msla elegoo saturn anycubic" }),
  item("resin-printer-small", "Resin printer, 7 inch", 230, 230, 400, [box(0, 0, 0, 230, 230, 150), slab(0, 0, 150, 230, 230, 250, 22, glass), box(0, 5, 160, 170, 110, 26, hi), box(0, -75, 150, 60, 36, 230, under)], { on: "top", tags: "3d printer sla msla elegoo mars" }),
  item("wash-cure", "Wash and cure station", 300, 300, 420, [box(0, 0, 0, 300, 300, 90), cyl(0, 0, 90, 270, 330, glass), cyl(0, 0, 92, 200, 12, hi)], { on: "top", tags: "resin uv 3d printing" }),
  item("filament-dryer", "Filament dryer", 390, 170, 260, [slab(0, 0, 0, 390, 170, 60, 20), slab(0, 0, 60, 390, 170, 200, 40, glass), ...[-95, 95].flatMap((x) => [rod("y", x, 0, 48, 190, 66, hi)])], { on: "top", tags: "3d printing sunlu" }),
  item("filament-rack", "Filament rack, 40 spools", 1000, 300, 1800, [...[-485, 485].map((x) => box(x, 0, 0, 30, 300, 1800)), ...[120, 480, 840, 1200, 1560].flatMap((z) => [rod("x", 0, -60, z, 24, 940, under), rod("x", 0, 60, z, 24, 940, under), ...row(8, 920, (x) => rod("x", x, 0, z + 14, 200, 66, hi))])], { back: true, tags: "3d printing spool storage shelf" }),
  item("spool", "Filament spool", 200, 200, 66, [cyl(0, 0, 0, 200, 66, hi), cyl(0, 0, 65, 55, 1, dim)], { on: "top", tags: "3d printing filament pla" }),
  item("printer-enclosure", "Printer enclosure", 700, 700, 900, [...legs(700, 700, 900, 30, 0, {}), box(0, 0, 0, 640, 640, 20), box(0, 0, 880, 700, 700, 20, glass), box(0, 345, 20, 640, 10, 860, { ...glass, no2d: true }), box(0, -345, 20, 640, 10, 860, { ...glass, no2d: true })], { on: "top", tags: "3d printing cabinet", tops: [20] }),
];
