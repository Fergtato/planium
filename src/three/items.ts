import { Group, LineSegments, Matrix4, Mesh, type BufferGeometry, type Material } from "three";
import type { Floor, Item, ItemDef, Plan } from "../../shared/plan.ts";
import { MODELS } from "../catalogue/models.ts";
import { isTree, itemGeometry, itemMatrix, type Palette } from "./geo.ts";
import type { Mats } from "./looks.ts";
import { coming, dressModel, modelOf, resized, type Dressed, type Look, type Model } from "./model.ts";
import { moveMatrix } from "./moving.ts";
import { cover } from "./real.ts";

/** Something that opens: a key for it, and whether it is open. Keys are an item's id and its part, or a door's id. */
export const partKey = (item: string, group: number) => `${item}#${group}`;
export type Openness = (key: string) => number;

/** One item's geometry, from its model or, for one made with AI, its simple shapes. */
interface Kit { dress: Dressed; /** Its own size, so nothing is stretched. */ sized: boolean; tree: boolean; used: number }

/**
 * Makes the 3D things for items and keeps their geometry, which every item of
 * the same kind, size and colour shares.
 */
export class Items {
  private kits = new Map<string, Kit>();
  private ids = new WeakMap<ItemDef, number>();
  private next = 0;
  private born = performance.now();
  private m!: Mats; private p!: Palette; private look: Look = "flat";
  private arrived: (id: string) => void;
  constructor(arrived: (id: string) => void) { this.arrived = arrived; }

  dress(look: Look, m: Mats, p: Palette): void { this.look = look; this.m = m; this.p = p; this.drop(); }
  drop(): void { for (const k of this.kits.values()) k.dress.dispose(); this.kits.clear(); }

  /** The geometry, or null while its model is on its way in the first moments, when a blocky stand-in would only flash by. */
  kit(def: ItemDef, i: Pick<Item, "w" | "d" | "h" | "accent">): Kit | null {
    let n = this.ids.get(def);
    if (n === undefined) this.ids.set(def, (n = this.next++));
    const model = MODELS[def.id] ? modelOf(def, () => this.arrived(def.id)) : null;
    if (!model && coming(def.id) && performance.now() - this.born < 2500) return null;
    const keep = !!model?.keep && (i.w !== def.w || i.d !== def.d || i.h !== def.h), key = `${n}${model ? "m" : "p"}${i.accent ? "a" : ""}${keep ? `:${i.w}x${i.d}x${i.h}` : ""}`;
    let k = this.kits.get(key);
    if (!k) {
      this.tidy();
      k = { dress: model ? dressModel(keep ? resized(model as Model, i.w, i.d, i.h) : model, this.look, this.p, !!i.accent) : this.plain(def, !!i.accent), sized: keep, tree: !model && isTree(def), used: 0 };
      this.kits.set(key, k);
    }
    k.used = performance.now();
    return k;
  }
  /** Dragging a size makes a new shape at every step; the old ones go after a while. */
  private tidy(): void {
    const sized = [...this.kits].filter(([, k]) => k.sized);
    if (sized.length < 400) return;
    for (const [key, k] of sized.sort((a, b) => a[1].used - b[1].used).slice(0, 200)) { k.dress.dispose(); this.kits.delete(key); }
  }
  private plain(def: ItemDef, accent: boolean): Dressed {
    const g = itemGeometry(def, this.p, accent, this.look !== "flat"), real = this.look === "real";
    if (real) for (const x of [g.body, g.glass]) if (x) cover(x, x === g.glass ? "glass" : "light", x === g.body);
    return { whole: { body: g.body, glass: g.glass, lines: real ? null : g.lines }, moves: [], parts: () => [], groupAt: () => -1, outline: () => g.lines, still: () => g.lines, dispose: () => { g.body?.dispose(); g.glass?.dispose(); g.lines.dispose(); } };
  }

  matrix(plan: Plan, f: Floor, i: Item, def: ItemDef): Matrix4 {
    // One that keeps its edges is already the right size.
    return itemMatrix(plan, f, i, this.kit(def, i)?.sized ? { ...def, w: i.w, d: i.d, h: i.h } : def);
  }
  node(plan: Plan, f: Floor, i: Item, def: ItemDef, open: Openness): Group {
    const node = new Group(), kit = this.kit(def, i);
    node.matrixAutoUpdate = false;
    node.matrix.copy(this.matrix(plan, f, i, def));
    node.userData = { sel: { kind: "item", id: i.id }, shared: true, kit, item: i.id };
    this.pose(node, open);
    return node;
  }
  /** Shows an item with its doors and drawers where they are now. */
  pose(node: Group, open: Openness): void {
    const kit = node.userData.kit as Kit | null, id = node.userData.item as string;
    if (!kit) return;
    const loose = kit.dress.moves.some((m) => open(partKey(id, m.group)) > 0);
    if (!node.children.length || loose !== !!node.userData.loose) {
      node.clear();
      node.userData.loose = loose;
      if (!loose) node.add(...this.draw(kit.dress.whole, kit.tree));
      else for (const part of kit.dress.parts()) {
        const g = new Group();
        g.userData = { group: part.group, move: part.move };
        g.matrixAutoUpdate = false;
        const drawn = this.draw(part, false);
        if (drawn.length) g.add(...drawn);
        node.add(g);
      }
    }
    if (loose) for (const g of node.children) if (g.userData.move) { moveMatrix(g.userData.move, open(partKey(id, g.userData.group)), g.matrix); g.matrixWorldNeedsUpdate = true; }
  }
  private draw(g: { body: BufferGeometry | null; glass: BufferGeometry | null; lines: BufferGeometry | null }, tree: boolean) {
    const out: (Mesh | LineSegments)[] = [], add = (geo: BufferGeometry, mat: Material) => { const m = new Mesh(geo, mat); out.push(m); return m; };
    if (g.body) { const m = add(g.body, tree && this.look !== "real" ? this.m.unseen : this.m.face); m.castShadow = m.receiveShadow = true; }
    if (g.lines) out.push(new LineSegments(g.lines, this.m.line));
    if (g.glass) { const m = add(g.glass, this.m.glass); m.renderOrder = 2; m.userData.glass = true; }
    return out;
  }
  /** Which moving part of an item was hit, if it was one. */
  partAt(node: Group, mesh: Mesh, triangle: number): number | null {
    const kit = node.userData.kit as Kit | null;
    if (!kit) return null;
    const g = node.userData.loose ? ((mesh.parent?.userData.group as number | undefined) ?? -1) : kit.dress.groupAt(!!mesh.userData.glass, triangle);
    return kit.dress.moves.some((m) => m.group === g) ? g : null;
  }
}
