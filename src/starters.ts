import { emptyPlan, newId, type Finish, type Floor, type OpeningKind, type Plan } from "../shared/plan.ts";
import { lookUp } from "./catalogue/index.ts";
import { addItem, newItem, onFloor } from "./editor/ops.ts";
import { addRoom, addWall, clampOpenings } from "./geometry/edit.ts";
import { OPENINGS } from "./geometry/openings.ts";
import { snapItem } from "./geometry/snap.ts";
import { onSegment, type Pt } from "./geometry/vec.ts";
import { shapes, sideOf } from "./geometry/walls.ts";

/** Plans to start from. Each is built with the same tools a person has, so it can't hold anything they couldn't make. */

function door(f: Floor, p: Pt, kind: OpeningKind, o: { w?: number; h?: number; sill?: number; into?: Pt; hinge?: boolean } = {}): Floor {
  const w = [...shapes(f).walls.values()].sort((a, b) => onSegment(p, a.a, a.b).d - onSegment(p, b.a, b.b).d)[0], d = OPENINGS[kind];
  const at = Math.round(onSegment(p, w.a, w.b).k * w.len);
  return clampOpenings({ ...f, openings: [...f.openings, { id: newId(), wall: w.wall.id, kind, at, w: o.w ?? d.w, h: o.h ?? d.h, sill: o.sill ?? d.sill, ...(o.into && sideOf(w, o.into) < 0 ? { flip: true } : {}), ...(o.hinge ? { hinge: true } : {}) }] });
}
/** Puts an item down. With no turn given, its back goes to the nearest wall. */
function put(p: Plan, id: string, x: number, y: number, rot?: number): Plan {
  const def = lookUp(p, id);
  if (!def) throw new Error(`No library item ${id}`);
  const f = p.floors[0], s = rot === undefined ? snapItem(f, { x, y, rot: 0, w: def.w, d: def.d }, { tol: 400, grid: 10, back: true, mount: def.on === "wall" }) : { x, y, rot };
  return addItem(p, f.id, def, newItem(def, s.x, s.y, s.rot));
}
const name = (f: Floor, x: number, y: number, text: string, finish?: Finish): Floor => ({ ...f, rooms: [...f.rooms, { id: newId(), x, y, name: text, ...(finish ? { finish } : {}) }] });
const tall = (p: Plan, h: number) => onFloor(p, "", (f) => ({ ...f, height: h }));

function garage(): Plan {
  let p = tall(emptyPlan(), 2500);
  p = onFloor(p, "", (f) => {
    let g = addRoom(f, [0, 0], [3600, 6000], 200);
    g = door(g, [1800, 6100], "garage", { w: 2700, into: [1800, 3000] });
    g = door(g, [3700, 1000], "single", { into: [5000, 1000] });
    g = door(g, [1200, -100], "fixed");
    return name(g, 1800, 4000, "Garage");
  });
  p = put(p, "bench-2000", 1100, 380);
  p = put(p, "vice", 400, 300, 0);
  p = put(p, "tool-chest", 2600, 230);
  p = put(p, "pegboard", 1200, 50);
  p = put(p, "shelving-heavy", 300, 3400, 270);
  p = put(p, "car-hatch", 2060, 3700, 0);
  return { ...p, areas: [{ id: newId(), kind: "drive", pts: [[-200, 6200], [3800, 6200], [3800, 11200], [-200, 11200]] }] };
}

