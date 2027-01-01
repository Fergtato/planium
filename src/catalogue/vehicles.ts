import type { Part } from "../../shared/plan.ts";
import { box, dim, glass, hi, item, rod, row, slab, under, type Raw } from "./kit.ts";

/*
 * Vehicles point forwards (front is +y). A body is a rounded slab up to the
 * windows with a tapered cabin on top, which draws as a car from above and
 * stands up as one in 3D.
 */
interface Car {
  w: number; l: number; h: number;
  /** Wheel diameter, tyre width, ground clearance, height of the bottom of the windows. */
  wheel: number; tyre: number; clear: number; belt: number;
  /** Axles, from the centre: front and rear. */
  axles: [number, number];
  /** Cabin's start and end, from the back, as shares of the length. */
  cabin: [number, number];
  taper?: number; bonnet?: number; boot?: number; r?: number; wide?: number;
}
const wheelsOf = (c: Car): Part[] => c.axles.flatMap((y) => [-1, 1].flatMap((i) => [
  rod("x", i * (c.w / 2 - c.tyre / 2), y, 0, c.wheel, c.tyre, { ...dim, no2d: !c.wide }), rod("x", i * (c.w / 2 - 2), y, c.wheel * 0.22, c.wheel * 0.56, 4, { ...hi, no2d: true }),
]));
function car(c: Car): Part[] {
  const bw = c.w - (c.wide ?? 0) * 2 - 2, back = -c.l / 2, y0 = back + c.l * c.cabin[0], y1 = back + c.l * c.cabin[1], mid = (y0 + y1) / 2;
  const drop = (c.belt - c.clear) * 0.22;
  return [
    slab(0, 0, c.clear, bw, c.l, c.belt - c.clear - drop, c.r ?? 260),
    // The bonnet and boot step down a little from the windows.
    slab(0, (back + 60 + y1 + 80) / 2, c.belt - drop, bw * 0.97, y1 + 80 - back - 60, drop, 200),
    ...(y1 < c.l / 2 - 300 ? [slab(0, (y1 + c.l / 2 - 90) / 2 + 40, c.belt - drop, bw * 0.86, c.l / 2 - y1 - 170, drop * 0.7, 160)] : []),
    box(0, mid, c.belt, bw * 0.93, y1 - y0, c.h - c.belt - 1, { ...glass, top: c.taper ?? 0.78 }),
    slab(0, mid, c.h - 14, bw * 0.93 * (c.taper ?? 0.78), (y1 - y0) * (c.taper ?? 0.78), 14, 60, hi),
    ...wheelsOf(c),
    ...[-1, 1].map((i) => box(i * bw * 0.36, c.l / 2 - 3, c.clear + (c.belt - c.clear) * 0.5, bw * 0.18, 6, 90, { ...hi, no2d: true })),
    ...[-1, 1].map((i) => box(i * bw * 0.38, back + 3, c.clear + (c.belt - c.clear) * 0.55, bw * 0.15, 6, 90, { ...hi, no2d: true })),
  ];
}
const vehicle = (id: string, name: string, c: Car, tags: string, extra: Part[] = [], over: Partial<Pick<Raw, "w" | "d" | "h">> & { shift?: number } = {}): Raw =>
  item(id, name, over.w ?? c.w, over.d ?? c.l, over.h ?? c.h, [...car(c), ...extra].map((p) => ({ ...p, y: p.y + (over.shift ?? 0) })), { tags: `car vehicle parking ${tags}` });

/** A van's tall body with a sloping nose. */
const van = (w: number, l: number, h: number, wheel: number, clear: number, nose: number): Part[] => [
  { s: "prism", plane: "side", x: 0, y: 0, z: clear, w: w - 2, d: l, h: h - clear, pts: [[-0.5, -0.5], [0.5, -0.5], [0.5, -0.12], [0.5 - nose * 0.45, 0.06], [0.5 - nose, 0.42], [0.5 - nose - 0.04, 0.5], [-0.49, 0.5], [-0.5, 0.46]] },
  box(0, l * (0.5 - nose * 0.72), clear + (h - clear) * 0.93, w * 0.9, l * nose * 0.46, 1, glass),
  // Where the windscreen meets the roof.
  box(0, l * (0.5 - nose - 0.045), h - 2, w * 0.92, 14, 2, hi),
  ...[l / 2 - 900, -l / 2 + 1050].flatMap((y) => [-1, 1].flatMap((i) => [rod("x", i * (w / 2 - 110), y, 0, wheel, 220, { ...dim, no2d: true }), rod("x", i * (w / 2 - 1), y, wheel * 0.25, wheel * 0.5, 2, { ...hi, no2d: true })])),
  ...[-1, 1].flatMap((i) => [box(i * (w / 2 - 1), l * (0.5 - nose * 1.15), clear + (h - clear) * 0.55, 2, l * nose * 0.6, (h - clear) * 0.26, { ...glass, no2d: true })]),
];
const camperRoof = (l: number, h: number): Part[] => [box(0, l * 0.05, h, 700, 500, 90, hi), ...[-1, 1].map((i) => box(i * 380, -l * 0.24, h, 700, 1500, 40, hi)), box(0, l * 0.24, h, 900, 700, 60, dim)];

