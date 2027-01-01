import type { Part } from "../../shared/plan.ts";
import { ball, box, cabinet, cone, cyl, dim, glass, hi, item, legs, rod, row, slab, under, type Raw } from "./kit.ts";

const T = 40;
/** Four walls round a hollow. */
const rim = (x: number, y: number, z: number, w: number, d: number, h: number, t: number): Part[] => [...[-1, 1].map((i) => box(x, y + i * (d / 2 - t / 2), z, w, t, h, under)), ...[-1, 1].map((i) => box(x + i * (w / 2 - t / 2), y, z, t, d - 2 * t, h, under))];
/** A kitchen base unit with its worktop. */
const base = (id: string, name: string, w: number, cols: number, rows: number, extra: Part[] = [], tags = ""): Raw => item(id, name, w, 620, 900, [box(0, -30, 0, w, 540, 100, under), ...cabinet(w, 600, 100, 760, cols, rows).map((p) => ({ ...p, y: p.y - 10 })), box(0, 0, 900 - T, w, 620, T), ...extra], { back: true, tops: [900], tags: `kitchen cabinet cupboard worktop ${tags}` });
const bed = (id: string, name: string, w: number, l: number, two: boolean): Raw => item(id, name, w + 60, l + 100, 1050, [
  box(0, -(l + 100) / 2 + 30, 0, w + 60, 60, 1050), box(0, 30, 80, w + 60, l + 40, 220, under), slab(0, 25, 300, w, l, 230, 60), slab(0, l * 0.16 + 25, 530, w + 40, l * 0.68, 40, 40, hi),
  ...(two ? [-1, 1].map((i) => slab(i * w * 0.24, -l / 2 + 270, 530, w * 0.42, 420, 110, 70, hi)) : [slab(0, -l / 2 + 270, 530, w * 0.72, 420, 110, 70, hi)]), ...legs(w, l, 80, 60, 40, { ...dim, no2d: true }),
], { back: true, tags: "bedroom sleep mattress" });
const chair = (id: string, name: string): Raw => item(id, name, 450, 520, 820, [slab(0, 15, 430, 450, 450, 40, 50, hi), slab(0, -240, 470, 430, 40, 350, 15), ...legs(420, 440, 430, 35, 0).map((p) => ({ ...p, y: p.y + 15 })), box(0, 250, 440, 60, 20, 20, dim)], { tags: "dining kitchen seat" });
const table = (id: string, name: string, w: number, d: number, seats: number): Raw => {
  const side = Math.floor(seats / 2) - (seats > 4 ? 1 : 0), ends = seats - side * 2;
  const c = (x: number, y: number, turn: number): Part[] => { const [s, k] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)]; return [slab(x, y, 430, 440, 440, 40, 50, { turn }), ...[[-190, -190], [190, -190], [190, 190], [-190, 190]].map(([i, j]) => box(x + i, y + j, 0, 35, 35, 430, under)), box(x + s * 200, y - k * 200, 470, 430, 40, 350, { turn })]; };
  const W = w + (ends ? 640 : 0), D = d + 640;
  return item(id, name, W, D, 820, [
    slab(0, 0, 715, w, d, 35, 40), ...legs(w, d, 715, 70, 60),
    ...row(side, w * 0.9, (x) => [...c(x, d / 2 + 100, 180), ...c(x, -d / 2 - 100, 0)]).flat(), ...(ends ? [...c(w / 2 + 100, 0, 90), ...c(-w / 2 - 100, 0, 270)] : []),
  ], { tops: [750], tags: "dining kitchen chairs eat" });
};
const wardrobe = (w: number, doors: number): Raw => item(`wardrobe-${w}`, `Wardrobe ${w}`, w, 600, 2100, cabinet(w, 600, 0, 2100, doors, 1), { back: true, tags: "bedroom storage closet cupboard" });
const plant = (id: string, name: string, dia: number, h: number, pot: number): Raw => item(id, name, dia, dia, h, [cone(0, 0, 0, pot, h * 0.28, 0.99), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const r = dia * 0.27, t = (i * Math.PI) / 4, s = dia * 0.46; return ball(Math.cos(t) * r, Math.sin(t) * r, h * (0.34 + (i % 2) * 0.12), s, s, h * 0.38, hi); }), ball(0, 0, h * 0.6, dia * 0.5, dia * 0.5, h * 0.4, hi), cyl(0, 0, h * 0.28, 20, h * 0.3, under)], { tags: "house plant green pot" });

