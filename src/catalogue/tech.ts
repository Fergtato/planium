import type { Part } from "../../shared/plan.ts";
import { box, cone, cyl, dim, glass, hi, item, rod, row, slab, under, type Raw } from "./kit.ts";

/** A flat panel's outside size from its diagonal in inches. */
const panel = (inch: number, ratio: number, bezel: number) => { const d = inch * 25.4, h = d / Math.hypot(ratio, 1); return { w: Math.round(h * ratio + bezel * 2), h: Math.round(h + bezel * 2) }; };
const monitor = (id: string, name: string, inch: number, ratio: number, tags: string): Raw => {
  const p = panel(inch, ratio, 8), z = 130, d = 230;
  return item(id, name, p.w, d, z + p.h, [slab(0, 20, 0, 260, 190, 12, 20), box(0, -20, 12, 50, 40, z + p.h * 0.5, under), box(0, 10, z, p.w, 45, p.h), box(0, 33, z + 8, p.w - 16, 2, p.h - 16, { ...hi, no2d: true }), box(0, -65, z + p.h * 0.4, 100, 100, 100, under), box(0, -114.5, 0, 60, 1, 12, dim)], { on: "top", tags: `screen display ${tags}` });
};
const tv = (inch: number): Raw => {
  const p = panel(inch, 16 / 9, 6);
  return item(`tv-${inch}`, `TV ${inch} inch, on the wall`, p.w, 60, p.h, [box(0, 5, 0, p.w, 50, p.h), box(0, -25, p.h * 0.3, 400, 10, p.h * 0.4, under), box(0, 29, 6, p.w - 12, 2, p.h - 12, { ...hi, no2d: true })], { on: "wall", z: Math.max(500, Math.round(1150 - p.h / 2)), tags: "television screen oled lounge" });
};
const tower = (id: string, name: string, w: number, d: number, h: number, tags: string): Raw => item(id, name, w, d, h, [
  box(0, 0, 0, w, d, h), box(w / 2 - 1, 0, 20, 2, d - 40, h - 40, { ...glass, no2d: true }), ...row(3, h - 60, (v) => rod("y", 0, d / 2 - 2, h / 2 + v - 60, 120, 4, { ...hi, no2d: true })), box(0, -20, h - 1, w - 60, d - 160, 1, hi),
], { tags: `computer desktop ${tags}`, back: true });
const speaker = (id: string, name: string, w: number, d: number, h: number, n: number, top: boolean): Raw => item(id, name, w, d, h, [box(0, -5, 0, w, d - 10, h), ...row(n, h * 0.85, (v, _i, s) => rod("y", 0, d / 2 - 5, h / 2 + v - Math.min(s, w) * 0.4, Math.min(s, w) * 0.8, 10, { ...hi, no2d: true }))], { ...(top ? { on: "top" as const } : { back: true }), tags: "audio hifi sound" });

