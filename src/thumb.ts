import type { Floor, Plan, Thumb } from "../shared/plan.ts";
import { defOf } from "./catalogue/index.ts";
import { symbol } from "./catalogue/symbol.ts";
import { hostFloor } from "./geometry/levels.ts";
import { shapes } from "./geometry/walls.ts";
import { add, bounds, rect, turn, type Pt } from "./geometry/vec.ts";

const path = (pts: Pt[]) => `M${pts.map((p) => `${Math.round(p[0])} ${Math.round(p[1])}`).join("L")}Z`;

/** Everything drawn on a floor, for fitting it to the page. */
export function extent(plan: Plan, floor: Floor): Pt[] {
  return [
    ...[...shapes(hostFloor(plan, floor)).walls.values()].flatMap((w) => w.poly), ...(floor.decks ?? []).flatMap((d) => d.pts as Pt[]), ...floor.items.flatMap((i) => rect(i.x, i.y, i.w, i.d, i.rot)),
    ...floor.stairs.flatMap((s) => rect(s.x, s.y, s.w, s.l, s.rot)), ...(floor === plan.floors[0] ? plan.areas.flatMap((a) => a.pts) : []),
    ...floor.labels.map((l): Pt => [l.x, l.y]), ...plan.roofs.filter((r) => r.floor === floor.id).flatMap((r) => rect(r.x, r.y, r.w, r.d, r.rot)),
  ];
}

/** The small line drawing on a plan's card: the ground floor. */
export function thumbOf(plan: Plan): Thumb | null {
  const f = plan.floors[0], s = shapes(f);
  const b = bounds(extent(plan, f));
  if (!b) return null;
  const size = Math.max(b[2], b[3], 2000), m = size * 0.06;
  let items = "";
  for (const i of f.items) {
    const def = defOf(plan, i);
    // Big shapes only: small ones would be mud at this size.
    for (const o of symbol(def)) {
      if (o.open || items.length > 350_000) continue;
      const pts = o.pts.map(([x, y]) => add([i.x, i.y], turn([(x * i.w) / def.w * (i.mirror ? -1 : 1), (y * i.d) / def.d], i.rot)));
      const e = bounds(pts)!;
      if (Math.max(e[2], e[3]) > size / 60) items += path(pts);
    }
  }
  return { box: [Math.round(b[0] - m), Math.round(b[1] - m), Math.round(b[2] + m * 2), Math.round(b[3] + m * 2)], walls: [...s.walls.values()].map((w) => path(w.poly)).join("") + s.joints.map(path).join(""), items };
}