export const home: Raw[] = [
  base("kitchen-600", "Kitchen unit 600", 600, 1, 1), base("kitchen-800", "Kitchen unit 800", 800, 2, 1), base("kitchen-drawers", "Kitchen drawers 800", 800, 1, 3),
  { ...base("kitchen-sink", "Kitchen sink unit", 1000, 2, 1, [slab(-150, 20, 899, 540, 420, 1, 60, hi), rod("y", -150, -190, 1100, 25, 200), cyl(-150, -270, 900, 30, 210)], "tap"), h: 1125 },
  { ...base("hob-oven", "Hob and oven", 600, 1, 1, [slab(0, 0, 900, 560, 500, 6, 20, dim), ...[[-130, -110, 180], [130, -110, 145], [-130, 110, 145], [130, 110, 210]].map(([x, y, r]) => cyl(x, y, 906, r, 1, hi))], "cooker stove induction"), h: 907 },
  item("kitchen-corner", "Kitchen corner unit", 900, 900, 900, [{ s: "prism", x: 0, y: 0, z: 100, w: 890, d: 890, h: 760, pts: [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.15], [0.15, 0.15], [0.15, 0.5], [-0.5, 0.5]], tone: "hi" }, { s: "prism", x: 0, y: 0, z: 860, w: 900, d: 900, h: 40, pts: [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.189], [0.189, 0.189], [0.189, 0.5], [-0.5, 0.5]] }, { s: "prism", x: -20, y: -20, z: 0, w: 800, d: 800, h: 100, pts: [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.12], [0.12, 0.12], [0.12, 0.5], [-0.5, 0.5]], no2d: true }], { back: true, tops: [900], tags: "cabinet worktop" }),
  item("kitchen-island", "Kitchen island", 2000, 1000, 920, [box(0, -60, 0, 1880, 760, 880, hi), slab(0, 0, 880, 2000, 1000, 40, 20), ...row(3, 1880, (x, _i, s) => box(x, -442, 60, s - 12, 4, 800, { ...hi, no2d: true }))], { tops: [920], tags: "worktop breakfast bar" }),
  item("kitchen-wall", "Kitchen wall unit", 800, 350, 720, cabinet(800, 350, 0, 720, 2, 1), { on: "wall", z: 1450, tags: "cabinet cupboard" }),
  item("fridge", "Fridge freezer", 600, 650, 2000, cabinet(600, 650, 0, 2000, 1, 2), { back: true, tags: "kitchen appliance" }),
  item("fridge-american", "American fridge freezer", 910, 740, 1780, cabinet(910, 740, 0, 1780, 2, 1), { back: true, tags: "kitchen appliance side by side" }),
  item("dishwasher", "Dishwasher", 600, 600, 850, cabinet(600, 600, 0, 850, 1, 1), { back: true, tops: [850], tags: "kitchen appliance" }),
  ...["Washing machine", "Tumble dryer"].map((n) => item(n === "Washing machine" ? "washer" : "dryer", n, 600, 600, 850, [box(0, -5, 0, 600, 590, 850), rod("y", 0, 295, 220, 400, 10, { ...hi, no2d: true }), box(0, 295, 730, 560, 10, 90, { ...hi, no2d: true }), cyl(0, 0, 849, 380, 1, dim)], { back: true, tops: [850], tags: "laundry utility appliance" })),
  item("utility-sink", "Utility sink", 600, 500, 1150, [box(0, 0, 600, 600, 500, 30, hi), ...rim(0, 0, 630, 600, 500, 270, 40).map((p) => ({ ...p, no2d: undefined })), ...legs(600, 500, 600, 40, 20), cyl(0, -200, 900, 30, 250), rod("y", 0, -130, 1110, 25, 160)], { back: true, tags: "laundry workshop basin tap" }),
  item("microwave", "Microwave", 500, 380, 290, [box(0, 0, 0, 500, 380, 290, hi)], { on: "top", tags: "kitchen appliance" }),
  item("coffee-machine", "Coffee machine", 300, 400, 400, [box(0, 0, 0, 300, 400, 60), box(0, -80, 60, 300, 240, 340, hi), box(0, 60, 280, 260, 200, 90), rod("y", 0, 170, 240, 60, 60)], { on: "top", tags: "kitchen espresso" }),
  table("dining-4", "Dining table for 4", 1200, 800, 4), table("dining-6", "Dining table for 6", 1800, 900, 6), table("dining-8", "Dining table for 8", 2200, 1000, 8),
  chair("dining-chair", "Dining chair"),
  bed("bed-single", "Single bed", 900, 1900, false), bed("bed-double", "Double bed", 1350, 1900, true), bed("bed-king", "King size bed", 1500, 2000, true), bed("bed-super", "Super king bed", 1800, 2000, true),
  item("bedside", "Bedside table", 450, 400, 550, cabinet(450, 400, 0, 550, 1, 2), { back: true, tops: [550], tags: "bedroom nightstand" }),
  item("chest-drawers", "Chest of drawers", 1000, 480, 900, cabinet(1000, 480, 0, 900, 2, 4), { back: true, tops: [900], tags: "bedroom storage dresser" }),
  wardrobe(1000, 2), wardrobe(1500, 3), wardrobe(2000, 4),
  item("toilet", "Toilet", 380, 660, 800, [box(0, -240, 380, 380, 180, 420), slab(0, 90, 0, 250, 460, 380, 100, under), slab(0, 90, 380, 370, 480, 45, 180, hi), box(0, -329, 400, 200, 2, 40, under)], { back: true, tags: "bathroom wc loo" }),
  item("basin", "Basin unit", 600, 460, 850, [box(0, -5, 0, 560, 430, 700), slab(0, 0, 700, 600, 460, 150, 40, hi), slab(0, 30, 849, 460, 300, 1, 100, dim)], { back: true, tags: "bathroom sink vanity" }),
  item("bath", "Bath", 1700, 750, 650, [slab(0, 0, 0, 1700, 750, 130, 40), ...rim(0, 0, 130, 1700, 750, 430, 70), slab(0, 0, 130, 1560, 610, 20, 220, { ...hi }), box(550, -338, 560, 220, 40, 90, hi)], { back: true, tags: "bathroom tub" }),
  item("shower", "Shower", 900, 900, 2035, [slab(0, 0, 0, 900, 900, 60, 20, hi), box(0, 445, 60, 900, 10, 1940, glass), box(445, 0, 60, 10, 880, 1940, glass), cyl(0, 0, 60, 90, 2, dim), rod("y", 0, -300, 2010, 25, 300), cyl(0, -160, 1995, 220, 15, hi)], { back: true, tags: "bathroom cubicle" }),
  item("shower-walkin", "Walk-in shower", 1400, 800, 2035, [slab(0, 0, 0, 1400, 800, 40, 20, hi), box(-200, 395, 40, 1000, 10, 1960, glass), box(-300, 0, 40, 60, 500, 1, dim), rod("y", -400, -250, 2010, 25, 300), cyl(-400, -110, 1995, 250, 15, hi)], { back: true, tags: "bathroom" }),
  item("towel-rail", "Towel rail", 500, 100, 1200, [box(0, -5, 0, 60, 90, 30, under), box(0, 49, 600, 440, 2, 10, under), ...[-1, 1].map((i) => cyl(i * 235, 20, 0, 30, 1200)), ...row(9, 1150, (v) => rod("x", 0, 20, 600 + v - 10, 20, 470, hi))], { on: "wall", z: 500, tags: "bathroom radiator heated" }),
  item("lamp-floor", "Floor lamp", 400, 400, 1600, [cyl(0, 0, 0, 280, 25), cyl(0, 0, 25, 25, 1275), cone(0, 0, 1300, 400, 300, 0.6, hi)], { tags: "light living room" }),
  item("lamp-desk", "Desk lamp", 200, 520, 460, [cyl(0, -160, 0, 200, 25), cyl(0, -160, 25, 20, 415), rod("y", 0, 20, 440, 20, 360), cone(0, 180, 380, 160, 80, 0.5, hi)], { on: "top", tags: "light office" }),
  item("pendant", "Pendant light", 400, 400, 700, [cyl(0, 0, 250, 10, 450, under), cone(0, 0, 0, 400, 250, 0.25, hi)], { on: "ceiling", tags: "light lamp" }),
  item("strip-light", "LED batten light", 1500, 70, 65, [box(0, 0, 0, 1500, 70, 65, hi)], { on: "ceiling", tags: "workshop garage tube lamp" }),
  item("rug", "Rug", 2400, 1700, 12, [box(0, 0, 0, 2400, 1700, 10), box(0, 0, 10, 2200, 1500, 2, dim)], { tags: "carpet living room" }),
  item("mirror", "Tall mirror", 600, 40, 1700, [box(0, 0, 0, 600, 40, 1700), box(0, 19, 25, 550, 2, 1650, { ...glass, no2d: true })], { on: "wall", z: 200, tags: "bedroom" }),
  item("skylight", "Skylight", 780, 1180, 90, [box(0, -550, 0, 780, 80, 90), box(0, 550, 0, 780, 80, 90), box(-350, 0, 0, 80, 1020, 90), box(350, 0, 0, 80, 1020, 90), box(0, 0, 50, 620, 1020, 8, glass)], { on: "roof", tags: "roof window velux rooflight daylight" }),
  plant("plant-large", "Large plant", 900, 1700, 380), plant("plant-small", "Small plant", 350, 500, 180),
  item("coat-rack", "Coat and shoe bench", 1000, 400, 1900, [box(0, 0, 430, 1000, 400, 40, hi), box(0, 0, 150, 960, 380, 20, under), box(-490, 0, 0, 20, 400, 430, under), box(490, 0, 0, 20, 400, 430, under), box(0, -190, 470, 1000, 20, 1430), ...row(5, 900, (x) => rod("y", x, -140, 1650, 25, 80, { ...hi, no2d: true }))], { back: true, tags: "hall entrance storage" }),
  item("treadmill", "Treadmill", 850, 1900, 1400, [box(0, 0, 0, 850, 1900, 160), box(0, 60, 160, 520, 1600, 4, hi), box(-370, 700, 160, 60, 100, 1150), box(370, 700, 160, 60, 100, 1150), box(0, 720, 1250, 800, 220, 150)], { tags: "gym fitness running" }),
  item("weight-bench", "Weight bench and rack", 1300, 1500, 1300, [...[-1, 1].flatMap((i) => [box(i * 550, -450, 0, 70, 600, 60), box(i * 550, -550, 60, 70, 70, 1240)]), box(0, -550, 200, 1030, 50, 60, under), slab(0, 200, 380, 300, 1100, 80, 40, hi), box(0, 200, 0, 60, 1000, 380, under), rod("x", 0, -500, 1050, 30, 1300), ...[-1, 1].map((i) => rod("x", i * 625, -500, 850, 430, 50, dim)), box(0, 749, 380, 60, 2, 40, dim)], { tags: "gym fitness squat" }),
  item("fireplace", "Fireplace", 1400, 350, 1200, [box(0, -25, 0, 1300, 300, 1130), box(0, 0, 1130, 1400, 350, 70), box(0, 126, 100, 700, 2, 650, { ...hi, no2d: true })], { back: true, tops: [1200], tags: "mantel living room" }),
  ...([["railing-glass", "Glass balustrade"], ["railing-steel", "Steel railing"], ["railing-cable", "Cable railing"], ["banister", "Wooden banister"]] as const).map(([id, name]) => item(id, `${name}, 2 m`, 2000, 80, 1100, [box(0, 0, 1040, 2000, 80, 60, hi), ...[-960, 0, 960].map((x) => box(x, 0, 0, 80, 60, 1040, under)), ...(id === "railing-glass" ? [box(0, 0, 80, 1900, 12, 940, glass)] : row(id === "railing-cable" ? 1 : 17, 1900, (x) => box(x, 0, 80, 20, 20, 960, under)))], { tags: "banister balustrade railing handrail stairs landing mezzanine spindles" })),
  item("handrail-wall", "Wall handrail, 2 m", 2000, 90, 80, [box(0, 20, 30, 2000, 50, 50, hi), ...[-800, 0, 800].map((x) => box(x, -10, 0, 40, 70, 40, under))], { on: "wall", z: 900, tags: "banister stairs rail" }),
  item("sauna-indoor", "Indoor sauna, 2 people", 1500, 1200, 1950, [box(0, 0, 0, 1500, 1200, 90), box(0, 0, 1870, 1500, 1200, 80, hi), box(0, -585, 90, 1500, 30, 1780, under), box(-735, 0, 90, 30, 1140, 1780, under), box(735, 0, 90, 30, 1140, 1780, under), box(0, 585, 90, 1440, 20, 1780, { ...glass, no2d: true }), box(0, -300, 480, 1440, 500, 50, under)], { back: true, tags: "sauna infrared spa wellness cabin" }),
];