/** One floor: home on the left, workshop on the right, joined by a utility and server room. */
function homeWorkshop(): Plan {
  let p = tall(emptyPlan(), 2700);
  p = onFloor(p, "", (f) => {
    // Outside 20.6 x 9.6 m.
    let g = addRoom(f, [0, 0], [20000, 9000], 300);
    const wall = (a: Pt, b: Pt, t = 100) => { g = addWall(g, a, b, t); };
    wall([11000, -150], [11000, 9150], 200); // home | workshop
    wall([-150, 4600], [11000, 4600]);
    wall([3700, -150], [3700, 4600]);
    wall([7000, -150], [7000, 4600]);
    wall([7000, 2500], [11000, 2500]);
    wall([8000, 4600], [8000, 9150]);
    wall([16000, -150], [16000, 3600]);
    wall([16000, 3600], [20150, 3600]);
    // Doors
    g = door(g, [9400, 9150], "glazed", { into: [9400, 7000], w: 1000 });
    g = door(g, [8000, 7600], "single", { into: [7000, 7600], hinge: true });
    g = door(g, [2900, 4600], "single", { into: [2900, 3000] });
    g = door(g, [6200, 4600], "single", { into: [6200, 3000] });
    g = door(g, [8900, 4600], "single", { into: [8900, 3500] });
    g = door(g, [7000, 1300], "pocket", { hinge: true });
    g = door(g, [11000, 5800], "single", { into: [13000, 5800], w: 1000 });
    g = door(g, [16800, 3600], "single", { into: [16800, 2000] });
    g = door(g, [15500, 9150], "roller", { w: 4000, h: 2500, into: [15500, 6000] });
    g = door(g, [20150, 7600], "single", { into: [22000, 7600] });
    // Windows
    g = door(g, [1800, -150], "casement", { w: 1500 });
    g = door(g, [5300, -150], "casement", { w: 1500 });
    g = door(g, [8200, -150], "casement", { w: 700, h: 900, sill: 1200 });
    g = door(g, [-150, 6900], "sliding", { w: 3000 });
    g = door(g, [3600, 9150], "full", { w: 2800 });
    g = door(g, [13300, -150], "strip", { w: 3600 });
    g = door(g, [18200, -150], "strip", { w: 2000 });
    g = door(g, [20150, 5500], "strip", { w: 2000 });
    for (const [x, y, n, floor] of [[3900, 6900, "Living and kitchen", "wood"], [1800, 2400, "Bedroom", "carpet"], [5300, 2400, "Office", "wood"], [9000, 1200, "Bathroom", "tile"], [9700, 3600, "Utility", "tile"], [9600, 6500, "Hall", "wood"], [13500, 6000, "Workshop", "epoxy"], [18200, 1700, "Print and server room", "epoxy"]] as const) g = name(g, x, y, n, floor);
    return g;
  });
  // Bedroom
  p = put(p, "bed-king", 1400, 1130, 0);
  p = put(p, "bedside", 260, 220, 0);
  p = put(p, "bedside", 2560, 220, 0);
  p = put(p, "wardrobe-1500", 3300, 2700, 90);
  // Office
  p = put(p, "desk-stand-1800", 5300, 460, 0);
  p = put(p, "monitor-34", 5300, 200, 0);
  p = put(p, "keyboard-mouse", 5300, 560, 0);
  p = put(p, "gaming-chair", 5300, 1250, 180);
  p = put(p, "gaming-pc", 4200, 330, 0);
  p = put(p, "bookcase", 3930, 3600, 270);
  p = put(p, "tv-55", 6920, 3400, 90);
  // Bathroom and utility
  p = put(p, "shower", 10440, 460, 0);
  p = put(p, "toilet", 9450, 340, 0);
  p = put(p, "basin", 8300, 240, 0);
  p = put(p, "washer", 7360, 2860, 270);
  p = put(p, "dryer", 7360, 3480, 270);
  p = put(p, "water-heater", 10600, 2850, 0);
  p = put(p, "inverter", 10700, 3300);
  p = put(p, "powerwall-3", 10700, 4100);
  // Living and kitchen
  p = put(p, "tv-77", 1350, 4680, 0);
  p = put(p, "tv-unit", 1350, 4860, 0);
  p = put(p, "sofa-3", 1500, 7700, 180);
  p = put(p, "coffee-table", 1500, 6400, 0);
  p = put(p, "rug", 1500, 6500, 0);
  p = put(p, "fridge-american", 7480, 5120, 90);
  for (const [id, y] of [["kitchen-drawers", 5980], ["kitchen-sink", 6900]] as const) p = put(p, id, 7640, y, 90);
  p = put(p, "kitchen-island", 5850, 6100, 90);
  p = put(p, "dining-6", 5700, 8150, 0);
  p = put(p, "coat-rack", 9500, 4860, 0);
  p = put(p, "plant-large", 3700, 5100, 0);
  // Workshop
  p = put(p, "bench-drawers", 12100, 370, 0);
  p = put(p, "pegboard", 12100, 40, 0);
  p = put(p, "bench-2400", 14400, 420, 0);
  p = put(p, "vice", 13450, 320, 0);
  p = put(p, "bench-drill", 15300, 280, 0);
  p = put(p, "tool-chest-wide", 11380, 2100, 270);
  p = put(p, "timber-rack", 11360, 7600, 270);
  p = put(p, "band-saw", 11440, 4100, 270);
  p = put(p, "bench-island", 13600, 2900, 0);
  p = put(p, "cnc-1212", 19050, 4700, 90);
  p = put(p, "dust-extractor", 17500, 3950, 0);
  p = put(p, "compressor", 12500, 8700, 180);
  p = put(p, "car-offroad", 15500, 6500, 180);
  // Print and server room
  p = put(p, "full-rack-24u", 19600, 700, 0);
  p = put(p, "bench-2000", 17180, 380, 0);
  for (const [id, x] of [["bambu-p1s", 16480], ["bambu-h2d", 17030], ["prusa-core-one", 17700]] as const) p = put(p, id, x, 360, 0);
  p = put(p, "filament-rack", 16210, 2000, 270);
  p = put(p, "electronics-bench", 19620, 2700, 90);
  p = put(p, "stool", 18900, 2700, 0);
  // Outside
  p = put(p, "campervan-pop", 23300, 8500, 180);
  p = put(p, "ev-post", 21700, 11000, 90);
  p = put(p, "heat-pump", 10600, -660, 180);
  p = put(p, "shed-small", -2600, 3100, 90);
  p = put(p, "garden-table", -2400, 6900, 0);
  for (const [id, x, y] of [["tree-medium", -2600, 11600], ["tree-small", 5200, 11400], ["tree-large", -3600, -1800], ["bush", 700, 10300], ["bush", 1900, 10500]] as const) p = put(p, id, x, y, 0);
  p = {
    ...p, areas: [
      { id: newId(), kind: "gravel", pts: [[11200, 9300], [25200, 9300], [25200, 13400], [11200, 13400]] },
      { id: newId(), kind: "gravel", pts: [[20300, 5200], [25200, 5200], [25200, 9300], [20300, 9300]] },
      { id: newId(), kind: "decking", pts: [[-4000, 5000], [-300, 5000], [-300, 9300], [-4000, 9300]] },
      { id: newId(), kind: "patio", pts: [[8600, 9300], [10200, 9300], [10200, 13400], [8600, 13400]] },
    ],
    roofs: [{ id: newId(), floor: p.floors[0].id, kind: "gable", x: 10000, y: 4500, w: 9600, d: 20600, rot: 90, pitch: 22, overhang: 400 }],
  };
  for (let i = 0; i < 8; i++) p = put(p, "solar-440", 12200 + i * 1154, 7000, 0);
  return p;
}

export const STARTERS: { id: string; name: string; about: string; make: () => Plan }[] = [
  { id: "empty", name: "Empty", about: "Draw it yourself", make: emptyPlan },
  { id: "garage", name: "Single garage", about: "3.6 by 6 m, with a bench", make: garage },
  { id: "home", name: "Home and workshop", about: "One floor, 20 by 9 m", make: homeWorkshop },
];
