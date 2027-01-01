import { memo } from "react";
import type { Area, Deck, Floor, Item, ItemDef, Plan, Roof, Stair } from "../../shared/plan.ts";
import { defOf } from "../catalogue/index.ts";
import { symbol, type Outline } from "../catalogue/symbol.ts";
import { hostFloor, railRuns, stairRise, stairsInto, under } from "../geometry/levels.ts";
import { openingArt } from "../geometry/openings.ts";
import { roofLines } from "../geometry/roof.ts";
import { stairOpening, stairSteps, stairWalk } from "../geometry/stairs.ts";
import { add, area, bounds, cross, dist, inside, sub, turn, unit, type Pt } from "../geometry/vec.ts";
import { shapes } from "../geometry/walls.ts";
import { flatten, itemPoly, zOf } from "./ops.ts";

/*
 * The plan drawn in SVG, in millimetres. Lines keep their width at any zoom,
 * so moving about only changes one transform. Each piece redraws only when
 * its own data changes.
 */
const n = (v: number) => Math.round(v * 10) / 10;
export const line = (pts: Pt[]) => `M${pts.map((p) => `${n(p[0])} ${n(p[1])}`).join("L")}`;
export const loop = (pts: Pt[]) => (pts.length ? `${line(pts)}Z` : "");

/** Short open pieces are strokes; longer ones are rings. */
export const outline = (o: Outline) => (o.open && o.pts.length < 4 ? line(o.pts) : loop(o.pts));

const art = new WeakMap<ItemDef, Outline[]>();
export const symbolOf = (d: ItemDef) => art.get(d) ?? art.set(d, symbol(d)).get(d)!;

/** A symbol on its own, for library pictures. */
export const SymbolArt = memo(function SymbolArt({ def }: { def: ItemDef }) {
  const m = Math.max(def.w, def.d) * 0.06;
  return <svg className="pl-symbol" viewBox={`${-def.w / 2 - m} ${-def.d / 2 - m} ${def.w + m * 2} ${def.d + m * 2}`} aria-hidden><Outlines def={def} /></svg>;
});
const Outlines = memo(function Outlines({ def }: { def: ItemDef }) {
  return <>{symbolOf(def).map((o, i) => <path key={i} className={`pl-o${o.tone ? ` is-${o.tone}` : ""}${o.open ? " is-open" : ""}`} d={outline(o)} />)}</>;
});

const ItemView = memo(function ItemView({ item: i, def, roof, z }: { item: Item; def: ItemDef; roof?: Roof; z: number }) {
  const f = roof ? flatten(roof, i) : (p: Pt) => p;
  const x = f(turn([((i.mirror ? -1 : 1) * i.w) / def.w, 0], i.rot)), y = f(turn([0, i.d / def.d], i.rot));
  return <g className={`pl-item${i.accent ? " is-accent" : ""}${def.on === "ceiling" || z > 1900 ? " is-high" : ""}`} transform={`matrix(${x[0]} ${x[1]} ${y[0]} ${y[1]} ${i.x} ${i.y})`}><Outlines def={def} /></g>;
});

const itemOrder = (plan: Plan) => (a: Item, b: Item) => zOf(plan, a) - zOf(plan, b) || b.w * b.d - a.w * a.d;
/** Rack gear is drawn as one: the rack's top is all you'd see. */
const Items = memo(function Items({ plan, floor, roofs, on }: { plan: Plan; floor: Floor; roofs: Roof[]; on: boolean }) {
  return <>{[...floor.items].filter((i) => !!i.roof === on).sort(itemOrder(plan)).map((i) => <ItemView key={i.id} item={i} def={defOf(plan, i)} z={zOf(plan, i)} roof={i.roof ? roofs.find((r) => r.id === i.roof) : undefined} />)}</>;
}, (a, b) => a.floor.items === b.floor.items && a.plan.custom === b.plan.custom && a.roofs === b.roofs && a.on === b.on);

function hull(points: Pt[]): Pt[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (l: Pt[]) => l.reduce<Pt[]>((h, c) => { while (h.length > 1 && cross(sub(h[h.length - 1], h[h.length - 2]), sub(c, h[h.length - 2])) <= 0) h.pop(); h.push(c); return h; }, []);
  return [...half(p).slice(0, -1), ...half([...p].reverse()).slice(0, -1)];
}
/** Soft light from the top right: each step reaches further and adds a little less dark. */
const LIGHT: Pt = unit([-0.75, 1]), STEPS = 12;
const swept = (polys: { poly: Pt[]; reach: number }[], k: number) => polys.map(({ poly, reach }) => loop(hull([...poly, ...poly.map((p) => add(p, LIGHT, reach * k))]))).join("");

/** An item's own outline from above, so a round thing casts a round shadow. */
function shadeOf(i: Item, def: ItemDef): Pt[] {
  const kx = ((i.mirror ? -1 : 1) * i.w) / def.w, ky = i.d / def.d, pts = symbolOf(def).filter((o) => !o.open).flatMap((o) => o.pts);
  return hull(pts.map(([x, y]) => add([i.x, i.y], turn([x * kx, y * ky], i.rot))));
}

