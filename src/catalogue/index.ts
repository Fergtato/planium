import type { Item, ItemDef, Plan } from "../../shared/plan.ts";
import { cnc } from "./cnc.ts";
import { energy } from "./energy.ts";
import { home } from "./home.ts";
import { homelab, retired } from "./homelab.ts";
import type { Raw } from "./kit.ts";
import { outside } from "./outside.ts";
import { printing } from "./printing.ts";
import { seating } from "./seating.ts";
import { tech } from "./tech.ts";
import { vehicles } from "./vehicles.ts";
import { workshop } from "./workshop.ts";

const GROUPED: [string, Raw[]][] = [
  ["Homelab", homelab], ["3D printing", printing], ["Workshop", workshop], ["CNC and laser", cnc], ["Tech and gaming", tech],
  ["Desks and seating", seating], ["Energy", energy], ["Vehicles", vehicles], ["Home", home], ["Outside", outside],
];
export const GROUPS = GROUPED.map(([g]) => g);
export const MINE = "My items";
export const CATALOGUE: ItemDef[] = GROUPED.flatMap(([group, items]) => items.map((i) => ({ ...i, group })));
/** `retired` is what the library no longer offers but older plans may have. */
const byId = new Map([...CATALOGUE, ...retired.map((d) => ({ ...d, group: "Homelab" }))].map((d) => [d.id, d]));

/** A library item, or one of the person's own kept in the plan. Undefined when neither has it. */
export const lookUp = (plan: Pick<Plan, "custom"> | null, id: string): ItemDef | undefined => byId.get(id) ?? plan?.custom[id];

const boxes = new Map<string, ItemDef>();
/** Never fails: an item whose definition is gone is drawn as a plain box of the size it was. */
export function defOf(plan: Pick<Plan, "custom"> | null, it: Pick<Item, "def" | "w" | "d" | "h" | "name">): ItemDef {
  const d = lookUp(plan, it.def);
  if (d) return d;
  const key = `${it.def}|${it.w}|${it.d}|${it.h}`;
  return boxes.get(key) ?? boxes.set(key, { id: it.def, name: it.name || "Unknown item", group: "", w: it.w, d: it.d, h: it.h, parts: [{ s: "box", x: 0, y: 0, z: 0, w: it.w, d: it.d, h: it.h }] }).get(key)!;
}

/** Best matches first: every word must appear, names count for more than tags. */
export function search(items: ItemDef[], text: string): ItemDef[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return items;
  return items
    .map((d) => {
      const name = d.name.toLowerCase(), rest = `${d.tags ?? ""} ${d.group}`.toLowerCase();
      let score = 0;
      for (const w of words) {
        if (name.startsWith(w)) score += 4;
        else if (name.includes(` ${w}`)) score += 3;
        else if (name.includes(w)) score += 2;
        else if (rest.includes(w)) score += 1;
        else return null;
      }
      return { d, score };
    })
    .filter((r) => r !== null)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.d);
}