export const tech: Raw[] = [
  tower("gaming-pc", "Gaming PC", 230, 480, 480, "gaming rgb mid tower"),
  tower("gaming-pc-full", "Gaming PC, full tower", 250, 600, 590, "gaming workstation water cooled"),
  tower("pc-itx", "Small gaming PC", 180, 340, 290, "itx sff gaming"),
  item("laptop", "Laptop", 355, 250, 240, [slab(0, 5, 0, 355, 240, 16, 12), box(0, 20, 16, 300, 100, 1, dim), box(0, -115, 15, 355, 20, 225, hi)], { on: "top", tags: "computer macbook notebook" }),
  monitor("monitor-24", "Monitor 24 inch", 24, 16 / 9, "1080p"),
  monitor("monitor-27", "Monitor 27 inch", 27, 16 / 9, "1440p gaming"),
  monitor("monitor-32", "Monitor 32 inch", 32, 16 / 9, "4k"),
  monitor("monitor-34", "Ultrawide monitor 34 inch", 34, 21 / 9, "gaming ultrawide"),
  monitor("monitor-49", "Super ultrawide monitor 49 inch", 49, 32 / 9, "gaming ultrawide odyssey"),
  item("keyboard-mouse", "Keyboard and mouse", 620, 160, 40, [slab(-90, 0, 0, 440, 140, 30, 10), box(-90, 0, 29, 410, 110, 4, hi), slab(240, 10, 0, 66, 115, 40, 30), box(0, 0, 0, 620, 160, 2, dim)], { on: "top", tags: "peripherals gaming" }),
  ...[43, 55, 65, 77, 85, 98].map(tv),
  item("tv-unit", "TV unit", 1800, 400, 450, [box(0, -5, 60, 1800, 390, 390, hi), ...row(3, 1800, (x, _i, s) => box(x, 195, 70, s - 12, 10, 370, { ...hi, no2d: true })), box(0, 0, 0, 1600, 300, 60, dim)], { back: true, tops: [450], tags: "media stand lounge" }),
  item("projector", "Projector", 400, 330, 130, [slab(0, -5, 10, 400, 320, 110, 30), rod("y", 90, 155, 30, 80, 20, hi), box(0, 0, 0, 200, 200, 10, dim), box(0, 0, 120, 60, 60, 10, dim)], { on: "ceiling", tags: "home cinema" }),
  item("projector-screen", "Projector screen, 120 inch", 2760, 90, 1700, [box(0, 0, 1600, 2760, 90, 100), box(0, 0, 0, 2660, 6, 1600, { ...hi, no2d: true })], { on: "wall", z: 700, tags: "home cinema" }),
  item("ps5-slim", "PlayStation 5 Slim", 96, 216, 358, [slab(0, 0, 0, 60, 206, 350, 10), slab(-38, 0, 0, 20, 216, 358, 8, hi), slab(38, 0, 0, 20, 216, 358, 8, hi)], { on: "top", tags: "console gaming sony ps5" }),
  item("xbox-x", "Xbox Series X", 151, 151, 301, [box(0, 0, 0, 151, 151, 301), cyl(0, 0, 300, 130, 1, hi)], { on: "top", tags: "console gaming microsoft" }),
  item("sim-rig", "Racing simulator", 700, 1500, 1200, [box(-270, 0, 60, 60, 1500, 80), box(270, 0, 60, 60, 1500, 80), ...[-650, 0, 650].map((y) => box(0, y, 60, 480, 60, 60)), box(0, -330, 160, 460, 500, 130, hi), box(0, -585, 200, 480, 140, 800, { ...hi, lean: 14 }), box(-270, 300, 140, 50, 50, 560, under), box(270, 300, 140, 50, 50, 560, under), box(0, 300, 700, 600, 60, 60), rod("y", 0, 190, 680, 300, 50), box(0, 330, 720, 160, 220, 140), box(0, 640, 120, 360, 60, 220), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => cyl(i * 300, j * 700, 0, 60, 60, dim)), box(330, 60, 600, 40, 120, 220), box(-335, 0, 60, 30, 100, 40, dim), box(0, 420, 800, 60, 60, 400, under)], { tags: "gaming wheel racing seat cockpit" }),
  item("sim-triples", "Triple monitors on a stand", 1750, 750, 1300, [box(0, -100, 700, 720, 50, 420, hi), box(-560, 90, 700, 720, 50, 420, { ...hi, turn: -45 }), box(560, 90, 700, 720, 50, 420, { ...hi, turn: 45 }), box(0, -170, 600, 1300, 50, 50, dim), box(-400, -170, 0, 60, 60, 1300), box(400, -170, 0, 60, 60, 1300), box(-400, 0, 0, 60, 750, 50, dim), box(400, 0, 0, 60, 750, 50, dim), box(-874.5, 280, 850, 1, 40, 40, under), box(874.5, 280, 850, 1, 40, 40, under)], { tags: "gaming screens sim racing" }),
  item("arcade", "Arcade cabinet", 650, 800, 1750, [{ s: "prism", plane: "side", x: 0, y: 0, z: 0, w: 650, d: 800, h: 1750, pts: [[-0.5, -0.5], [0.35, -0.5], [0.35, 0], [0.5, 0.05], [0.5, 0.1], [0.12, 0.17], [-0.02, 0.36], [0.3, 0.4], [0.3, 0.5], [-0.5, 0.5]], tone: "hi" }], { back: true, tags: "gaming retro machine" }),
  item("vr-headset", "VR headset", 190, 280, 110, [slab(0, 80, 0, 190, 120, 110, 40, hi), slab(0, -60, 20, 170, 160, 60, 70)], { on: "top", tags: "quest gaming virtual reality" }),
  speaker("speaker-floor", "Floor speaker", 220, 330, 1050, 4, false),
  speaker("speaker-shelf", "Bookshelf speaker", 180, 260, 320, 2, true),
  speaker("subwoofer", "Subwoofer", 380, 400, 400, 1, false),
  item("soundbar", "Soundbar", 1100, 110, 65, [slab(0, 0, 0, 1100, 110, 65, 20, hi)], { on: "top", tags: "audio tv" }),
  item("av-receiver", "AV receiver", 435, 370, 165, [box(0, -5, 10, 435, 360, 155), rod("y", -160, 180, 60, 60, 10, hi), rod("y", 160, 180, 60, 60, 10, hi), box(0, 0, 0, 380, 300, 10, dim), box(0, 180, 90, 200, 10, 40, under)], { on: "top", tags: "amplifier hifi audio" }),
  item("turntable", "Turntable", 450, 350, 140, [box(0, 0, 0, 450, 350, 100), cyl(-50, 0, 100, 300, 20, hi), cyl(-50, 0, 120, 100, 2, dim), box(175, 20, 120, 12, 220, 20, { turn: 12 })], { on: "top", tags: "record player vinyl hifi" }),
  item("office-printer", "Office printer", 420, 400, 340, [slab(0, 0, 0, 420, 400, 300, 20), box(0, -40, 300, 380, 280, 40, hi), box(0, 199, 80, 300, 2, 60, under)], { on: "top", tags: "laser inkjet scanner" }),
  item("camera-tripod", "Camera on a tripod", 706, 800, 1600, [...[90, 210, 330].map((t) => box(0, 0, 0, 800, 25, 25, { turn: t })), cyl(0, 0, 25, 40, 1395), box(0, 0, 1420, 150, 100, 120, hi), rod("y", 0, 100, 1440, 80, 100, hi), cone(0, 0, 1540, 60, 60, 0.5, dim)], { tags: "photo video studio" }),
  item("e-scooter", "Electric scooter", 480, 1150, 1180, [box(0, 40, 130, 170, 700, 60, hi), rod("x", 0, 460, 0, 230, 50, dim), rod("x", 0, -460, 0, 230, 50, dim), box(0, 430, 190, 45, 45, 960, { lean: 4 }), rod("x", 0, 400, 1140, 40, 480)], { tags: "ride e-scooter" }),
];