const Shadows = memo(function Shadows({ polys, name }: { polys: { poly: Pt[]; reach: number }[]; name: string }) {
  return <g className={`pl-shadow is-${name}`}>{Array.from({ length: STEPS }, (_, i) => <path key={i} d={swept(polys, (i + 1) / STEPS)} />)}</g>;
});

/** Faces that catch the light: the thin bright lines on the walls. */
function lit(loops: Pt[][], into: boolean): string {
  let d = "";
  for (const l of loops) {
    const s = (Math.sign(area(l)) || 1) * (into ? 1 : -1);
    l.forEach((a, i) => {
      const b = l[(i + 1) % l.length], u = unit(sub(b, a)), out: Pt = [-u[1] * s, u[0] * s];
      if (out[0] * -0.55 + out[1] * -0.8 > 0.2) d += line([a, b]);
    });
  }
  return d;
}

const Walls = memo(function Walls({ floor, shaded }: { floor: Floor; shaded: boolean }) {
  const s = shapes(floor), all = [...s.walls.values()].map((w) => loop(w.poly)).join("") + s.joints.map(loop).join("");
  return (
    <g className="pl-walls">
      {!shaded && <path className="pl-wall-line" d={all} />}
      <path className="pl-wall-fill" d={all} />
      {shaded && <path className="pl-wall-lit" d={lit(s.outer, false) + lit(s.rooms.flatMap((r) => [r.poly, ...r.holes]), true)} />}
    </g>
  );
}, (a, b) => a.shaded === b.shaded && shapes(a.floor) === shapes(b.floor));

export function OpeningArt({ floor, o }: { floor: Floor; o: Floor["openings"][number] }) {
  const w = shapes(floor).walls.get(o.wall);
  if (!w) return null;
  const a = openingArt(w, o);
  return <g className="pl-opening"><path className="pl-cut" d={loop(a.cut)} />{a.lines.map((l, i) => <path key={i} className={`${l.thin ? "is-thin" : ""}${l.dash ? " is-dash" : ""}`} d={line(l.pts)} />)}</g>;
}

export const StairArt = memo(function StairArt({ s, rise, above }: { s: Stair; rise: number; /** Seen from the floor it arrives at. */ above?: boolean }) {
  const steps = stairSteps(s, rise), walk = stairWalk(s), end = walk[walk.length - 1], u = unit(sub(end, walk[walk.length - 2])), v: Pt = [-u[1], u[0]];
  return (
    <g className={`pl-stair${above ? " is-above" : ""}`}>
      <path className="pl-stair__floor" d={loop(stairOpening(s))} />
      {!above && <path className="is-thin" d={steps.map((x) => loop(x.poly)).join("")} />}
      <path d={loop(stairOpening(s))} />
      <path d={`${line(walk)}${line([add(add(end, u, -140), v, 80), end, add(add(end, u, -140), v, -80)])}`} />
    </g>
  );
});

const RoofArt = memo(function RoofArt({ r, solid }: { r: Roof; solid: boolean }) {
  return <g className={`pl-roof${solid ? " is-solid" : ""}`}><path d={roofLines(r).map(loop).join("")} /></g>;
});

/** The line patterns outside, in millimetres. `far` leaves out what would be a blur. */
export function Patterns() {
  const p = (id: string, w: number, h: number, d: string, dots = false) => <pattern id={`pl-${id}`} width={w} height={h} patternUnits="userSpaceOnUse"><path d={d} className={dots ? "is-dots" : undefined} /></pattern>;
  const spots = (list: [number, number][]) => list.map(([x, y]) => `M${x} ${y}h.1`).join("");
  return (
    <defs className="pl-patterns">
      {p("decking", 1200, 145, "M0 0H1200")}
      {p("patio", 1200, 600, "M0 0H1200 M0 300H1200 M0 0V300 M600 0V300 M300 300V600 M900 300V600")}
      {p("gravel", 700, 700, spots([[60, 80], [260, 30], [450, 140], [620, 60], [150, 290], [360, 330], [560, 280], [40, 480], [250, 520], [470, 480], [650, 560], [130, 650], [380, 660]]), true)}
      {p("grass", 900, 900, "M100 160l30-70 M160 160l0-80 M220 160l-30-70 M560 420l30-70 M620 420l0-80 M680 420l-30-70 M200 760l30-70 M260 760l0-80 M320 760l-30-70")}
      {p("planting", 800, 800, "M200 60a140 140 0 1 0 1 0z M600 420a150 150 0 1 0 1 0z M200 160v80 M160 200h80 M600 530v80 M560 570h80")}
      {p("drive", 2400, 2400, "M0 2400L2400 0")}
    </defs>
  );
}
const AreaArt = memo(function AreaArt({ a }: { a: Area }) {
  const d = loop(a.pts);
  return <g className="pl-area"><path className="pl-area__fill" d={d} style={{ fill: `url(#pl-${a.kind})` }} /><path className="pl-area__edge" d={d} /></g>;
});

