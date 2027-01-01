import {
  AmbientLight, BufferGeometry, DirectionalLight, Float32BufferAttribute, Group, HemisphereLight, InstancedBufferAttribute, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshLambertMaterial, PCFShadowMap, PerspectiveCamera, Plane, PlaneGeometry, Raycaster, Scene, ShadowMaterial, Vector2, Vector3, WebGLRenderer, DoubleSide, Color, SphereGeometry, type Material, type Object3D,
} from "three";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { LineSegments2 } from "three/addons/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/addons/lines/LineSegmentsGeometry.js";
import { floorBase, SLAB, type Floor, type Item, type ItemDef, type Plan } from "../../shared/plan.ts";
import { defOf } from "../catalogue/index.ts";
import { corners, openingSolid, raise, roofSolid, slabSolid, stairSolid, wallSolid } from "../geometry/build.ts";
import { openingArt } from "../geometry/openings.ts";
import type { V3 } from "../geometry/solid.ts";
import { stairOpening, stairSteps } from "../geometry/stairs.ts";
import { add, area, bounds, clamp, dist, dot, inside, rect, sub, type Pt } from "../geometry/vec.ts";
import { along, shapes, type Shapes } from "../geometry/walls.ts";
import type { Sel } from "../editor/ops.ts";
import type { EditorState } from "../editor/store.ts";
import { extent } from "../thumb.ts";
import { aim, back, between, distFor, NARROW, sizeOf, tidy, type Pose } from "./camera.ts";
import { hatch, isTree, itemGeometry, itemMatrix, M, Pile, plate, type ItemGeo, type Palette } from "./geo.ts";
import { readPalette } from "./palette.ts";
import { softFat, softThin } from "./soft.ts";

export interface Picked { sel: Sel | null; floor: string; /** Plan position and height, in millimetres. */ at: Pt; z: number }
interface WallView { id: string; group: Group; fit: Group; mid: Pt; out: Pt | null; inner: boolean; n: Pt; h: number; k: number; ends: { corner: string; cap: Group }[] }
interface FloorView {
  group: Group; shell: Group; stairs: Group; items: Group; roof: Group; walls: WallView[]; joints: { mesh: Group; by: string[] }[];
  seen: Map<string, { i: Item; def: ItemDef; node: Group; roofs: Plan["roofs"] | null }>; src: Floor | null; shapes: Shapes | null; below: Floor | null; roofs: Plan["roofs"] | null; y: number; on: boolean;
}
type View = Pick<EditorState, "plan" | "floor" | "sel" | "hover" | "draft" | "levels" | "lift" | "walls" | "camera">;

const LOW = 90, EYE = 1.62, REACH = 180;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * The plan in 3D. It draws only when something changes: a new plan, a moving
 * camera, or a wall on its way up or down.
 */
export class World {
  readonly cam = new PerspectiveCamera(35, 1, 0.1, 500);
  pose: Pose = { x: 0, y: 0, z: 0, az: 0, el: 90, fov: NARROW, dist: 200 };
  private goal: Pose = this.pose;
  private sweep: { from: Pose; to: Pose; t0: number; ms: number; done?: () => void } | null = null;
  private gl: WebGLRenderer;
  private scene = new Scene();
  private floors = new Map<string, FloorView>();
  private ground = new Group();
  private marks = new Group();
  private ghost = new Group();
  private sun = new DirectionalLight(0xffffff, 2.6);
  private p!: Palette;
  private mats!: { face: Material; glass: Material; line: Material; thick: LineMaterial; pick: LineMaterial; hover: LineMaterial; soft: Material; unseen: Material; over: Material; ghost: LineMaterial };
  private geos = new Map<ItemDef, [ItemGeo?, ItemGeo?]>();
  private state: View | null = null;
  private shaded = false;
  private raf = 0; private last = 0; private w = 1; private h = 1; private dead = false;
  private keys = new Set<string>();
  /** Called after each picture, to move the labels. */
  onFrame: () => void = () => undefined;
  onRest: () => void = () => undefined;

