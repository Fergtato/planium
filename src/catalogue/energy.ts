import type { Part } from "../../shared/plan.ts";
import { box, cyl, dim, glass, hi, item, rod, row, slab, under, type Raw } from "./kit.ts";

/** A panel lying flat: frame, glass, and the lines between its cells. */
const cells = (w: number, d: number, z: number, t: number, o: { lean?: number; y?: number; x?: number } = {}): Part[] => [box(o.x ?? 0, o.y ?? 0, z, w, d, t, { ...hi, lean: o.lean })];
const solar = (id: string, name: string, w: number, d: number, tags = ""): Raw => item(id, name, w, d, 35, [
  ...cells(w, d, 0, 33), ...row(6, w - 40, (x) => row(2, d - 40, (y, _j, s) => box(x, y, 33, (w - 40) / 6 - 8, s - 8, 2, dim))).flat(),
], { on: "roof", tags: `solar panel pv photovoltaic energy ${tags}` });
/** Panels on a frame, tilted 30 degrees to face the front. */
const ground = (n: number): Raw => {
  const w = n * 1154, len = 1762, a = (30 * Math.PI) / 180, d = Math.round(len * Math.cos(a) + 35 * Math.sin(a)), h = Math.round(len * Math.sin(a) + 35 * Math.cos(a)) + 400;
  return item(`solar-ground-${n}`, `Ground solar array, ${n} panels`, w - 20, d, h, [
    ...row(n, w, (x) => box(x, 0, 400 + (h - 400) / 2 - 17.5, 1134, len, 35, { ...hi, lean: -30 })),
    ...row(n + 1, w * (n + 1) / n - 150, (x) => [box(x * (n / (n + 1)) * 0.97, d / 2 - 180, 0, 60, 60, 480, under), box(x * (n / (n + 1)) * 0.97, -d / 2 + 180, 0, 60, 60, h - 140, under)]).flat(),
  ], { tags: "solar panel pv photovoltaic energy ground mount garden" });
};
const wallBox = (id: string, name: string, w: number, d: number, h: number, z: number, tags: string, extra: Part[] = []): Raw => item(id, name, w, d, h, [slab(0, -2, 0, w, d - 4, h, 15, hi), box(0, d / 2 - 2, h * 0.7, w * 0.5, 4, h * 0.12, under), ...extra], { on: "wall", z, tags });