/** A hole in the floor, crossed out the way architects do. */
const HoleArt = ({ pts }: { pts: Pt[] }) => {
  const b = bounds(pts)!, c: Pt[] = [[b[0], b[1]], [b[0] + b[2], b[1]], [b[0] + b[2], b[1] + b[3]], [b[0], b[1] + b[3]]], near = c.map((q) => pts.reduce((m, p) => (dist(p, q) < dist(m, q) ? p : m)));
  return <g className="pl-hole"><path className="pl-hole__floor" d={loop(pts)} /><path d={loop(pts)} /><path className="is-thin" d={line([near[0], near[2]]) + line([near[1], near[3]])} /></g>;
};
function DeckArt({ plan, floor, d }: { plan: Plan; floor: Floor; d: Deck }) {
  return <>{d.kind === "void" ? <HoleArt pts={d.pts} /> : <path className="pl-deck" d={loop(d.pts)} />}<path className="pl-rail" d={railRuns(plan, floor, d).map(line).join("")} /></>;
}

interface Props { plan: Plan; floor: Floor; shaded: boolean; roofs: boolean }
export const Scene = memo(function Scene({ plan, floor, shaded, roofs }: Props) {
  const at = plan.floors.findIndex((f) => f.id === floor.id), below = under(plan, floor), s = shapes(floor);
  const rooms = s.rooms.map((r) => loop(r.poly) + r.holes.map(loop).join("")).join("");
  return (
    <>
      <g className={`pl-areas${at ? " is-far" : ""}`}>{plan.areas.map((a) => <AreaArt key={a.id} a={a} />)}</g>
      <path className="pl-floor" fillRule="evenodd" d={rooms} />
      {below && <path className="pl-below" d={[...shapes(below).walls.values()].map((w) => loop(w.poly)).join("")} />}
      {shaded && <Shadows name="wall" polys={[...s.walls.values()].map((w) => ({ poly: w.poly, reach: Math.min(1500, (w.wall.h ?? floor.height) * 0.42) }))} />}
      {at > 0 && s.rooms.filter((r) => r.info?.open).map((r) => <HoleArt key={r.key} pts={r.poly} />)}
      {(floor.decks ?? []).map((d) => <DeckArt key={d.id} plan={plan} floor={floor} d={d} />)}
      {/* What hangs over this level. */}
      {plan.floors.filter((g) => g.mezz && g !== floor && hostFloor(plan, g) === floor).flatMap((g) => (g.decks ?? []).filter((d) => d.kind === "deck").map((d) => <path key={d.id} className="pl-overhead" d={loop(d.pts)} />))}
      {stairsInto(plan, floor).map(({ s: x, from }) => <StairArt key={x.id} s={x} rise={stairRise(plan, from, x)} above />)}
      {floor.stairs.map((x) => <StairArt key={x.id} s={x} rise={stairRise(plan, floor, x)} />)}
      {shaded && <Shadows name="item" polys={floor.items.filter((i) => !i.roof && zOf(plan, i) < 200 && i.h > 60).map((i) => ({ poly: shadeOf(i, defOf(plan, i)), reach: Math.min(520, i.h * 0.3) }))} />}
      <Items plan={plan} floor={floor} roofs={plan.roofs} on={false} />
      <Walls floor={floor} shaded={shaded} />
      {floor.openings.map((o) => <OpeningArt key={o.id} floor={floor} o={o} />)}
      {plan.roofs.filter((r) => r.floor === floor.id).map((r) => <RoofArt key={r.id} r={r} solid={roofs} />)}
      {roofs && <Items plan={plan} floor={floor} roofs={plan.roofs} on />}
    </>
  );
});

/** How far an item's sides are from the walls and big things around it. */
export function clearances(plan: Plan, f: Floor, i: Item): { a: Pt; b: Pt; len: number }[] {
  const faces: [Pt, Pt][] = [...shapes(f).walls.values()].flatMap((w) => [w.left, w.right]);
  const own = itemPoly(plan, i);
  return ([[0, -1, i.d], [1, 0, i.w], [0, 1, i.d], [-1, 0, i.w]] as const).flatMap(([x, y, size]) => {
    const u = turn([x, y], i.rot), a = add([i.x, i.y], u, size / 2);
    let best = 12_000;
    for (const [p, q] of faces) {
      const e = sub(q, p), den = cross(u, e);
      if (Math.abs(den) < 1e-6) continue;
      const w = sub(p, a), t = cross(w, e) / den, k = cross(w, u) / den;
      if (t > -1 && t < best && k >= 0 && k <= 1) best = t;
    }
    return best < 12_000 && best > 20 && !inside(add(a, u, 5), own) ? [{ a, b: add(a, u, best), len: best }] : [];
  });
}