  private box: HTMLElement;
  constructor(box: HTMLElement, canvas: HTMLCanvasElement) {
    this.box = box;
    this.gl = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.gl.shadowMap.type = PCFShadowMap;
    this.gl.shadowMap.autoUpdate = false;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.sun.shadow.radius = 4;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.ground, this.marks, this.ghost, this.sun, this.sun.target, new HemisphereLight(0xffffff, 0x777777, 1.5), new AmbientLight(0xffffff, 0.35));
    canvas.addEventListener("webglcontextrestored", () => { this.gl.shadowMap.needsUpdate = true; this.wake(); });
  }

  /* ------------------------------------------------------------------- look */

  /** Colours and materials, from the theme. Everything is made again with them. */
  dress(shaded: boolean): void {
    this.shaded = shaded;
    this.p = readPalette(this.box, shaded);
    if (this.mats) Object.values(this.mats).forEach((m) => m.dispose());
    const back_ = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }, fat = (color: Color, linewidth: number) => new LineMaterial({ color: color.getHex(), linewidth, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    this.mats = {
      face: shaded ? new MeshLambertMaterial({ vertexColors: true, ...back_ }) : new MeshBasicMaterial({ vertexColors: true, ...back_ }),
      glass: new MeshBasicMaterial({ color: this.p.glass, transparent: true, opacity: 0.07, depthWrite: false, side: DoubleSide }), line: softThin(new LineBasicMaterial({ vertexColors: true })),
      thick: fat(this.p.wallLine, shaded ? 1.4 : 2.2), pick: softFat(fat(this.p.accent, 2.4)), hover: softFat(fat(this.p.ink, 1.6)), soft: new MeshBasicMaterial({ color: this.p.accent, transparent: true, opacity: 0.14, depthWrite: false, side: DoubleSide }),
      // What's selected shows faintly through a wall in front of it.
      over: new LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true }),
      ghost: softFat(new LineMaterial({ color: this.p.accent, linewidth: 1, depthTest: false, transparent: true, opacity: 0.35 })),
      // Leaves only cast a shadow and can be clicked; what's drawn is the branches.
      unseen: new MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
    };
    this.gl.shadowMap.enabled = shaded;
    // Black shadows suit a dark page. On a light one they'd be the loudest thing there.
    this.sun.shadow.intensity = this.p.back.getHSL({ h: 0, s: 0, l: 0 }).l > 0.5 ? 0.4 : 1;
    this.gl.setClearColor(this.p.back);
    this.drop();
    this.geos.clear();
    for (const f of this.floors.values()) { wipe(f.group); this.scene.remove(f.group); }
    this.floors.clear();
    const s = this.state;
    this.state = null;
    if (s) this.sync(s);
  }
  resize(w: number, h: number): void {
    this.w = Math.max(1, w); this.h = Math.max(1, h);
    this.gl.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.gl.setSize(this.w, this.h, false);
    this.wake();
  }

  /* --------------------------------------------------------------- the plan */

  sync(s: View): void {
    const old = this.state;
    this.state = s;
    if (!this.mats) return;
    const plan = s.plan;
    if (old?.plan !== plan) {
      for (const [id, f] of this.floors) if (!plan.floors.some((x) => x.id === id)) { wipe(f.group); this.scene.remove(f.group); this.floors.delete(id); }
      plan.floors.forEach((f, n) => this.floor(plan, f, n ? plan.floors[n - 1] : null));
      if (old?.plan.areas !== plan.areas || old?.plan.floors[0] === undefined) this.outside(plan);
      this.light(plan);
      this.gl.shadowMap.needsUpdate = true;
    }
    if (old?.levels !== s.levels || old?.floor !== s.floor || old?.camera !== s.camera || old?.plan !== plan) this.gl.shadowMap.needsUpdate = true;
    if (old?.sel !== s.sel || old?.hover !== s.hover || old?.plan !== plan || old?.floor !== s.floor) this.mark();
    if (old?.draft !== s.draft || old?.floor !== s.floor) this.drawGhost();
    this.wake();
  }

  private floor(plan: Plan, f: Floor, below: Floor | null): void {
    let v = this.floors.get(f.id);
    if (!v) {
      v = { group: new Group(), shell: new Group(), stairs: new Group(), items: new Group(), roof: new Group(), walls: [], joints: [], seen: new Map(), src: null, shapes: null, below: null, roofs: null, y: floorBase(plan, f.id) * M, on: false };
      v.group.add(v.shell, v.stairs, v.items, v.roof);
      this.scene.add(v.group);
      this.floors.set(f.id, v);
    }
    const s = shapes(f), was = v.src;
    if (v.shapes !== s || was?.openings !== f.openings || was?.height !== f.height || v.below?.stairs !== below?.stairs) this.shell(v, f, s, below);
    if (was?.stairs !== f.stairs || was?.height !== f.height) {
      wipe(v.stairs);
      for (const x of f.stairs) v.stairs.add(this.solid(new Pile().faces(stairSolid(x, f.height + SLAB).faces, this.p.face).lines(stairSolid(x, f.height + SLAB).edges, this.p.line), { kind: "stair", id: x.id }));
    }
    if (v.roofs !== plan.roofs || was?.height !== f.height) {
      wipe(v.roof);
      for (const r of plan.roofs) if (r.floor === f.id) {
        const { cover, ends } = roofSolid(r), g = this.solid(new Pile().faces(cover.faces, this.p.face).lines(cover.edges, this.p.wallLine).faces(ends.faces, this.p.wall).lines(ends.edges, this.p.line), { kind: "roof", id: r.id });
        g.position.y = f.height * M;
        v.roof.add(g);
      }
    }
    // Items: only the ones that changed are placed again.
    const keep = new Set<string>();
    for (const i of f.items) {
      keep.add(i.id);
      const def = defOf(plan, i), x = v.seen.get(i.id), roofs = i.roof ? plan.roofs : null;
      if (x && x.i === i && x.def === def && x.roofs === roofs && was?.height === f.height) continue;
      if (x) x.node.removeFromParent();
      const node = this.item(plan, f, i, def);
      (i.roof ? v.roof : v.items).add(node);
      v.seen.set(i.id, { i, def, node, roofs });
    }
    for (const [id, x] of v.seen) if (!keep.has(id)) { x.node.removeFromParent(); v.seen.delete(id); }
    // Wiping the roof took what lay on it too.
    for (const x of v.seen.values()) if (x.i.roof && x.node.parent !== v.roof) v.roof.add(x.node);
    Object.assign(v, { src: f, shapes: s, below, roofs: plan.roofs });
  }

  private geo(def: ItemDef, accent = false): ItemGeo {
    const both = this.geos.get(def) ?? [];
    this.geos.set(def, both);
    return (both[accent ? 1 : 0] ??= itemGeometry(def, this.p, accent, this.shaded));
  }
  private drop(): void { this.geos.forEach((both) => both.forEach((g) => { g?.body?.dispose(); g?.glass?.dispose(); g?.lines.dispose(); })); }
  private item(plan: Plan, f: Floor, i: Item, def: ItemDef): Group {
    const g = this.geo(def, i.accent), node = new Group();
    if (g.body) { const m = new Mesh(g.body, isTree(def) ? this.mats.unseen : this.mats.face); m.castShadow = m.receiveShadow = true; node.add(m); }
    node.add(new LineSegments(g.lines, this.mats.line));
    if (g.glass) { const m = new Mesh(g.glass, this.mats.glass); m.renderOrder = 2; node.add(m); }
    node.matrixAutoUpdate = false;
    node.matrix.copy(itemMatrix(plan, f, i, def));
    node.userData = { sel: { kind: "item", id: i.id } satisfies Sel, shared: true };
    return node;
  }
  private solid(pile: Pile, sel?: Sel, shadow = true): Group {
    const node = new Group();
    if (pile.hasFaces) { const m = new Mesh(pile.mesh(), this.mats.face); m.castShadow = m.receiveShadow = shadow; node.add(m); }
    if (pile.hasLines) node.add(new LineSegments(pile.line(), this.mats.line));
    if (sel) node.userData.sel = sel;
    return node;
  }

  private shell(v: FloorView, f: Floor, s: Shapes, below: Floor | null): void {
    const heights = new Map(v.walls.map((w) => [w.id, w.k])), turns = corners(f), p = this.p, H = f.height;
    wipe(v.shell);
    v.walls = []; v.joints = [];
    const slab = new Pile();
    for (const { outline, holes } of slabSolid(f, below ?? { ...f, stairs: [] })) {
      const cut = below ? holes.filter((h) => h.every((q) => inside(q, outline))) : [], z0 = below ? -SLAB : -40;
      slab.faces(plate(outline, cut, z0, 0), p.wall);
      if (below) slab.lines([...outline.map((a, i): [V3, V3] => { const b = outline[(i + 1) % outline.length]; return [[a[0], a[1], z0], [b[0], b[1], z0]]; }), ...cut.flatMap((h) => h.flatMap((a, i): [V3, V3][] => { const b = h[(i + 1) % h.length]; return [[[a[0], a[1], 0], [b[0], b[1], 0]]]; }))], p.line);
    }
    const boards = new Pile(), art = new Pile();
    for (const r of s.rooms) { const cut = [...r.holes, ...(below ? below.stairs.map(stairOpening).filter((h) => h.every((q) => inside(q, r.poly))) : [])]; boards.faces(plate(r.poly, cut, 1, 3).filter((t) => t.every((q) => q[2] === 3)), p.boards); }
    if (slab.hasFaces) v.shell.add(this.solid(slab));
    if (boards.hasFaces) { const b = this.solid(boards); b.children.forEach((m) => (m.castShadow = false)); v.shell.add(b); }

    const inRoom = (q: Pt) => s.rooms.some((r) => inside(q, r.poly) && !r.holes.some((h) => inside(q, h)));
    for (const w of s.walls.values()) {
      const h = w.wall.h ?? H, ends: WallView["ends"] = [], x = wallSolid(w, f.openings, h, turns), group = new Group(), fit = new Group();
      const isTop = ([a, b]: [V3, V3]) => a[2] > h - 1 && b[2] > h - 1;
      group.add(this.solid(new Pile().faces(x.faces, p.wall).lines(x.edges.filter((e) => !isTop(e)), this.shaded ? p.line : p.wallLine), { kind: "wall", id: w.wall.id }));
      const top = fat(x.edges.filter(isTop), this.mats.thick);
      if (top) group.add(top);
      for (const o of f.openings) if (o.wall === w.wall.id) {
        const { body, glass } = openingSolid(w, o), g = this.solid(new Pile().faces(body.faces, p.face).lines(body.edges, p.line), { kind: "opening", id: o.id });
        if (glass.faces.length) { const m = new Mesh(new Pile().faces(glass.faces, p.glass).mesh(), this.mats.glass); m.renderOrder = 2; g.add(m); }
        fit.add(g);
        // Door swings stay on the floor whatever the wall does.
        for (const l of openingArt(w, o).lines) if (l.pts.length > 6) for (let i = 0; i + 1 < l.pts.length; i++) { const [a, b] = [l.pts[i], l.pts[i + 1]], m = add(a, sub(b, a), 0.55); art.lines([[[a[0], a[1], 6], [m[0], m[1], 6]]], p.lineDim); }
      }
      group.add(fit);
      // The cut end of a wall, for when its neighbours are out of the way.
      for (const [corner, i] of [[w.wall.a, 0], [w.wall.b, 1]] as const) {
        const [l, r] = [w.left[i], w.right[i]], up = (q: Pt, z: number): V3 => [q[0], q[1], z], cap = new Group();
        cap.add(new LineSegments(new Pile().lines([[up(l, 0), up(l, h)], [up(r, 0), up(r, h)]], this.shaded ? p.line : p.wallLine).line(), this.mats.line));
        const t = fat([[up(l, h), up(r, h)]], this.mats.thick);
        if (t) cap.add(t);
        cap.visible = false;
        group.add(cap);
        ends.push({ corner, cap });
      }
      const mid = add(w.a, w.u, w.len / 2), one = inRoom(add(mid, w.n, w.wall.t / 2 + 60)), two = inRoom(add(mid, w.n, -w.wall.t / 2 - 60));
      const k = heights.get(w.wall.id) ?? 1;
      v.walls.push({ id: w.wall.id, group, fit, mid, n: w.n, out: one !== two ? (one ? [-w.n[0], -w.n[1]] : w.n) : null, inner: one && two, h, k, ends });
      group.scale.y = k; fit.visible = k > 0.5;
      v.shell.add(group);
    }
    for (const j of s.joints) if (Math.abs(area(j)) > 1) {
      const c = j.reduce((a, q) => add(a, q, 1 / j.length), [0, 0] as Pt), mesh = this.solid(new Pile().faces(raise(j, 0, H, false).faces, p.wall));
      v.joints.push({ mesh, by: [...s.walls.values()].filter((w) => Math.min(dist(w.a, c), dist(w.b, c)) < w.wall.t * 1.5 + 50).map((w) => w.wall.id) });
      v.shell.add(mesh);
    }
    if (art.hasLines) v.shell.add(new LineSegments(art.line(), this.mats.line));
  }

  private outside(plan: Plan): void {
    wipe(this.ground);
    const p = this.p;
    [...plan.areas].sort((a, b) => Math.abs(area(b.pts)) - Math.abs(area(a.pts))).forEach((a, n) => {
      const z = -9 + Math.min(n, 12) * 0.5, up = (q: Pt): V3 => [q[0], q[1], z + 0.2], lines = new Pile(), pts = a.pts as Pt[];
      lines.lines(pts.map((q, i): [V3, V3] => [up(q), up(pts[(i + 1) % pts.length])]), p.areaLine);
      const faint = p.areaLine.clone().lerp(p.back, 0.45), rows = a.kind === "decking" ? hatch(pts, 145, false) : a.kind === "patio" ? [...hatch(pts, 600, false), ...hatch(pts, 600, true)] : [];
      lines.lines(rows.map(([q, r]) => [up(q), up(r)]), faint);
      lines.faces(plate(pts, [], z - 1, z).filter((t) => t.every((q) => q[2] === z)), p.area);
      const g = this.solid(lines);
      g.children.forEach((m) => (m.castShadow = false));
      this.ground.add(g);
    });
    const b = bounds(extent(plan, plan.floors[0])) ?? [0, 0, 8000, 6000], cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2, R = Math.max(12000, Math.hypot(b[2], b[3]) * 0.9);
    if (this.shaded) {
      const m = new Mesh(new PlaneGeometry(R * 6 * M, R * 6 * M).rotateX(-Math.PI / 2), new ShadowMaterial({ opacity: 0.5 }));
      m.position.set(cx * M, -0.012, cy * M);
      m.receiveShadow = true;
      this.ground.add(m);
    } else {
      // A metre grid that fades out, so the plan sits on something.
      const pos: number[] = [], col: number[] = [], c = new Color(), dot_ = (x: number, y: number) => { pos.push(x * M, -0.014, y * M); c.copy(p.back).lerp(p.grid, 0.55 * Math.max(0, 1 - dist([x, y], [cx, cy]) / R) ** 1.3); col.push(c.r, c.g, c.b); };
      const step = 1000, x0 = Math.ceil((cx - R) / step) * step, y0 = Math.ceil((cy - R) / step) * step, seg = step * 2;
      for (let x = x0; x <= cx + R; x += step) for (let y = y0; y < cy + R; y += seg) { dot_(x, y); dot_(x, y + seg); }
      for (let y = y0; y <= cy + R; y += step) for (let x = x0; x < cx + R; x += seg) { dot_(x, y); dot_(x + seg, y); }
      const g = new BufferGeometry();
      g.setAttribute("position", new Float32BufferAttribute(pos, 3)); g.setAttribute("color", new Float32BufferAttribute(col, 3));
      this.ground.add(new LineSegments(g, new LineBasicMaterial({ vertexColors: true })));
    }
  }

  /** The sun is over your right shoulder; its shadow map covers the plan and no more. */
  private light(plan: Plan): void {
    const b = bounds(plan.floors.flatMap((f) => extent(plan, f))) ?? [0, 0, 8000, 6000], R = clamp((Math.hypot(b[2], b[3]) / 2) * M + 2, 6, 45), c = this.sun.shadow.camera;
    this.sun.target.position.set((b[0] + b[2] / 2) * M, 0, (b[1] + b[3] / 2) * M);
    this.sun.position.copy(this.sun.target.position).add(new Vector3(0.62, 1.15, -0.72).normalize().multiplyScalar(R * 2 + 20));
    Object.assign(c, { left: -R, right: R, top: R, bottom: -R, near: 1, far: R * 4 + 40 });
    c.updateProjectionMatrix();
  }

  /* ------------------------------------------------------ what's shown and up */

  private levels(): { on: (n: number) => boolean; roof: boolean; at: number } {
    const s = this.state!, at = Math.max(0, s.plan.floors.findIndex((f) => f.id === s.floor)), walk = s.camera === "walk";
    return { at, on: (n) => walk || s.levels === "all" || n === at || (s.levels === "upto" && n < at), roof: s.levels === "all" };
  }
  /** Moves walls and floors a step towards where they should be. Says whether they're still moving. */
  private settle(dt: number): boolean {
    const s = this.state!, { on, roof, at } = this.levels(), k = calm() ? 1 : 1 - Math.exp(-dt * 11), from: Pt = [this.cam.position.x / M, this.cam.position.z / M];
    let moving = false;
    s.plan.floors.forEach((f, n) => {
      const v = this.floors.get(f.id)!, show = on(n), y = (floorBase(s.plan, f.id) + (s.lift && s.camera !== "walk" ? n * 3200 : 0)) * M;
      if (show && !v.on) { v.y = y + (calm() || !this.last ? 0 : 0.8); this.gl.shadowMap.needsUpdate = true; }
      v.on = v.group.visible = show;
      v.roof.visible = roof;
      if (Math.abs(v.y - y) > 0.001) { v.y += (y - v.y) * k; moving = true; this.gl.shadowMap.needsUpdate = true; } else v.y = y;
      v.group.position.y = v.y;
      if (!show) return;
      const covered = roof && n === s.plan.floors.length - 1 && !s.lift && v.roof.children.length > 0, open = s.lift || (n === at && !covered) || (s.levels === "all" && !covered && n === s.plan.floors.length - 1);
      for (const w of v.walls) {
        let low = s.walls === "low";
        if (s.walls === "auto" && s.camera !== "walk" && open && this.pose.el < 80) {
          const to = sub(from, w.mid), l = Math.hypot(...to) || 1, was = w.k < 0.5 ? 0.06 : 0;
          if (w.out) low = dot(to, w.out) / l > 0.12 - was;
          else if (w.inner) low = this.pose.el < 24 + was * 60 && Math.abs(dot(to, w.n)) / l > 0.6 - was;
        }
        const want = low && s.camera !== "walk" ? Math.min(1, LOW / w.h) : 1;
        if (Math.abs(w.k - want) > 0.002) { w.k += (want - w.k) * k; moving = true; this.gl.shadowMap.needsUpdate = true; } else w.k = want;
        w.group.scale.y = w.k;
        w.fit.visible = w.k > 0.6;
      }
      for (const w of v.walls) for (const e of w.ends) e.cap.visible = w.k > 0.1 && v.walls.every((o) => o === w || o.k < w.k - 0.02 || !o.ends.some((q) => q.corner === e.corner));
      // The core of a junction goes down with the walls round it; one wall on its own ends at its cut.
      for (const j of v.joints) j.mesh.scale.y = Math.max(0.01, v.walls.filter((w) => j.by.includes(w.id)).map((w) => (w.k * w.h) / f.height).sort((a, b) => b - a)[1] ?? 1);
    });
    return moving;
  }

  /* ----------------------------------------------------- selection and ghosts */

  private mark(): void {
    wipe(this.marks);
    const s = this.state!, f = s.plan.floors.find((x) => x.id === s.floor)!, v = this.floors.get(f.id)!;
    const outline = (sel: Sel, mat: LineMaterial) => {
      if (sel.kind === "item") {
        const x = v.seen.get(sel.id);
        if (!x) return;
        const l = outlineOf(this.geo(x.def).lines, mat);
        l.matrixAutoUpdate = false;
        l.matrix.copy(x.node.matrix);
        return void this.marks.add(l);
      }
      const edges: [V3, V3][] = [], sh = shapes(f);
      if (sel.kind === "wall") { const w = sh.walls.get(sel.id); if (w) edges.push(...raise(w.poly, 0, w.wall.h ?? f.height).edges); }
      if (sel.kind === "opening") { const o = f.openings.find((q) => q.id === sel.id), w = o && sh.walls.get(o.wall); if (o && w) edges.push(...raise([along(w, o.at - o.w / 2, w.wall.t / 2 + 5), along(w, o.at + o.w / 2, w.wall.t / 2 + 5), along(w, o.at + o.w / 2, -w.wall.t / 2 - 5), along(w, o.at - o.w / 2, -w.wall.t / 2 - 5)], o.sill, o.sill + o.h).edges); }
      if (sel.kind === "stair") { const x = f.stairs.find((q) => q.id === sel.id); if (x) edges.push(...stairSolid(x, f.height + SLAB).edges); }
      if (sel.kind === "roof") { const r = s.plan.roofs.find((q) => q.id === sel.id); if (r) edges.push(...roofSolid(r).cover.edges.map(([a, b]): [V3, V3] => [[a[0], a[1], a[2] + f.height], [b[0], b[1], b[2] + f.height]])); }
      if (sel.kind === "room" || sel.kind === "area") {
        const poly = sel.kind === "room" ? sh.rooms.find((r) => r.key === sel.id)?.poly : (s.plan.areas.find((a) => a.id === sel.id)?.pts as Pt[] | undefined);
        if (!poly) return;
        poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length]; edges.push([[a[0], a[1], 8], [b[0], b[1], 8]]); });
        if (mat === this.mats.pick) { const m = new Mesh(new Pile().faces(plate(poly, [], 4, 7).filter((t) => t.every((q) => q[2] === 7)), this.p.accent).mesh(), this.mats.soft); m.renderOrder = 1; this.marks.add(m); }
      }
      const l = fat(edges, mat);
      if (l) this.marks.add(l);
    };
    if (s.hover && !s.sel.some((x) => x.id === s.hover!.id)) outline(s.hover, this.mats.hover);
    for (const x of s.sel) { outline(x, this.mats.pick); if (x.kind === "item") outline(x, this.mats.ghost); }
    const ring = this.ring();
    if (ring) {
      const pts: [V3, V3][] = [], at = (a: number): V3 => [ring.c[0] + Math.cos(a) * ring.r, ring.c[1] + Math.sin(a) * ring.r, ring.z + 10];
      for (let i = 0; i < 96; i++) pts.push([at((i / 96) * Math.PI * 2), at(((i + 0.55) / 96) * Math.PI * 2)]);
      const circle = new LineSegments(new Pile().lines(pts, this.p.accent).line(), this.mats.over); circle.renderOrder = 5; this.marks.add(circle);
      const knob = new Mesh(new SphereGeometry(0.06, 20, 12), new MeshBasicMaterial({ color: this.p.accent, depthTest: false }));
      knob.renderOrder = 6;
      knob.position.set(ring.knob[0] * M, (ring.z + 10) * M, ring.knob[1] * M);
      knob.userData.knob = true;
      this.marks.add(knob);
    }
  }
  /** The ring round one selected item, for turning it. */
  ring(): { c: Pt; r: number; z: number; knob: Pt; id: string } | null {
    const s = this.state;
    if (!s || s.sel.length !== 1 || s.sel[0].kind !== "item" || s.camera === "walk") return null;
    const f = s.plan.floors.find((x) => x.id === s.floor), i = f?.items.find((x) => x.id === s.sel[0].id);
    if (!i || i.locked || i.roof) return null;
    const r = Math.hypot(i.w, i.d) / 2 + 180, a = ((i.rot + 90) * Math.PI) / 180;
    return { c: [i.x, i.y], r, z: i.z ?? 0, knob: [i.x + Math.cos(a) * r, i.y + Math.sin(a) * r], id: i.id };
  }
  /** What's being placed from the library. */
  private drawGhost(): void {
    wipe(this.ghost);
    const s = this.state!, d = s.draft, f = s.plan.floors.find((x) => x.id === s.floor)!;
    if (d?.is !== "item") return;
    const def = this.placing ?? defOf(s.plan, d.i), node = this.item(s.plan, f, d.i, def), l = outlineOf(this.geo(def).lines, this.mats.pick);
    l.matrixAutoUpdate = false;
    l.matrix.copy(node.matrix);
    node.traverse((x) => { x.castShadow = false; });
    this.ghost.add(node, l);
  }
  placing: ItemDef | null = null;
  /** Set while a hand has taken the camera: the view changes name but doesn't move. */
  loose = false;

  /* ----------------------------------------------------------------- pointing */

  private ray(x: number, y: number): Raycaster { const r = new Raycaster(); r.setFromCamera(new Vector2((x / this.w) * 2 - 1, 1 - (y / this.h) * 2), this.cam); return r; }
  /** Where a pointer meets a level height above a floor, as a plan point. */
  onPlane(x: number, y: number, z = 0, floor = this.state!.floor): Pt | null {
    const at = this.ray(x, y).ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -((this.floors.get(floor)?.y ?? 0) + z * M)), new Vector3());
    return at && at.distanceTo(this.cam.position) < 380 + this.pose.dist ? [at.x / M, at.z / M] : null;
  }
  pick(x: number, y: number): Picked | null {
    const s = this.state!, r = this.ray(x, y), things: Object3D[] = [];
    for (const f of this.floors.values()) if (f.group.visible) f.group.traverseVisible((o) => { if (o instanceof Mesh && !(o instanceof LineSegments2)) things.push(o); });
    const hits = r.intersectObjects(things, false);
    for (const h of hits) {
      let o: Object3D | null = h.object, sel: Sel | undefined;
      while (o && !sel) { sel = o.userData.sel as Sel | undefined; o = o.parent; }
      const floor = [...this.floors].find(([, v]) => { let q: Object3D | null = h.object; while (q && q !== v.group) q = q.parent; return !!q; })![0];
      return { sel: sel ?? null, floor, at: [h.point.x / M, h.point.z / M], z: (h.point.y - this.floors.get(floor)!.y) / M };
    }
    const at = this.onPlane(x, y, 0, s.plan.floors[0].id);
    return at && { sel: null, floor: s.plan.floors[0].id, at, z: 0 };
  }
  /** Where a plan point is on screen. */
  project(p: Pt, z: number, floor: string): { x: number; y: number; ahead: boolean } {
    const v = new Vector3(p[0] * M, (this.floors.get(floor)?.y ?? 0) + z * M, p[1] * M).project(this.cam);
    return { x: ((v.x + 1) / 2) * this.w, y: ((1 - v.y) / 2) * this.h, ahead: v.z < 1 && v.z > -1 };
  }
  topOf(floor: string): number { const v = this.floors.get(floor); return v?.src?.height ?? 0; }

  /* ------------------------------------------------------------------- camera */

  /** Starts exactly where the 2D drawing was looking. */
  from2d(view: { cx: number; cy: number; k: number }): void { this.pose = this.goal = this.flat(view); }
  private flat(v: { cx: number; cy: number; k: number }): Pose { const y = this.floors.get(this.state!.floor)?.y ?? 0; return { x: v.cx * M, y, z: v.cy * M, az: 0, el: 90, fov: NARROW, dist: distFor((this.h / v.k) * M, NARROW) }; }
  /** The same view in 2D terms, for snapping and for going back. */
  get view2d() { return { cx: this.goal.x / M, cy: this.goal.z / M, k: this.h / (sizeOf(this.goal) / M) }; }

  fly(to: Pose, ms: number, done?: () => void): void {
    if (calm() || ms <= 0) { this.pose = this.goal = to; this.sweep = null; this.wake(); done?.(); return; }
    this.sweep = { from: this.pose, to, t0: performance.now(), ms, done };
    this.goal = to;
    this.wake();
  }
  view(kind: EditorState["camera"], ms = 700): void {
    if (this.loose) return;
    const g = this.goal, y = this.floors.get(this.state!.floor)?.y ?? 0, size = g.dist > 0.01 ? sizeOf(g) : 14, base = { x: g.x, z: g.z, y };
    if (kind === "walk") return this.fly({ ...this.standing(), fov: 58, dist: 0 }, ms);
    const at = g.dist > 0.01 ? base : { x: g.x, z: g.z, y };
    const tight = g.fov === NARROW || g.dist < 0.01 ? 1 : 1 / 1.22;
    if (kind === "top") return this.fly({ ...at, az: 0, el: 90, fov: NARROW, dist: distFor(size * tight, NARROW) }, ms);
    if (kind === "iso") return this.fly({ ...at, az: 45, el: 35.264, fov: NARROW, dist: distFor(size * tight, NARROW) }, ms);
    // Things near the camera look bigger in perspective, so it stands back a little.
    const wide = g.fov === NARROW && g.dist > 0.01 ? 1.22 : 1;
    this.fly({ ...at, az: g.dist > 0.01 && Math.abs(g.az % 360) > 1 ? g.az : -28, el: 50, fov: 35, dist: distFor(size * wide, 35) }, ms);
  }
  /** A place to stand: the middle of what's in view if it's clear, otherwise the biggest room. */
  private standing(): { x: number; y: number; z: number; az: number; el: number } {
    const s = this.state!, f = s.plan.floors.find((x) => x.id === s.floor)!, y = (this.floors.get(f.id)?.y ?? 0) + EYE, here: Pt = [this.goal.x / M, this.goal.z / M];
    const things = f.items.filter((i) => i.h > 700 && !i.roof && (i.z ?? 0) < 1500).map((i) => rect(i.x, i.y, i.w + 300, i.d + 300, i.rot)), clear = (p: Pt) => !this.blocked(p, f) && !things.some((t) => inside(p, t));
    const rooms = [...shapes(f).rooms].sort((a, b) => b.area - a.area), mine = rooms.find((r) => r.area > 14e6 && inside(here, r.poly)) ?? rooms[0], spots: Pt[] = clear(here) && (!mine || inside(here, mine.poly)) ? [here] : [];
    if (mine && !spots.length) { const b = bounds(mine.poly)!; for (let i = 1; i < 9; i++) for (let j = 1; j < 9; j++) { const q: Pt = [b[0] + (b[2] * i) / 9, b[1] + (b[3] * j) / 9]; if (inside(q, mine.poly) && clear(q)) spots.push(q); } }
    // Stand and look where there's most to see.
    let best = 0, az = this.goal.az, p = spots[0] ?? mine?.at ?? here;
    for (const q of spots) for (let a = 0; a < 360; a += 30) {
      const d: Pt = [-Math.sin((a * Math.PI) / 180), -Math.cos((a * Math.PI) / 180)], side: Pt = [d[1] * 700, -d[0] * 700];
      let l = 0;
      while (l < 12000 && clear(add(q, d, l)) && (l < 700 || (clear(add(add(q, d, l), side)) && clear(add(add(q, d, l), side, -1))))) l += 350;
      if (l > best) { best = l; az = a; p = q; }
    }
    return { x: p[0] * M, y, z: p[1] * M, az, el: 6 };
  }
  fit(ms = 420): void {
    const s = this.state!, f = s.plan.floors.find((x) => x.id === s.floor)!, b = bounds(extent(s.plan, f)) ?? [0, 0, 8000, 6000], g = this.goal, el = (g.el * Math.PI) / 180;
    if (g.dist < 0.01) return;
    const { on, roof } = this.levels(), base = (n: number) => (floorBase(s.plan, s.plan.floors[n].id) + (s.lift ? n * 3200 : 0)) * M, shown = s.plan.floors.map((_, n) => n).filter(on);
    const y0 = Math.min(...shown.map(base)), y1 = Math.max(...shown.map((n) => base(n) + s.plan.floors[n].height * M)) + (roof && s.plan.roofs.length ? 2 : 0);
    const across = Math.hypot(b[2], b[3]) * M, tall = Math.max(b[3], b[2]) * M * Math.sin(el) + (y1 - y0) * Math.cos(el), wide = g.el > 89 ? b[2] * M : across * 0.92;
    this.fly({ ...g, y: shown.length > 1 ? (y0 + y1) / 2 : y0, x: (b[0] + b[2] / 2) * M, z: (b[1] + b[3] / 2) * M, dist: distFor(Math.max((g.el > 89 ? b[3] * M : tall) * (shown.length > 1 ? 1.3 : 1.12), (wide * 1.12 * this.h) / this.w, 2), g.fov) }, ms);
  }
  /** Changes where the camera is heading; it eases there. */
  steer(change: (p: Pose) => Pose): void {
    if (this.sweep) { this.goal = this.pose; this.sweep = null; }
    this.goal = tidy(change(this.goal), this.walking);
    if (calm()) this.pose = this.goal;
    this.wake();
  }
  get walking() { return this.state?.camera === "walk"; }
  orbit(dx: number, dy: number): void { const k = this.walking ? 0.16 : 0.32; this.steer((p) => ({ ...p, az: p.az - dx * k * (this.walking ? -1 : 1), el: p.el + dy * k * (this.walking ? -1 : 1) })); }
  pan(dx: number, dy: number): void {
    if (this.walking) return this.orbit(dx, dy);
    this.steer((p) => { const m = sizeOf(p) / this.h, a = (p.az * Math.PI) / 180, up = dy / Math.max(0.35, Math.sin((p.el * Math.PI) / 180)); return { ...p, x: p.x - (dx * Math.cos(a) + up * Math.sin(a)) * m, z: p.z - (-dx * Math.sin(a) + up * Math.cos(a)) * m }; });
  }
  /** Zooms towards a point on screen. */
  zoom(f: number, x = this.w / 2, y = this.h / 2): void {
    if (this.walking) return this.steer((p) => { const b = back({ ...p, el: 0 }), d = Math.log(f) * 1.5; return this.step(p, -b.x * d, -b.z * d); });
    const at = this.onPlane(x, y);
    this.steer((p) => { const d = clamp(p.dist / f, distFor(0.4, p.fov), distFor(600, p.fov)), k = 1 - d / p.dist; return { ...p, dist: d, ...(at ? { x: p.x + (at[0] * M - p.x) * k, z: p.z + (at[1] * M - p.z) * k } : {}) }; });
  }
  /** Walks to a spot that was clicked. */
  goTo(at: Pt): void { const h = this.heightAt(at, this.goal.y - EYE); this.fly({ ...this.goal, x: at[0] * M, z: at[1] * M, y: h + EYE }, clamp(dist(at, [this.goal.x / M, this.goal.z / M]) * 0.28, 350, 1400)); }

  key(k: string, down: boolean): void { if (down) this.keys.add(k); else this.keys.delete(k); this.wake(); }
  stop(): void { this.keys.clear(); }
  private floorAt(y: number): Floor { const s = this.state!; return [...s.plan.floors].reverse().find((f) => floorBase(s.plan, f.id) * M <= y + 0.35) ?? s.plan.floors[0]; }
  private blocked(p: Pt, f: Floor): boolean {
    for (const w of shapes(f).walls.values()) {
      const q = sub(p, w.a), s = dot(q, w.u), o = Math.abs(dot(q, w.n));
      if (s < -REACH || s > w.len + REACH || o > w.wall.t / 2 + REACH) continue;
      if (!f.openings.some((x) => x.wall === w.wall.id && x.sill < 200 && Math.abs(s - x.at) < x.w / 2 - 60)) return true;
    }
    return false;
  }
  /** What's underfoot, near the height you're at: a floor, or a step of a stair. */
  private heightAt(p: Pt, now: number): number {
    const s = this.state!, spots: number[] = [];
    s.plan.floors.forEach((f, n) => {
      const base = floorBase(s.plan, f.id), below = n ? s.plan.floors[n - 1] : null;
      for (const x of f.stairs) for (const t of stairSteps(x, f.height + SLAB)) if (inside(p, t.poly)) spots.push((base + t.top) * M);
      if (!n || (shapes(f).outer.some((o) => inside(p, o)) && !below!.stairs.some((x) => inside(p, stairOpening(x))))) spots.push(base * M);
    });
    const near = spots.filter((h) => h <= now + 0.45);
    return near.length ? Math.max(...near) : now;
  }
  private step(p: Pose, dx: number, dz: number): Pose {
    const f = this.floorAt(p.y - EYE), here: Pt = [p.x / M, p.z / M], stuck = this.blocked(here, f), ok = (q: Pt) => stuck || !this.blocked(q, f);
    // Sliding along a wall beats stopping dead at it.
    const q = ([[dx, dz], [dx, 0], [0, dz]] as Pt[]).map((d): Pt => [here[0] + d[0] / M, here[1] + d[1] / M]).find(ok) ?? here;
    return { ...p, x: q[0] * M, z: q[1] * M, y: this.heightAt(q, p.y - EYE) + EYE };
  }

  /* ---------------------------------------------------------------- pictures */

  wake(): void { if (!this.raf && !this.dead) this.raf = requestAnimationFrame(this.frame); }
  private frame = (t: number) => {
    this.raf = 0;
    if (this.dead || !this.state || !this.mats) return;
    const dt = this.last ? Math.min(0.05, (t - this.last) / 1000) : 0.016;
    let moving = false;
    if (this.sweep) {
      const { from, to, t0, ms, done } = this.sweep, k = clamp((t - t0) / ms, 0, 1);
      this.pose = between(from, to, ease(k));
      if (k >= 1) { this.pose = this.goal = { ...to, az: to.az }; this.sweep = null; done?.(); }
      moving = true;
    } else {
      if (this.keys.size && this.walking) {
        const has = (...k: string[]) => k.some((x) => this.keys.has(x)), f = (has("w", "arrowup") ? 1 : 0) - (has("s", "arrowdown") ? 1 : 0), r = (has("d", "arrowright") ? 1 : 0) - (has("a", "arrowleft") ? 1 : 0), v = (has("shift") ? 4.2 : 2) * dt, a = (this.goal.az * Math.PI) / 180;
        if (f || r) this.goal = this.step(this.goal, (-Math.sin(a) * f + Math.cos(a) * r) * v, (-Math.cos(a) * f - Math.sin(a) * r) * v);
        moving = true;
      }
      const g = this.goal, p = this.pose, gap = Math.abs(g.x - p.x) + Math.abs(g.y - p.y) + Math.abs(g.z - p.z) + Math.abs(g.az - p.az) / 20 + Math.abs(g.el - p.el) / 20 + Math.abs(g.dist - p.dist) / Math.max(1, g.dist);
      if (gap > 0.0008) { const k = calm() ? 1 : 1 - Math.exp(-dt * 20); this.pose = { x: p.x + (g.x - p.x) * k, y: p.y + (g.y - p.y) * k, z: p.z + (g.z - p.z) * k, az: p.az + (g.az - p.az) * k, el: p.el + (g.el - p.el) * k, fov: g.fov, dist: p.dist + (g.dist - p.dist) * k }; moving = true; } else this.pose = g;
    }
    aim(this.cam, this.pose, this.w / this.h);
    if (this.settle(dt)) moving = true;
    const y = this.floors.get(this.state.floor)?.y ?? 0;
    this.marks.position.y = this.ghost.position.y = y;
    // The knob keeps its size on screen.
    const knob = this.marks.children.find((x) => x.userData.knob);
    if (knob) knob.scale.setScalar(Math.max(0.2, (sizeOf(this.pose) / this.h) * 7 / 0.06));
    this.gl.render(this.scene, this.cam);
    this.onFrame();
    this.last = moving ? t : 0;
    if (moving) this.wake(); else this.onRest();
  };
  /** For checks and speed tests. */
  get info() { return { calls: this.gl.info.render.calls, triangles: this.gl.info.render.triangles, moving: !!this.raf }; }

  dispose(): void {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.scene.traverse((o) => { if (o instanceof Mesh || o instanceof LineSegments) o.geometry.dispose(); });
    this.drop();
    if (this.mats) Object.values(this.mats).forEach((m) => m.dispose());
    this.gl.dispose();
  }
}