export const vehicles: Raw[] = [
  vehicle("car-city", "City car", { w: 1650, l: 3600, h: 1480, wheel: 560, tyre: 170, clear: 170, belt: 930, axles: [1180, -1160], cabin: [0.04, 0.72] }, "small mini fiat 500"),
  vehicle("car-hatch", "Hatchback", { w: 1800, l: 4280, h: 1460, wheel: 630, tyre: 205, clear: 160, belt: 930, axles: [1290, -1340], cabin: [0.05, 0.69] }, "golf focus normal family"),
  vehicle("car-saloon", "Saloon", { w: 1830, l: 4720, h: 1440, wheel: 650, tyre: 225, clear: 150, belt: 930, axles: [1500, -1360], cabin: [0.13, 0.7], taper: 0.7 }, "sedan bmw normal"),
  vehicle("car-estate", "Estate car", { w: 1830, l: 4750, h: 1480, wheel: 650, tyre: 225, clear: 150, belt: 940, axles: [1500, -1350], cabin: [0.03, 0.7], taper: 0.84 }, "wagon touring normal family"),
  vehicle("car-ev", "Tesla Model 3", { w: 1850, l: 4720, h: 1441, wheel: 670, tyre: 235, clear: 140, belt: 900, axles: [1520, -1355], cabin: [0.08, 0.78], taper: 0.72 }, "electric saloon ev"),
  vehicle("car-suv", "SUV", { w: 1900, l: 4650, h: 1680, wheel: 720, tyre: 235, clear: 200, belt: 1080, axles: [1420, -1300], cabin: [0.03, 0.71], taper: 0.82 }, "crossover family"),
  vehicle("car-suv-large", "Large SUV", { w: 2000, l: 5000, h: 1870, wheel: 790, tyre: 275, clear: 230, belt: 1180, axles: [1540, -1420], cabin: [0.03, 0.73], taper: 0.86 }, "range rover land cruiser 4x4"),
  vehicle("car-pickup", "Pickup truck", { w: 1920, l: 5350, h: 1820, wheel: 780, tyre: 265, clear: 240, belt: 1150, axles: [1750, -1480], cabin: [0.36, 0.73], taper: 0.82 }, "ute truck hilux ranger", [box(0, -1650, 1150, 1500, 1500, 2, dim)]),
  vehicle("car-offroad", "Off-roader", { w: 1880, l: 4300, h: 1880, wheel: 800, tyre: 250, clear: 260, belt: 1180, axles: [1370, -1220], cabin: [0.03, 0.68], taper: 0.92, r: 110, wide: 40 }, "4x4 jeep defender wrangler jimny", [], { d: 4300 }),
  vehicle("car-jimny", "Suzuki Jimny", { w: 1645, l: 3480, h: 1720, wheel: 690, tyre: 195, clear: 210, belt: 1080, axles: [1140, -1110], cabin: [0.04, 0.66], taper: 0.92, r: 90, wide: 25 }, "4x4 small off-roader samurai"),
  vehicle("car-offroad-lifted", "Lifted off-roader with roof rack", { w: 2050, l: 4500, h: 2120, wheel: 940, tyre: 320, clear: 420, belt: 1400, axles: [1430, -1290], cabin: [0.05, 0.67], taper: 0.92, r: 110, wide: 110 }, "4x4 modified overland expedition jeep defender rock crawler", [
    box(0, -620, 2120, 1400, 2300, 40), ...row(6, 2200, (y) => box(0, y - 620, 2160, 1400, 50, 20, hi)), slab(0, -900, 2160, 900, 900, 220, 60, hi), box(0, 560, 2160, 1200, 60, 90, hi), rod("y", 0, -2380, 1000, 900, 260, dim), box(0, 2300, 500, 1500, 100, 260), rod("x", 0, 2320, 620, 110, 260, hi),
  ], { d: 4885, h: 2380, shift: 67.5 }),
  vehicle("car-coupe-low", "Lowered modified coupé", { w: 1900, l: 4500, h: 1230, wheel: 640, tyre: 275, clear: 75, belt: 800, axles: [1370, -1240], cabin: [0.16, 0.68], taper: 0.66, wide: 45 }, "jdm drift tuned modified sports skyline supra stance", [
    box(0, -2120, 1060, 1700, 260, 30, hi), box(-560, -2180, 760, 30, 120, 300, under), box(560, -2180, 760, 30, 120, 300, under), slab(0, 2170, 75, 1840, 160, 30, 60, hi), box(0, 1450, 770, 520, 380, 40, hi),
  ]),
  vehicle("car-sports", "Porsche 911", { w: 1900, l: 4520, h: 1290, wheel: 690, tyre: 295, clear: 110, belt: 830, axles: [1240, -1210], cabin: [0.18, 0.72], taper: 0.64 }, "sports car coupe supercar carrera"),
  vehicle("car-roadster", "Mazda MX-5", { w: 1735, l: 3915, h: 1230, wheel: 610, tyre: 205, clear: 135, belt: 820, axles: [1200, -1110], cabin: [0.27, 0.6], taper: 0.7 }, "miata convertible small roadster sports"),
  vehicle("car-classic", "Classic car", { w: 1600, l: 4100, h: 1400, wheel: 620, tyre: 165, clear: 170, belt: 900, axles: [1250, -1150], cabin: [0.14, 0.66], taper: 0.8, r: 180 }, "vintage old project"),
  vehicle("car-e30", "BMW E30", { w: 1790, l: 4417, h: 1380, wheel: 610, tyre: 195, clear: 215, belt: 915, axles: [1418, -1152], cabin: [0.18, 0.7], taper: 0.74, r: 120 }, "3 series 325i m3 coupe 1980s classic"),
  vehicle("car-land-cruiser", "Toyota Land Cruiser 80", { w: 2130, l: 4940, h: 1855, wheel: 790, tyre: 265, clear: 430, belt: 1170, axles: [1530, -1320], cabin: [0.02, 0.69], taper: 0.85, r: 130 }, "4x4 off-road 80 series suv overland"),
  vehicle("car-190e", "Mercedes 190E", { w: 1830, l: 4430, h: 1383, wheel: 610, tyre: 195, clear: 190, belt: 920, axles: [1400, -1265], cabin: [0.16, 0.7], taper: 0.74, r: 120 }, "w201 2.3 16 cosworth saloon 1980s classic"),
  vehicle("car-f40", "Ferrari F40", { w: 2060, l: 4370, h: 1124, wheel: 650, tyre: 290, clear: 120, belt: 770, axles: [1185, -1265], cabin: [0.2, 0.74], taper: 0.62 }, "supercar 1980s classic sports"),
  vehicle("car-defender", "Land Rover Defender 110", { w: 1960, l: 4600, h: 2035, wheel: 800, tyre: 235, clear: 320, belt: 1270, axles: [1630, -1164], cabin: [0.06, 0.68], taper: 0.92, r: 90 }, "4x4 off-road landy"),
  vehicle("car-golf-gti", "Volkswagen Golf GTI Mk2", { w: 1830, l: 3985, h: 1405, wheel: 590, tyre: 185, clear: 180, belt: 910, axles: [1200, -1275], cabin: [0.04, 0.7], taper: 0.78, r: 130 }, "vw hot hatch 1980s classic"),
  vehicle("car-skyline-r34", "Nissan Skyline GT-R R34", { w: 1930, l: 4600, h: 1360, wheel: 660, tyre: 245, clear: 140, belt: 890, axles: [1340, -1325], cabin: [0.16, 0.68], taper: 0.7, r: 130 }, "jdm coupe sports drift 1990s"),
  vehicle("car-hilux", "Toyota Hilux", { w: 2050, l: 5325, h: 1815, wheel: 780, tyre: 265, clear: 290, belt: 1140, axles: [1680, -1405], cabin: [0.37, 0.74], taper: 0.82 }, "4x4 pickup truck ute double cab", [box(0, -1700, 1150, 1500, 1500, 2, dim)]),
  item("van-panel", "Panel van", 1950, 5300, 1970, van(1950, 5300, 1970, 690, 200, 0.2), { tags: "car vehicle parking transit custom transporter work" }),
  item("van-large", "Large van, high roof", 2020, 5960, 2700, van(2020, 5960, 2700, 720, 220, 0.18), { tags: "car vehicle parking sprinter ducato crafter" }),
  item("campervan", "Campervan, high roof", 2020, 5960, 2790, [...van(2020, 5960, 2700, 720, 220, 0.18), ...camperRoof(5960, 2700), box(1005, -300, 1300, 10, 1000, 500, { ...glass, no2d: true })], { tags: "car vehicle parking motorhome conversion sprinter ducato crafter solar rv" }),
  item("campervan-pop", "Campervan, pop-up roof raised", 1910, 4900, 2900, [...van(1910, 4900, 1980, 680, 200, 0.22), box(0, -300, 1980, 1300, 2700, 60, hi), box(0, -300, 2040, 1240, 2600, 800, { ...glass, top: 0.96 }), box(0, -300, 2840, 1300, 2700, 60, hi)], { tags: "car vehicle parking vw california transporter t5 t6 day van" }),
  item("motorhome", "Motorhome", 2300, 6990, 2950, [box(0, -500, 350, 2298, 5990, 2600), box(0, 2700, 1400, 2200, 900, 1400, { top: 0.9 }), slab(0, 2900, 350, 2000, 1190, 1050, 200), box(0, 2560, 2000, 2000, 10, 1, under), ...[2500, -1500].flatMap((y) => [-1, 1].map((i) => rod("x", i * 1035, y, 0, 700, 230, { ...dim, no2d: true }))), box(0, -400, 2949, 700, 700, 1, hi), box(0, -2000, 2949, 1700, 1100, 1, hi)], { tags: "car vehicle parking camper rv" }),
  item("motorbike", "Motorbike", 800, 2100, 1120, [rod("x", 0, 730, 0, 640, 120, dim), rod("x", 0, -730, 0, 640, 180, dim), slab(0, 180, 700, 300, 520, 230, 100, hi), slab(0, -330, 760, 280, 640, 90, 90), box(0, 0, 250, 340, 560, 440, dim), rod("x", 0, 520, 1080, 40, 800), box(0, 600, 350, 90, 60, 760, { lean: 14 }), slab(0, 640, 820, 260, 160, 200, 50, hi), rod("y", 180, -480, 330, 100, 640, under)], { tags: "vehicle motorcycle parking" }),
  item("bicycle", "Bicycle", 620, 1750, 1080, [rod("x", 0, 540, 0, 670, 40, dim), rod("x", 0, -540, 0, 670, 40, dim), box(0, 60, 330, 35, 900, 40, hi), box(0, 60, 760, 35, 760, 40, hi), box(0, -260, 340, 35, 40, 560, under), box(0, 430, 340, 35, 40, 680, under), slab(0, -280, 940, 150, 270, 50, 60), rod("x", 0, 440, 1050, 30, 620), box(0, -874, 335, 10, 2, 10, under), box(0, 874, 335, 10, 2, 10, under)], { tags: "bike cycle mountain road" }),
  item("quad", "Quad bike", 1150, 2000, 1150, [...[620, -620].flatMap((y) => [-1, 1].map((i) => rod("x", i * 450, y, 0, 600, 250, dim))), slab(0, 640, 560, 1000, 620, 160, 120, hi), slab(0, -640, 560, 1000, 660, 160, 120, hi), slab(0, -120, 650, 340, 900, 180, 100), rod("x", 0, 330, 1110, 40, 780), box(0, 330, 700, 80, 80, 420, under), box(0, 0, 250, 420, 1100, 320, under), box(0, 985, 500, 700, 30, 60, dim), box(0, -985, 500, 700, 30, 60, dim)], { tags: "vehicle atv off-road" }),
  item("trailer", "Car trailer", 1500, 3000, 900, [box(0, -300, 480, 1240, 2400, 40), ...[-1, 1].map((i) => box(i * 605, -300, 520, 30, 2400, 380, hi)), box(0, -1485, 520, 1180, 30, 380, hi), box(0, 885, 520, 1180, 30, 380, hi), box(0, 1200, 480, 80, 600, 50), ...[-1, 1].map((i) => rod("x", i * 685, -400, 0, 560, 130, dim))], { tags: "vehicle utility towing" }),
  item("ride-mower", "Ride-on mower", 1100, 1800, 1100, [slab(0, 480, 350, 560, 820, 420, 90, hi), slab(0, -500, 350, 800, 760, 300, 100, hi), box(0, -480, 650, 460, 440, 100), box(0, -690, 750, 460, 80, 350), slab(0, 0, 100, 1100, 900, 150, 200, dim), ...[-1, 1].flatMap((i) => [rod("x", i * 390, -560, 0, 520, 220, dim), rod("x", i * 330, 600, 0, 380, 150, dim)]), rod("y", 0, 20, 760, 340, 40, under), box(0, 893, 400, 100, 14, 60, dim), box(0, -888, 400, 100, 24, 60, dim)], { tags: "vehicle garden lawn tractor" }),
  item("wheelbarrow", "Wheelbarrow", 660, 1450, 600, [box(0, 50, 300, 660, 850, 300, { ...hi, top: 0.999 }), rod("x", 0, 540, 0, 370, 90, dim), rod("y", -260, -400, 330, 40, 650), rod("y", 260, -400, 330, 40, 650), box(-240, -250, 0, 40, 40, 300, under), box(240, -250, 0, 40, 40, 300, under)], { tags: "garden tools" }),
];