export const energy: Raw[] = [
  solar("solar-440", "Solar panel, 440 W", 1134, 1762, "residential roof"),
  solar("solar-600", "Large solar panel, 600 W", 1134, 2382, "commercial"),
  solar("solar-land", "Solar panel, sideways", 1762, 1134, "landscape roof"),
  ground(3), ground(6),
  item("solar-folding", "Folding solar panel", 1500, 610, 451, [box(0, 0, 216, 1500, 740, 20, { ...hi, lean: -36 }), ...[-600, 600].map((x) => box(x, -260, 0, 20, 20, 420, under)), box(0, 0, 0, 1200, 20, 10, dim)], { tags: "portable camping van ecoflow" }),
  wallBox("inverter", "Solar inverter", 450, 200, 550, 1300, "hybrid victron solis energy electric"),
  wallBox("charge-controller", "Charge controller", 250, 100, 190, 1500, "mppt victron solar energy"),
  wallBox("consumer-unit", "Fuse board", 420, 110, 250, 1500, "consumer unit breaker electric distribution"),
  item("powerwall-3", "Tesla Powerwall 3", 609, 193, 1105, [slab(0, 0, 0, 609, 193, 1105, 20, hi)], { on: "wall", z: 300, tags: "home battery storage energy" }),
  item("battery-rack", "Battery rack, 30 kWh", 600, 600, 1400, [box(0, 0, 0, 600, 600, 80), box(0, -5, 80, 600, 590, 1240), box(0, 0, 1320, 600, 600, 80), ...row(6, 1200, (v) => box(0, 295, 700 + v - 88, 560, 10, 176, { ...hi, no2d: true }))], { back: true, tags: "lifepo4 pylontech server rack battery storage energy off grid" }),
  wallBox("ev-charger", "Car charger", 200, 130, 360, 1100, "ev electric vehicle wallbox zappi", [cyl(0, 20, 20, 90, 1, under)]),
  item("ev-post", "Car charger on a post", 260, 220, 1400, [box(0, 0, 0, 260, 220, 30), box(0, 0, 30, 160, 100, 1370), slab(0, 70, 900, 200, 60, 360, 20, hi)], { tags: "ev electric vehicle outside" }),
  item("heat-pump", "Heat pump", 1100, 420, 850, [box(0, 0, 60, 1100, 410, 790, hi), rod("y", -200, 205, 130, 620, 10, { no2d: true }), box(-400, 0, 0, 80, 400, 60, dim), box(400, 0, 0, 80, 400, 60, dim), box(0, -207.5, 200, 200, 5, 100, dim)], { back: true, tags: "air source heating outside unit" }),
  item("aircon", "Air conditioner", 900, 220, 300, [slab(0, 0, 0, 900, 220, 300, 30, hi), box(0, 108, 20, 800, 4, 50, under)], { on: "wall", z: 2150, tags: "ac split unit cooling heating mini split" }),
  item("aircon-out", "Air conditioner, outside unit", 800, 300, 550, [box(0, 0, 40, 800, 290, 510, hi), rod("y", -110, 145, 80, 430, 10, { no2d: true }), box(-280, 0, 0, 60, 290, 40, dim), box(280, 0, 0, 60, 290, 40, dim)].map((p) => (p.s === "cyl" ? { ...p, y: 145 } : p.w === 800 ? { ...p, y: -5 } : p)), { back: true, tags: "ac condenser cooling" }),
  item("generator", "Generator", 700, 520, 600, [...[-1, 1].flatMap((i) => [rod("x", 0, i * 245, 60, 30, 640), rod("x", 0, i * 245, 570, 30, 640), box(i * 335, 0, 60, 30, 520, 30), box(i * 335, 0, 570, 30, 520, 30), box(i * 335, 245, 90, 30, 30, 480), box(i * 335, -245, 90, 30, 30, 480)]), box(0, 0, 90, 560, 400, 300, dim), box(0, 0, 390, 420, 380, 150, hi), rod("x", -335, 180, 0, 160, 30, dim), rod("x", 335, 180, 0, 160, 30, dim)], { tags: "power backup petrol honda" }),
  item("power-station", "Portable power station", 400, 240, 290, [slab(0, 0, 0, 400, 240, 250, 20, hi), box(-170, 0, 250, 40, 160, 40), box(170, 0, 250, 40, 160, 40)], { on: "top", tags: "ecoflow jackery bluetti battery camping" }),
  item("water-heater", "Hot water cylinder", 550, 550, 1500, [cyl(0, 0, 0, 550, 1500, hi), cyl(0, 0, 1499, 200, 1, dim)], { back: true, tags: "boiler tank heating plumbing" }),
  item("boiler", "Wall boiler", 440, 340, 720, [box(0, 0, 0, 440, 340, 720, hi)], { on: "wall", z: 1300, tags: "gas heating combi" }),
  item("radiator", "Radiator", 1000, 100, 600, [box(0, 0, 0, 1000, 60, 600), box(0, 0, 0, 1000, 100, 1, under), ...row(16, 980, (x) => box(x, 30, 20, 30, 40, 560, { ...hi, no2d: true }))].map((p) => (p.h === 1 ? p : p.w === 1000 ? { ...p, y: -20 } : p)), { on: "wall", z: 150, tags: "heating" }),
  item("wood-stove", "Wood stove", 550, 420, 750, [box(0, 0, 120, 550, 410, 630), box(0, 205, 260, 420, 10, 330, { ...glass, no2d: true }), ...[-1, 1].map((i) => box(i * 220, 0, 0, 60, 340, 120, dim)), cyl(0, -90, 749, 150, 1, hi)].map((p) => (p.w === 550 ? { ...p, y: -5 } : p)), { back: true, tags: "log burner fire heating" }),
];