function fat(edges: [V3, V3][], mat: LineMaterial): LineSegments2 | null {
  if (!edges.length) return null;
  return new LineSegments2(new LineSegmentsGeometry().setPositions(edges.flatMap(([a, b]) => [a[0] * M, a[2] * M, a[1] * M, b[0] * M, b[2] * M, b[1] * M])), mat);
}
/** An item's own lines again, thicker. */
function outlineOf(lines: BufferGeometry, mat: LineMaterial): LineSegments2 {
  const g = new LineSegmentsGeometry().setPositions(lines.getAttribute("position").array as Float32Array);
  for (const n of ["sideA", "sideB"]) {
    const all = lines.getAttribute(n)?.array;
    if (!all) continue;
    // Both ends of a line carry the same side points; a thick one wants them once.
    const one = new Float32Array(all.length / 2);
    for (let i = 0; i < one.length; i += 3) for (let k = 0; k < 3; k++) one[i + k] = all[i * 2 + k];
    g.setAttribute(n, new InstancedBufferAttribute(one, 3));
  }
  return new LineSegments2(g, mat);
}
/** Empties a group. Item geometry is shared, so only the group's own is thrown away. */
function wipe(g: Group): void {
  for (const c of [...g.children]) {
    if (!c.userData.shared) c.traverse((o) => { if ((o instanceof Mesh || o instanceof LineSegments || o instanceof LineSegments2) && !o.parent?.userData.shared) o.geometry.dispose(); });
    c.removeFromParent();
  }
}
