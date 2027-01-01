import {
  BufferGeometry, Color, Float32BufferAttribute, Group, InstancedBufferAttribute, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial, PCFShadowMap, PerspectiveCamera, Plane, Raycaster, RingGeometry, Scene, ShadowMaterial, SphereGeometry, Vector2, Vector3, WebGLRenderer, type Intersection, type Object3D,
} from "three";
import { LineSegments2 } from "three/addons/lines/LineSegments2.js";
import type { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { LineSegmentsGeometry } from "three/addons/lines/LineSegmentsGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { floorBase, type Floor, type Item, type ItemDef, type Opening, type Plan } from "../../shared/plan.ts";
import { defOf } from "../catalogue/index.ts";
import { MODELS } from "../catalogue/models.ts";
import { corners, raise, roofSolid, stairSolid, wallSolid } from "../geometry/build.ts";
import { ceilings, fabric, stairRails } from "../geometry/fabric.ts";
import { joinery, opens, type JoineryPart, type Leaf } from "../geometry/joinery.ts";
import { ceilingAt, floored, groundAt, hostFloor, railRuns, stairRise, stairZ, wallSpan } from "../geometry/levels.ts";
import { openingArt } from "../geometry/openings.ts";
import type { Solid, V3 } from "../geometry/solid.ts";
import { stairSteps } from "../geometry/stairs.ts";
import { add, area, bounds, clamp, dist, dot, inside, onSegment, rect, sub, type Pt } from "../geometry/vec.ts";
import { along, shapes, type Shapes } from "../geometry/walls.ts";
import { polyOf, type Sel } from "../editor/ops.ts";
import type { EditorState } from "../editor/store.ts";
import { extent } from "../thumb.ts";
import { aim, back, between, distFor, NARROW, sizeOf, tidy, type Pose } from "./camera.ts";
import { hatch, M, Pile, plate, type Palette } from "./geo.ts";
import { Items, partKey, type Openness } from "./items.ts";
import { cutBy, cutFaces, Lights, materials, type Mats } from "./looks.ts";
import type { Look } from "./model.ts";
import { readPalette } from "./palette.ts";
import { cover, realMaterial } from "./real.ts";

export interface Picked { sel: Sel | null; floor: string; /** Plan position and height, in millimetres. */ at: Pt; z: number; /** What would open there. */ part: string | null; /** How far off, in metres. */ far: number }
interface WallView { id: string; group: Group; fit: Group; mid: Pt; out: Pt | null; inner: boolean; n: Pt; foot: number; h: number; k: number; ends: { corner: string; cap: Group }[] }
interface FloorView {
  group: Group; shell: Group; stairs: Group; items: Group; roof: Group; walls: WallView[]; joints: { mesh: Group; by: string[]; h: number }[]; doors: Map<string, Group>; ceil: Group;
  seen: Map<string, { i: Item; def: ItemDef; node: Group; roofs: Plan["roofs"] | null }>; src: Floor | null; shapes: Shapes | null; key: string; roofs: Plan["roofs"] | null; y: number; on: boolean;
}
type View = Pick<EditorState, "plan" | "floor" | "sel" | "hover" | "draft" | "levels" | "lift" | "walls" | "camera" | "open" | "cut">;

const LOW = 90, EYE = 1.62, REACH = 180, OPENING = 0.75;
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
  private lights = new Lights(this.scene);
  private get sun() { return this.lights.sun; }
  private p!: Palette;
  private mats!: Mats;
  private items = new Items((id) => { this.late.add(id); this.wake(); });
  /** Models that have arrived since the last picture. */
  private late = new Set<string>();
  /** How far open each door, drawer and lid is, from 0 to 1. */
  private ajar = new Map<string, number>();
  private openness: Openness = (key) => { const v = this.ajar.get(key); return v ? ease(v) : 0; };
  private plane = new Plane();
  private state: View | null = null;
  private look: Look = "flat";
  private raf = 0; private last = 0; private w = 1; private h = 1; private dead = false;
  private keys = new Set<string>();
  /** Called after each picture, to move the labels. */
  onFrame: () => void = () => undefined;
  onRest: () => void = () => undefined;
  /** Walking into something shut: it asks for it to open. */
  onPush: (key: string) => void = () => undefined;

  private box: HTMLElement;
  constructor(box: HTMLElement, canvas: HTMLCanvasElement) {
    this.box = box;
    this.gl = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.gl.shadowMap.type = PCFShadowMap;
    this.gl.shadowMap.autoUpdate = false;
    this.gl.info.autoReset = true;
    this.gl.localClippingEnabled = true;
    this.scene.add(this.ground, this.marks, this.ghost);
    // Anything still on its way by now is shown as a plain shape until it comes.
    setTimeout(() => { if (!this.dead) { for (const f of this.floors.values()) for (const x of f.seen.values()) if (!x.node.userData.kit) this.late.add(x.def.id); this.wake(); } }, 2600);
    canvas.addEventListener("webglcontextrestored", () => { this.gl.shadowMap.needsUpdate = true; this.wake(); });
  }

  /* ------------------------------------------------------------------- look */

  /** Colours and materials, from the theme. Everything is made again with them. */
  dress(look: Look): void {
    this.look = look;
    this.p = readPalette(this.box, look);
    if (this.mats) Object.values(this.mats).forEach((m) => m.dispose());
    this.mats = materials(look, this.p);
    this.lights.set(look, this.gl, this.scene, this.p.back.getHSL({ h: 0, s: 0, l: 0 }).l > 0.5);
    this.gl.setClearColor(this.p.back);
    this.items.dress(look, this.mats, this.p);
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
      const key = JSON.stringify(plan.floors.map((f) => [f.height, f.mezz, f.stairs]));
      plan.floors.forEach((f) => this.floor(plan, f, key));
      if (old?.plan.areas !== plan.areas || !old || shapes(old.plan.floors[0]) !== shapes(plan.floors[0])) this.outside(plan);
      this.light(plan);
      this.gl.shadowMap.needsUpdate = true;
    }
    if (old?.open !== s.open) for (const k of s.open) if (!this.ajar.has(k)) this.ajar.set(k, 0);
    if (old?.cut !== s.cut) { if (!old || !old.cut !== !s.cut) cutFaces(this.mats, !!s.cut, this.p.cut); this.gl.shadowMap.needsUpdate = true; }
    if (old?.levels !== s.levels || old?.floor !== s.floor || old?.camera !== s.camera || old?.plan !== plan) this.gl.shadowMap.needsUpdate = true;
    if (old?.sel !== s.sel || old?.hover !== s.hover || old?.plan !== plan || old?.floor !== s.floor) this.mark();
    if (old?.draft !== s.draft || old?.floor !== s.floor) this.drawGhost();
    this.wake();
  }

  private floor(plan: Plan, f: Floor, key: string): void {
    let v = this.floors.get(f.id);
    if (!v) {
      v = { group: new Group(), shell: new Group(), stairs: new Group(), items: new Group(), roof: new Group(), ceil: new Group(), walls: [], joints: [], doors: new Map(), seen: new Map(), src: null, shapes: null, key: "", roofs: null, y: floorBase(plan, f.id) * M, on: false };
      v.group.add(v.shell, v.stairs, v.items, v.roof, v.ceil);
      this.scene.add(v.group);
      this.floors.set(f.id, v);
    }
    const s = shapes(f), was = v.src, host = hostFloor(plan, f), moved = v.key !== key, p = this.p;
    if (v.shapes !== s || was?.openings !== f.openings || was?.decks !== f.decks || moved || (f.mezz && this.floors.get(host.id)?.src !== host)) this.shell(plan, v, f, s);
    wipe(v.ceil);
    for (const c of ceilings(plan, f)) v.ceil.add(this.skin([{ solid: c.solid, mat: c.mat, face: p.wall }], undefined, this.look === "real"));
    if (was?.stairs !== f.stairs || was?.rooms !== f.rooms || was?.decks !== f.decks || moved) {
      wipe(v.stairs);
      for (const x of f.stairs) {
        const rise = stairRise(plan, f, x), g = this.skin([{ solid: stairSolid(x, rise), mat: "tread", face: p.face, line: p.line }, ...(x.rail ? stairRails(x, rise).map((solid) => ({ solid, mat: "powder", face: p.face, line: p.line })) : [])], { kind: "stair", id: x.id });
        g.position.y = stairZ(f, x) * M;
        v.stairs.add(g);
      }
    }
    if (v.roofs !== plan.roofs || was?.height !== f.height) {
      wipe(v.roof);
      for (const r of plan.roofs) if (r.floor === f.id) {
        const { cover: top, ends } = roofSolid(r), g = this.skin([{ solid: top, mat: "roof", face: p.face, line: p.wallLine }, { solid: ends, mat: "wall", face: p.wall, line: p.line }], { kind: "roof", id: r.id });
        g.position.y = (r.z ?? f.height) * M;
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
      const node = this.items.node(plan, f, i, def, this.openness);
      (i.roof ? v.roof : v.items).add(node);
      v.seen.set(i.id, { i, def, node, roofs });
    }
    for (const [id, x] of v.seen) if (!keep.has(id)) { x.node.removeFromParent(); v.seen.delete(id); }
    // Wiping the roof took what lay on it too.
    for (const x of v.seen.values()) if (x.i.roof && x.node.parent !== v.roof) v.roof.add(x.node);
    Object.assign(v, { src: f, shapes: s, key, roofs: plan.roofs });
  }

  /** Solids as one thing to draw: painted for the look that's on, with their lines. */
  private skin(parts: { solid: Solid; mat: string; face: Color; line?: Color | null; glass?: boolean }[], sel?: Sel, shadow = true): Group {
    const node = new Group(), real = this.look === "real";
    for (const glass of [false, true]) {
      const own = parts.filter((x) => !!x.glass === glass && x.solid.faces.length);
      if (!own.length) continue;
      const geo = real ? mergeGeometries(own.map((x) => cover(new Pile().faces(x.solid.faces, x.face).mesh(), x.mat))) : own.reduce((q, x) => q.faces(x.solid.faces, glass ? this.p.glass : x.face), new Pile()).mesh(), m = new Mesh(geo, glass ? this.mats.glass : this.mats.face);
      if (glass) m.renderOrder = 2; else m.castShadow = m.receiveShadow = shadow;
      if (!shadow) m.receiveShadow = true;
      node.add(m);
    }
    if (!real) { const lines = parts.reduce((q, x) => (x.line && !x.glass ? q.lines(x.solid.edges, x.line) : q), new Pile()); if (lines.hasLines) node.add(new LineSegments(lines.line(), this.mats.line)); }
    if (sel) node.userData.sel = sel;
    return node;
  }

  /** A door or window. Shut, it's one thing to draw; open, each leaf is its own. */
  private door(w: Parameters<typeof joinery>[0], o: Opening, h: number): Group {
    const node = new Group(), j = joinery(w, o, h), skin = (list: JoineryPart[]) => this.skin(list.filter((x) => !x.fine || this.look === "real").map((x) => ({ ...x, face: this.p.face, line: this.p.line })));
    node.userData = { sel: { kind: "opening", id: o.id } satisfies Sel, pose: () => {
      const open = this.openness(o.id);
      if (!node.children.length || open > 0 !== !!node.userData.loose) {
        wipe(node);
        node.userData.loose = open > 0;
        if (open > 0) { node.add(skin(j.fixed)); for (const l of j.leaves) { const g = skin(l.parts); g.matrixAutoUpdate = false; g.userData.leaf = l; node.add(g); } } else node.add(skin([...j.fixed, ...j.leaves.flatMap((l) => l.parts)]));
      }
      for (const g of node.children) if (g.userData.leaf) { affine((g.userData.leaf as Leaf).at(open), g.matrix); g.matrixWorldNeedsUpdate = true; }
    } };
    (node.userData.pose as () => void)();
    return node;
  }

  private shell(plan: Plan, v: FloorView, f: Floor, s: Shapes): void {
    const heights = new Map(v.walls.map((w) => [w.id, w.k])), turns = corners(f), p = this.p, flat = this.look === "flat", edge = flat ? p.wallLine : p.line;
    wipe(v.shell);
    v.walls = []; v.joints = []; v.doors.clear();
    const made = fabric(plan, f), art = new Pile(), put = (list: typeof made, sel?: Sel, shadow = true) => { if (list.length) v.shell.add(this.skin(list.map((x) => ({ ...x, face: x.kind === "floor" ? p.boards : x.kind === "rail" ? p.face : x.mat === "floor_wood" ? p.boards : p.wall, line: x.kind === "floor" ? null : p.line })), sel, shadow)); };
    put(made.filter((x) => x.kind === "slab"));
    put(made.filter((x) => x.kind === "floor"), undefined, false);
    put(made.filter((x) => x.kind === "rail" && !x.id));
    for (const d of f.decks ?? []) put(made.filter((x) => x.id === d.id), { kind: "deck", id: d.id });

    const inRoom = (q: Pt) => s.rooms.some((r) => inside(q, r.poly) && !r.holes.some((h) => inside(q, h)));
    for (const w of s.walls.values()) {
      const { foot, h } = wallSpan(f, w), ends: WallView["ends"] = [], x = wallSolid(w, f.openings, h, turns), group = new Group(), fit = new Group();
      const isTop = ([a, b]: [V3, V3]) => a[2] > h - 1 && b[2] > h - 1;
      group.add(this.skin([{ solid: { faces: x.faces, edges: x.edges.filter((e) => !isTop(e)) }, mat: "wall", face: p.wall, line: edge }, ...(foot < 0 ? [{ solid: raise(w.poly, foot, 0), mat: "wall", face: p.wall, line: edge }] : [])], { kind: "wall", id: w.wall.id }));
      const top = this.look === "real" ? null : fat(x.edges.filter(isTop), this.mats.thick);
      if (top) group.add(top);
      for (const o of f.openings) if (o.wall === w.wall.id) {
        const g = this.door(w, o, h);
        v.doors.set(o.id, g);
        fit.add(g);
        // Door swings stay on the floor whatever the wall does.
        if (this.look !== "real") for (const l of openingArt(w, o).lines) if (l.pts.length > 6) for (let i = 0; i + 1 < l.pts.length; i++) { const [a, b] = [l.pts[i], l.pts[i + 1]], m = add(a, sub(b, a), 0.55); art.lines([[[a[0], a[1], 6], [m[0], m[1], 6]]], p.lineDim); }
      }
      group.add(fit);
      // The cut end of a wall, for when its neighbours are out of the way.
      if (this.look !== "real") for (const [corner, i] of [[w.wall.a, 0], [w.wall.b, 1]] as const) {
        const [l, r] = [w.left[i], w.right[i]], up = (q: Pt, z: number): V3 => [q[0], q[1], z], cap = new Group();
        cap.add(new LineSegments(new Pile().lines([[up(l, 0), up(l, h)], [up(r, 0), up(r, h)]], edge).line(), this.mats.line));
        const t = fat([[up(l, h), up(r, h)]], this.mats.thick);
        if (t) cap.add(t);
        cap.visible = false;
        group.add(cap);
        ends.push({ corner, cap });
      }
      const mid = add(w.a, w.u, w.len / 2), one = inRoom(add(mid, w.n, w.wall.t / 2 + 60)), two = inRoom(add(mid, w.n, -w.wall.t / 2 - 60));
      const k = heights.get(w.wall.id) ?? 1;
      v.walls.push({ id: w.wall.id, group, fit, mid, n: w.n, out: one !== two ? (one ? [-w.n[0], -w.n[1]] : w.n) : null, inner: one && two, foot, h, k, ends });
      group.scale.y = k; fit.visible = k > 0.5;
      v.shell.add(group);
    }
    for (const j of s.joints) if (Math.abs(area(j)) > 1) {
      const c = j.reduce((a, q) => add(a, q, 1 / j.length), [0, 0] as Pt), by = [...s.walls.values()].filter((w) => Math.min(dist(w.a, c), dist(w.b, c)) < w.wall.t * 1.5 + 50).map((w) => w.wall.id), near = v.walls.filter((w) => by.includes(w.id));
      // As high as its second tallest wall: one wall on its own ends at its cut.
      const h = near.map((w) => w.h).sort((a, b) => b - a)[Math.min(1, near.length - 1)] ?? f.height, mesh = this.skin([{ solid: raise(j, Math.min(0, ...near.map((w) => w.foot)), h, false), mat: "wall", face: p.wall }]);
      v.joints.push({ mesh, by, h });
      v.shell.add(mesh);
    }
    if (art.hasLines) v.shell.add(new LineSegments(art.line(), this.mats.line));
  }
  private solid(pile: Pile): Group {
    const node = new Group();
    if (pile.hasFaces) { const m = new Mesh(pile.mesh(), this.mats.face); m.receiveShadow = true; node.add(m); }
    if (pile.hasLines) node.add(new LineSegments(pile.line(), this.mats.line));
    return node;
  }

  private outside(plan: Plan): void {
    wipe(this.ground);
    const p = this.p;
    const real = this.look === "real";
    [...plan.areas].sort((a, b) => Math.abs(area(b.pts)) - Math.abs(area(a.pts))).forEach((a, n) => {
      const z = -9 + Math.min(n, 12) * 0.5, top = plate(a.pts as Pt[], [], z - 1, z).filter((t) => t.every((q) => q[2] === z));
      if (real) return void this.ground.add(this.skin([{ solid: { faces: top, edges: [] }, mat: a.kind, face: p.area }], undefined, false));
      const up = (q: Pt): V3 => [q[0], q[1], z + 0.2], lines = new Pile(), pts = a.pts as Pt[];
      lines.lines(pts.map((q, i): [V3, V3] => [up(q), up(pts[(i + 1) % pts.length])]), p.areaLine);
      const faint = p.areaLine.clone().lerp(p.back, 0.45), rows = a.kind === "decking" ? hatch(pts, 145, false) : a.kind === "patio" ? [...hatch(pts, 600, false), ...hatch(pts, 600, true)] : [];
      lines.lines(rows.map(([q, r]) => [up(q), up(r)]), faint);
      lines.faces(top, p.area);
      this.ground.add(this.solid(lines));
    });
    const b = bounds(extent(plan, plan.floors[0])) ?? [0, 0, 8000, 6000], cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2, R = Math.max(12000, Math.hypot(b[2], b[3]) * 0.9), sunk = shapes(plan.floors[0]).outer.filter((o) => Math.abs(area(o)) > 1e5);
    if (this.look !== "flat") {
      // The land, with a hole where the building is so a sunken floor isn't buried.
      const edge = Array.from({ length: 64 }, (_, i): Pt => { const a = (i / 64) * Math.PI * 2; return [cx + Math.cos(a) * R * 1.5, cy + Math.sin(a) * R * 1.5]; }), near = new Pile().faces(plate(edge, sunk.filter((o) => o.every((q) => inside(q, edge))), -13, -12).filter((t) => t.every((q) => q[2] === -12)), p.area).mesh(), far = new RingGeometry(R * 1.5 * M, R * (real ? 9 : 4) * M, 64, 6).rotateX(-Math.PI / 2).toNonIndexed().translate(cx * M, -0.012, cy * M);
      const land = real ? realMaterial(true) : new ShadowMaterial({ opacity: 0.5 });
      // Well behind the paving that lies on it, however far away you are.
      if (real) Object.assign(land, { polygonOffset: true, polygonOffsetFactor: 6, polygonOffsetUnits: 400 });
      far.deleteAttribute("uv"); near.deleteAttribute("color");
      for (const g of [near, far]) {
        if (real) { cover(g, "ground"); const c = g.getAttribute("color"), q = g.getAttribute("position"); if (g === far) for (let i = 0; i < c.count; i++) c.setW(i, Math.max(0, 1 - (Math.hypot(q.getX(i) - cx * M, q.getZ(i) - cy * M) / (R * M) - 1.5) / 7.4) ** 2); }
        const m = new Mesh(g, land);
        m.receiveShadow = true; m.renderOrder = -5;
        this.ground.add(m);
      }
    } else {
      // A metre grid that fades out, so the plan sits on something.
      const pos: number[] = [], col: number[] = [], c = new Color(), dot_ = (x: number, y: number) => { pos.push(x * M, -0.014, y * M); c.copy(p.back).lerp(p.grid, 0.55 * Math.max(0, 1 - dist([x, y], [cx, cy]) / R) ** 1.3); col.push(c.r, c.g, c.b); };
      const bare = (x: number, y: number) => sunk.some((o) => inside([x, y], o)), step = 1000, x0 = Math.ceil((cx - R) / step) * step, y0 = Math.ceil((cy - R) / step) * step, seg = step * 2;
      for (let x = x0; x <= cx + R; x += step) for (let y = y0; y < cy + R; y += seg) if (!bare(x, y + step)) { dot_(x, y); dot_(x, y + seg); }
      for (let y = y0; y <= cy + R; y += step) for (let x = x0; x < cx + R; x += seg) if (!bare(x + step, y)) { dot_(x, y); dot_(x + seg, y); }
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
    let moving = this.swing(dt);
    s.plan.floors.forEach((f, n) => {
      const v = this.floors.get(f.id)!, show = on(n), y = (floorBase(s.plan, f.id) + (s.lift && s.camera !== "walk" ? n * 3200 : 0)) * M;
      if (show && !v.on) { v.y = y + (calm() || !this.last ? 0 : 0.8); this.gl.shadowMap.needsUpdate = true; }
      v.on = v.group.visible = show;
      v.roof.visible = roof;
      v.ceil.visible = s.camera === "walk";
      if (Math.abs(v.y - y) > 0.001) { v.y += (y - v.y) * k; moving = true; this.gl.shadowMap.needsUpdate = true; } else v.y = y;
      v.group.position.y = v.y;
      if (!show) return;
      const covered = roof && n === s.plan.floors.length - 1 && !s.lift && v.roof.children.length > 0, open = !s.cut && (s.lift || ((n === at || f.id === hostFloor(s.plan, s.plan.floors[at]).id) && !covered)) || (!s.cut && s.levels === "all" && !covered && n === s.plan.floors.length - 1);
      // A tall room's walls reach past the level being looked at: they come down to it, not to the ground.
      const knee = LOW + (open || n >= at ? 0 : floorBase(s.plan, s.plan.floors[at].id) - floorBase(s.plan, f.id)), tall = !s.cut && !s.lift && !covered && n < at;
      for (const w of v.walls) {
        let low = s.walls === "low" && !s.cut;
        if (s.walls === "auto" && s.camera !== "walk" && (open || (tall && w.h > knee)) && this.pose.el < 80) {
          const to = sub(from, w.mid), l = Math.hypot(...to) || 1, was = w.k < 0.5 ? 0.06 : 0;
          if (w.out) low = dot(to, w.out) / l > 0.12 - was;
          else if (w.inner) low = this.pose.el < 24 + was * 60 && Math.abs(dot(to, w.n)) / l > 0.6 - was;
        }
        const want = low && s.camera !== "walk" && (open || n >= at || w.h > knee) ? Math.min(1, knee / w.h) : 1;
        if (Math.abs(w.k - want) > 0.002) { w.k += (want - w.k) * k; moving = true; this.gl.shadowMap.needsUpdate = true; } else w.k = want;
        w.group.scale.y = w.k;
        w.fit.visible = w.k > 0.6;
      }
      for (const w of v.walls) for (const e of w.ends) e.cap.visible = w.k > 0.1 && v.walls.every((o) => o === w || o.k < w.k - 0.02 || !o.ends.some((q) => q.corner === e.corner));
      // The core of a junction goes down with the walls round it; one wall on its own ends at its cut.
      for (const j of v.joints) j.mesh.scale.y = Math.max(0.01, v.walls.filter((w) => j.by.includes(w.id)).map((w) => (w.k * w.h) / j.h).sort((a, b) => b - a)[1] ?? 1);
    });
    return moving;
  }

  /** Moves doors, drawers and lids on their way, and puts models that have arrived in their places. */
  private swing(dt: number): boolean {
    const s = this.state!, touched = new Set<string>();
    let moving = false;
    for (const [key, v] of this.ajar) {
      const want = s.open.has(key) ? 1 : 0;
      if (v === want) { if (!want) this.ajar.delete(key); continue; }
      const next = calm() ? want : clamp(v + (want ? dt : -dt) / OPENING, 0, 1);
      this.ajar.set(key, next);
      touched.add(key.split("#")[0]);
      if (next !== want) moving = true;
    }
    if (touched.size || this.late.size) this.gl.shadowMap.needsUpdate = true;
    const loose = new Map([...this.floors.values()].flatMap((v) => [...touched].flatMap((t) => { const x = v.seen.get(t); return x ? [[x, !!x.node.userData.loose] as const] : []; })));
    for (const [id, v] of this.floors) {
      for (const t of touched) { const x = v.seen.get(t); if (x) this.items.pose(x.node, this.openness); (v.doors.get(t)?.userData.pose as (() => void) | undefined)?.(); }
      if (!this.late.size) continue;
      const f = s.plan.floors.find((x) => x.id === id)!;
      for (const x of v.seen.values()) if (this.late.has(x.def.id)) { const at = x.node.parent, node = this.items.node(s.plan, f, x.i, x.def, this.openness); x.node.removeFromParent(); at?.add(node); x.node = node; }
    }
    if (this.late.size) { this.late.clear(); this.mark(); this.drawGhost(); } else if ([...loose].some(([x, was]) => was !== !!x.node.userData.loose)) this.mark();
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
        const lines = this.items.kit(x.def, x.i)?.dress[x.node.userData.loose ? "still" : "outline"](), l = lines && outlineOf(lines, mat);
        if (!l) return;
        l.matrixAutoUpdate = false;
        l.matrix.copy(x.node.matrix);
        return void this.marks.add(l);
      }
      const edges: [V3, V3][] = [], sh = shapes(f);
      if (sel.kind === "wall") { const w = sh.walls.get(sel.id); if (w) { const { foot, h } = wallSpan(f, w); edges.push(...raise(w.poly, foot, h).edges); } }
      if (sel.kind === "opening") { const o = f.openings.find((q) => q.id === sel.id), w = o && sh.walls.get(o.wall); if (o && w) edges.push(...raise([along(w, o.at - o.w / 2, w.wall.t / 2 + 5), along(w, o.at + o.w / 2, w.wall.t / 2 + 5), along(w, o.at + o.w / 2, -w.wall.t / 2 - 5), along(w, o.at - o.w / 2, -w.wall.t / 2 - 5)], o.sill, o.sill + o.h).edges); }
      if (sel.kind === "stair") { const x = f.stairs.find((q) => q.id === sel.id); if (x) { const z = stairZ(f, x); edges.push(...stairSolid(x, stairRise(s.plan, f, x)).edges.map(([a, b]): [V3, V3] => [[a[0], a[1], a[2] + z], [b[0], b[1], b[2] + z]])); } }
      if (sel.kind === "roof") { const r = s.plan.roofs.find((q) => q.id === sel.id); if (r) edges.push(...roofSolid(r).cover.edges.map(([a, b]): [V3, V3] => [[a[0], a[1], a[2] + (r.z ?? f.height)], [b[0], b[1], b[2] + (r.z ?? f.height)]])); }
      if (sel.kind === "room" || sel.kind === "area" || sel.kind === "deck") {
        const poly = polyOf(s.plan, f, sel), room = sel.kind === "room" ? sh.rooms.find((r) => r.key === sel.id) : undefined, z = sel.kind === "deck" ? f.decks?.find((d) => d.id === sel.id)?.z ?? 0 : room?.info?.level ?? 0;
        if (!poly) return;
        poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length]; edges.push([[a[0], a[1], z + 8], [b[0], b[1], z + 8]]); });
        if (mat === this.mats.pick) { const m = new Mesh(new Pile().faces(plate(poly, [], z + 4, z + 7).filter((t) => t.every((q) => q[2] === z + 7)), this.p.accent).mesh(), this.mats.soft); m.renderOrder = 1; this.marks.add(m); }
      }
      const l = fat(edges, mat);
      if (l) this.marks.add(l);
    };
    if (s.hover && !s.sel.some((x) => x.id === s.hover!.id)) outline(s.hover, this.mats.hover);
    for (const x of s.sel) { outline(x, this.mats.pick); const i = x.kind === "item" && s.plan.floors.find((g) => g.id === s.floor)?.items.find((q) => q.id === x.id); if (i && !MODELS[i.def]) outline(x, this.mats.ghost); }
    const ring = this.ring();
    if (ring) {
      const pts: [V3, V3][] = [], at = (a: number): V3 => [ring.c[0] + Math.cos(a) * ring.r, ring.c[1] + Math.sin(a) * ring.r, ring.z + 10];
      for (let i = 0; i < 96; i++) pts.push([at((i / 96) * Math.PI * 2), at(((i + 0.55) / 96) * Math.PI * 2)]);
      const circle = new LineSegments(new Pile().lines(pts, this.p.accent).line(), this.mats.over); circle.renderOrder = 5; this.marks.add(circle);
      const dot = (at: Pt, z: number, id: string, size = 0.06) => {
        const m = new Mesh(new SphereGeometry(size, 20, 12), new MeshBasicMaterial({ color: this.p.accent, depthTest: false, transparent: true, toneMapped: false }));
        m.renderOrder = 6;
        m.position.set(at[0] * M, z * M, at[1] * M);
        m.userData.knob = id;
        this.marks.add(m);
      };
      dot(ring.knob, ring.z + 10, "turn");
      for (const h of ring.sides) dot(h.at, h.z, h.id, 0.045);
    }
  }
  /** What's round one selected item: a ring for turning it, and a dot on each side and the top for its size. */
  ring(): { c: Pt; r: number; z: number; knob: Pt; id: string; sides: { id: string; at: Pt; z: number }[] } | null {
    const s = this.state;
    if (!s || s.sel.length !== 1 || s.sel[0].kind !== "item" || s.camera === "walk") return null;
    const f = s.plan.floors.find((x) => x.id === s.floor), i = f?.items.find((x) => x.id === s.sel[0].id);
    if (!i || i.locked || i.roof) return null;
    const def = defOf(s.plan, i), z = i.z ?? def.z ?? 0, r = Math.hypot(i.w, i.d) / 2 + 180, a = ((i.rot + 90) * Math.PI) / 180, side = (x: number, y: number): Pt => { const t = (i.rot * Math.PI) / 180; return [i.x + x * Math.cos(t) - y * Math.sin(t), i.y + x * Math.sin(t) + y * Math.cos(t)]; };
    return { c: [i.x, i.y], r, z, knob: [i.x + Math.cos(a) * r, i.y + Math.sin(a) * r], id: i.id, sides: [{ id: "n", at: side(0, -i.d / 2), z: z + i.h / 2 }, { id: "e", at: side(i.w / 2, 0), z: z + i.h / 2 }, { id: "s", at: side(0, i.d / 2), z: z + i.h / 2 }, { id: "w", at: side(-i.w / 2, 0), z: z + i.h / 2 }, { id: "h", at: [i.x, i.y], z: z + i.h }] };
  }
  /** What's being placed from the library. */
  private drawGhost(): void {
    wipe(this.ghost);
    const s = this.state!, d = s.draft, f = s.plan.floors.find((x) => x.id === s.floor)!;
    if (d?.is !== "item") return;
    const def = this.placing ?? defOf(s.plan, d.i), node = this.items.node(s.plan, f, d.i, def, () => 0), lines = this.items.kit(def, d.i)?.dress.outline();
    this.ghost.add(node);
    if (!lines) return;
    const l = outlineOf(lines, this.mats.pick);
    l.matrixAutoUpdate = false;
    l.matrix.copy(node.matrix);
    node.traverse((x) => { x.castShadow = false; });
    this.ghost.add(l);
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
  /** Where a pointer is level with something: how high, on the upright through a point that faces the camera. */
  heightOver(x: number, y: number, at: Pt): number | null {
    const c = new Vector3(at[0] * M, 0, at[1] * M), away = new Vector3().subVectors(this.cam.position, c).setY(0).normalize(), hit_ = this.ray(x, y).ray.intersectPlane(new Plane().setFromNormalAndCoplanarPoint(away, c), new Vector3());
    return hit_ && hit_.distanceTo(this.cam.position) < 380 + this.pose.dist ? (hit_.y - (this.floors.get(this.state!.floor)?.y ?? 0)) / M : null;
  }
  pick(x: number, y: number): Picked | null {
    const s = this.state!, r = this.ray(x, y), things: Object3D[] = [];
    for (const f of this.floors.values()) if (f.group.visible) f.group.traverseVisible((o) => { if (o instanceof Mesh && !(o instanceof LineSegments2)) things.push(o); });
    // What has been cut away isn't there to be clicked.
    const hit = r.intersectObjects(things, false).find((h) => !s.cut || this.plane.distanceToPoint(h.point) >= 0);
    if (hit) {
      let o: Object3D | null = hit.object, sel: Sel | undefined, node: Object3D | null = null;
      while (o && !sel) { sel = o.userData.sel as Sel | undefined; node = o; o = o.parent; }
      const floor = [...this.floors].find(([, v]) => { let q: Object3D | null = hit.object; while (q && q !== v.group) q = q.parent; return !!q; })![0];
      return { sel: sel ?? null, floor, at: [hit.point.x / M, hit.point.z / M], z: (hit.point.y - this.floors.get(floor)!.y) / M, part: sel && node ? this.partOf(s.plan, floor, sel, node as Group, hit) : null, far: hit.distance };
    }
    const at = this.onPlane(x, y, 0, s.plan.floors[0].id);
    return at && { sel: null, floor: s.plan.floors[0].id, at, z: 0, part: null, far: 1e9 };
  }
  private partOf(plan: Plan, floor: string, sel: Sel, node: Group, hit: Intersection): string | null {
    if (sel.kind === "opening") { const o = plan.floors.find((f) => f.id === floor)?.openings.find((q) => q.id === sel.id); return o && opens(o.kind) ? o.id : null; }
    if (sel.kind !== "item") return null;
    const g = this.items.partAt(node, hit.object as Mesh, hit.faceIndex ?? 0);
    return g === null ? null : partKey(sel.id, g);
  }
  /** The keys of everything on an item that opens. */
  partsOf(id: string): string[] { for (const v of this.floors.values()) { const k = v.seen.get(id)?.node.userData.kit; if (k) return k.dress.moves.map((m: { group: number }) => partKey(id, m.group)); } return []; }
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
  /** Turns your head with the mouse, at once: easing into it would feel like wading. */
  turnHead(dx: number, dy: number): void {
    if (this.sweep) return;
    const turn = (p: Pose): Pose => ({ ...p, az: p.az - dx * 0.11, el: clamp(p.el + dy * 0.11, -85, 85) });
    this.goal = turn(this.goal); this.pose = turn(this.pose);
    this.wake();
  }
  /** Walks to a spot that was clicked. */
  goTo(at: Pt, z = 0, floor = this.state!.floor): void { const h = this.heightAt(at, Math.max(this.goal.y - EYE, (this.floors.get(floor)?.y ?? 0) + z * M)); this.fly({ ...this.goal, x: at[0] * M, z: at[1] * M, y: h + EYE }, clamp(dist(at, [this.goal.x / M, this.goal.z / M]) * 0.28, 350, 1400)); }

  key(k: string, down: boolean): void { if (down) this.keys.add(k); else this.keys.delete(k); this.wake(); }
  stop(): void { this.keys.clear(); }
  /** The highest level at or under a height. */
  private floorAt(y: number): Floor { const s = this.state!; return s.plan.floors.map((f) => ({ f, z: floorBase(s.plan, f.id) * M })).filter((x) => x.z <= y + 0.35).sort((a, b) => b.z - a.z)[0]?.f ?? s.plan.floors[0]; }
  private blocked(p: Pt, f: Floor): boolean {
    const plan = this.state!.plan, host = hostFloor(plan, f);
    for (const g of host === f ? [f] : [f, host]) for (const w of shapes(g).walls.values()) {
      const q = sub(p, w.a), s = dot(q, w.u), o = Math.abs(dot(q, w.n));
      if (s < -REACH || s > w.len + REACH || o > w.wall.t / 2 + REACH) continue;
      const way = g === f ? f.openings.find((x) => x.wall === w.wall.id && x.sill < 200 && !["fixed", "bay", "full", "strip"].includes(x.kind) && Math.abs(s - x.at) < x.w / 2 - 60) : undefined;
      if (!way) return true;
      // Walking up to a shut door opens it.
      if (opens(way.kind) && !this.state!.open.has(way.id) && this.walking) this.onPush(way.id);
    }
    return (f.decks ?? []).some((d) => this.rails(plan, f, d).some(([a, b]) => onSegment(p, a, b).d < 140));
  }
  private railsOf = new WeakMap<object, { plan: Plan; runs: [Pt, Pt][] }>();
  private rails(plan: Plan, f: Floor, d: NonNullable<Floor["decks"]>[number]): [Pt, Pt][] {
    const had = this.railsOf.get(d);
    if (had?.plan === plan) return had.runs;
    const runs = railRuns(plan, f, d);
    this.railsOf.set(d, { plan, runs });
    return runs;
  }
  /** What's underfoot, near the height you're at: a floor, a platform, or a step of a stair. */
  private heightAt(p: Pt, now: number): number {
    const s = this.state!, spots: number[] = [];
    for (const f of s.plan.floors) {
      const base = floorBase(s.plan, f.id);
      for (const x of f.stairs) for (const t of stairSteps(x, stairRise(s.plan, f, x))) if (inside(p, t.poly)) spots.push((base + stairZ(f, x) + t.top) * M);
      if (floored(s.plan, f, p)) spots.push((base + groundAt(f, p)) * M);
    }
    const near = spots.filter((h) => h <= now + 0.45);
    return near.length ? Math.max(...near) : spots.length ? Math.min(...spots) : now;
  }
  private onStair(p: Pt, y: number): boolean { const s = this.state!; return s.plan.floors.some((f) => { const at = (floorBase(s.plan, f.id)) * M; return y > at + 0.05 && f.stairs.some((x) => stairSteps(x, stairRise(s.plan, f, x)).some((t) => inside(p, t.poly) && Math.abs((stairZ(f, x) + t.top) * M + at - y) < 0.02)); }); }
  private step(p: Pose, dx: number, dz: number): Pose {
    const f = this.floorAt(p.y - EYE), here: Pt = [p.x / M, p.z / M], stuck = this.blocked(here, f), ok = (q: Pt) => stuck || !this.blocked(q, f);
    // Sliding along a wall beats stopping dead at it.
    const q = ([[dx, dz], [dx, 0], [0, dz]] as Pt[]).map((d): Pt => [here[0] + d[0] / M, here[1] + d[1] / M]).find(ok) ?? here, y = this.heightAt(q, p.y - EYE);
    // Never through the ceiling of a low room. A stair goes up through a hole in it, so there you stay upright.
    if (this.onStair(q, y)) return { ...p, x: q[0] * M, z: q[1] * M, y: y + EYE };
    return { ...p, x: q[0] * M, z: q[1] * M, y: y + Math.min(EYE, Math.max(0.9, (ceilingAt(f, q) * M + floorBase(this.state!.plan, f.id) * M) - y - 0.12)) };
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
        const has = (...k: string[]) => k.some((x) => this.keys.has(x)), f = (has("w", "arrowup") ? 1 : 0) - (has("s", "arrowdown") ? 1 : 0), r = (has("d", "arrowright") ? 1 : 0) - (has("a", "arrowleft") ? 1 : 0), v = (has("shift") ? 5 : 2.6) * dt, a = (this.goal.az * Math.PI) / 180;
        if (f || r) this.goal = this.step(this.goal, (-Math.sin(a) * f + Math.cos(a) * r) * v, (-Math.cos(a) * f - Math.sin(a) * r) * v);
        moving = true;
      }
      const g = this.goal, p = this.pose, gap = Math.abs(g.x - p.x) + Math.abs(g.y - p.y) + Math.abs(g.z - p.z) + Math.abs(g.az - p.az) / 20 + Math.abs(g.el - p.el) / 20 + Math.abs(g.dist - p.dist) / Math.max(1, g.dist);
      if (gap > 0.0008) { const k = calm() ? 1 : 1 - Math.exp(-dt * 20); this.pose = { x: p.x + (g.x - p.x) * k, y: p.y + (g.y - p.y) * k, z: p.z + (g.z - p.z) * k, az: p.az + (g.az - p.az) * k, el: p.el + (g.el - p.el) * k, fov: g.fov, dist: p.dist + (g.dist - p.dist) * k }; moving = true; } else this.pose = g;
    }
    aim(this.cam, this.pose, this.w / this.h);
    this.slice();
    if (this.settle(dt)) moving = true;
    const y = this.floors.get(this.state.floor)?.y ?? 0;
    this.marks.position.y = this.ghost.position.y = y;
    // The dots keep their size on screen.
    for (const k of this.marks.children) if (k.userData.knob) k.scale.setScalar(Math.max(0.2, ((sizeOf(this.pose) / this.h) * 7) / 0.06));
    this.gl.render(this.scene, this.cam);
    this.onFrame();
    this.last = moving ? t : 0;
    if (moving) this.wake(); else this.onRest();
  };
  /** Cuts the building open. What's nearer than the cut isn't drawn. */
  private slice(): void {
    const s = this.state!, c = s.cut;
    if (!c) { if (this.mats.face.clippingPlanes) cutBy(this.mats, null); return; }
    const b = bounds(s.plan.floors.flatMap((f) => [...shapes(f).walls.values()].flatMap((w) => w.poly))) ?? [0, 0, 8000, 6000], top = Math.max(...s.plan.floors.map((f) => floorBase(s.plan, f.id) + f.height)) + 2500, k = clamp(c.at, 0.01, 0.99);
    if (c.side === "top") this.plane.set(new Vector3(0, -1, 0), top * (1 - k) * M);
    else {
      // Taken off whichever side you're looking from, so you always see in.
      const x = c.side === "side", eye = back(this.pose), from = (x ? eye.x : eye.z) >= 0 ? 1 : -1, lo = (x ? b[0] : b[1]) - 50, hi = lo + (x ? b[2] : b[3]) + 100, at = from > 0 ? hi - (hi - lo) * k : lo + (hi - lo) * k;
      this.plane.set(new Vector3(x ? -from : 0, 0, x ? 0 : -from), from * at * M);
    }
    if (!this.mats.face.clippingPlanes) cutBy(this.mats, [this.plane]);
  }
  /** The view as a picture, at a chosen width, without the marks round what's selected. */
  async picture(width: number, type = "image/png", look: Look = this.look): Promise<Blob> {
    const k = width / this.w, was = this.gl.getPixelRatio(), mine = this.look;
    if (look !== mine) { this.dress(look); this.slice(); for (let i = 0; i < 60 && this.settle(0.05); i++); }
    this.marks.visible = this.ghost.visible = false;
    this.gl.setPixelRatio(k); this.gl.setSize(this.w, this.h, false);
    this.gl.render(this.scene, this.cam);
    const blob = await new Promise<Blob | null>((done) => this.gl.domElement.toBlob(done, type, 0.92));
    this.marks.visible = this.ghost.visible = true;
    this.gl.setPixelRatio(was); this.gl.setSize(this.w, this.h, false);
    if (look !== mine) this.dress(mine);
    this.wake();
    if (!blob) throw new Error("The picture couldn't be made.");
    return blob;
  }
  /** For checks and speed tests. */
  get info() { return { calls: this.gl.info.render.calls, triangles: this.gl.info.render.triangles, moving: !!this.raf }; }

  dispose(): void {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.scene.traverse((o) => { if (o instanceof Mesh || o instanceof LineSegments) o.geometry.dispose(); });
    this.items.drop();
    this.lights.dispose();
    if (this.mats) Object.values(this.mats).forEach((m) => m.dispose());
    this.gl.dispose();
  }
}

/** A rigid move of plan points as a matrix for things already turned into metres. */
function affine(f: (p: V3) => V3, out: Matrix4): Matrix4 {
  const v = (p: V3) => { const q = f(p); return new Vector3(q[0] * M, q[2] * M, q[1] * M); }, o = v([0, 0, 0]);
  return out.makeBasis(v([1000, 0, 0]).sub(o), v([0, 0, 1000]).sub(o), v([0, 1000, 0]).sub(o)).setPosition(o);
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
