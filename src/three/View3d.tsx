import { useEffect, useRef, useState, type PointerEvent as RPE } from "react";
import { Button, EmptyState, Kbd, usePhone } from "hexium";
import type { Plan } from "../../shared/plan.ts";
import { editItems, turnSel, withGroups, type Sel } from "../editor/ops.ts";
import { dragHandle } from "../editor/handles.ts";
import { dragSel, itemAt, placeItem, snapping } from "../editor/stage-tools.ts";
import { useEd, useEditor } from "../editor/store.ts";
import { fmt } from "../geometry/units.ts";
import { opens } from "../geometry/joinery.ts";
import { dist, mod, type Pt } from "../geometry/vec.ts";
import { shapes } from "../geometry/walls.ts";
import { hit } from "../editor/ops.ts";
import { usePrefs } from "../prefs";
import { World, type Picked } from "./world.ts";

type Gesture =
  | { is: "turn" | "pan"; last: Pt; from: Pt; moved: boolean; hit: Picked | null; shift: boolean }
  | { is: "drag"; from: Pt; at: Pt; z: number; base: Plan; sel: Sel[]; hit: Picked; shift: boolean; moved: boolean }
  | { is: "ring"; base: Plan; c: Pt; z: number; start: number }
  | { is: "size"; base: Plan; side: string; z: number; c: Pt }
  | { is: "pinch"; d: number; mid: Pt };

/** How near you have to be to open something when walking, in metres. */
const ARM = 3.2;
const WALK = ["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", "shift"];

export default function View3d() {
  const ed = useEditor(), phone = usePhone(), { shade, roomLabels, theme, units, walk } = usePrefs(), mouse = walk === "mouse" && !phone;
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), tags = useRef<HTMLDivElement>(null), world = useRef<World | null>(null), g = useRef<Gesture | null>(null), fingers = useRef(new Map<number, Pt>());
  const [broken, setBroken] = useState(false), [over, setOver] = useState(false), [grab, setGrab] = useState(false), [locked, setLocked] = useState(false), [near, setNear] = useState<string | null>(null), [tip, setTip] = useState<{ at: Pt; text: string } | null>(null);
  const plan = useEd((s) => s.plan), floorId = useEd((s) => s.floor), camera = useEd((s) => s.camera), lift = useEd((s) => s.lift), levels = useEd((s) => s.levels), open = useEd((s) => s.open);
  const mouseNow = useRef(mouse), nearNow = useRef<string | null>(null);
  mouseNow.current = mouse;
  const labelled = lift && camera !== "walk" ? plan.floors : plan.floors.filter((f) => f.id === floorId), covered = levels === "all" && !lift && plan.roofs.length > 0, rooms = roomLabels && !covered && camera !== "walk" ? labelled.flatMap((f) => shapes(f).rooms.filter((r) => r.name).map((r) => ({ key: `${f.id}:${r.key}`, name: r.name, at: r.at, area: r.area, floor: f.id }))) : [];
  const roomsNow = useRef(rooms);
  roomsNow.current = rooms;

  useEffect(() => {
    let w: World;
    try { w = new World(box.current!, canvas.current!); } catch { setBroken(true); return; }
    world.current = w;
    const node = box.current!, size = () => w.resize(node.clientWidth, node.clientHeight), watch = new ResizeObserver(size);
    size();
    watch.observe(node);
    // Walking: what's under the cross in the middle, if it opens and is within reach.
    let looked = 0;
    const reach = () => {
      const t = performance.now();
      if (!w.walking || document.pointerLockElement !== node) { if (nearNow.current) { nearNow.current = null; setNear(null); } return; }
      if (t - looked < 90) return;
      looked = t;
      const h = w.pick(node.clientWidth / 2, node.clientHeight / 2), part = h?.part && h.far < ARM ? h.part : null;
      if (part !== nearNow.current) { nearNow.current = part; setNear(part); }
    };
    ed.partsOf = (x) => { if (x.kind === "opening") { const o = ed.state.plan.floors.flatMap((f) => f.openings).find((q) => q.id === x.id); return o && opens(o.kind) ? [o.id] : []; } return x.kind === "item" ? w.partsOf(x.id) : []; };
    ed.picture = (width, real) => w.picture(width, "image/png", real ? "real" : undefined);
    w.onPush = (key) => { if (!ed.state.open.has(key)) queueMicrotask(() => ed.toggle([key])); };
    const catchMouse = () => { if (mouseNow.current && document.pointerLockElement !== node) void Promise.resolve(node.requestPointerLock()).catch(() => undefined); };
    const onLock = () => { const on = document.pointerLockElement === node; setLocked(on); if (!on) w.stop(); w.wake(); }, onMouse = (e: MouseEvent) => { 
      // Browsers now and then report a jump of hundreds of pixels nobody made.
      if (document.pointerLockElement === node && Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) w.turnHead(e.movementX, e.movementY);
    };
    document.addEventListener("pointerlockchange", onLock); document.addEventListener("mousemove", onMouse);
    w.onFrame = () => {
      reach();
      const list = tags.current?.children;
      if (!list) return;
      // Names stand on a thin line, shorter the more it's seen from above.
      const rise = 54 * Math.cos((w.pose.el * Math.PI) / 180) ** 0.6, up = Number.isFinite(rise) ? rise : 0;
      // Biggest rooms first: a name that would land on another one waits until there's space.
      const taken: number[][] = [];
      [...roomsNow.current.keys()].sort((a, b) => roomsNow.current[b].area - roomsNow.current[a].area).forEach((i) => {
        const r = roomsNow.current[i], el = list[i] as HTMLElement | undefined;
        if (!el) return;
        const top = w.project(r.at, w.topOf(r.floor) * Math.min(1, up / 30), r.floor), foot = w.project(r.at, 0, r.floor), y = Math.min(top.y, foot.y) - up * 0.4;
        el.style.transform = `translate(${top.x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        (el.lastElementChild as HTMLElement).style.height = `${Math.max(0, foot.y - y).toFixed(1)}px`;
        // About 8 px a letter: measuring would make the page lay itself out on every frame.
        const gap = el.classList.contains("is-on") ? 0 : 8, half = r.name.length * 4.1, spot = [top.x - half, y - 16, top.x + half, y];
        const clear = foot.ahead && !taken.some((o) => spot[0] - gap < o[2] && spot[2] + gap > o[0] && spot[1] - gap < o[3] && spot[3] + gap > o[1]);
        if (clear) taken.push(spot);
        el.classList.toggle("is-on", clear && !g.current?.is.startsWith("dr"));
      });
    };
    // Snapping and the way back to 2D both need to know what's in view.
    w.onRest = () => { looked = 0; reach(); if (!w.walking && ed.state.mode === "3d") { const v = w.view2d, o = ed.state.view; if (Math.abs(v.cx - o.cx) + Math.abs(v.cy - o.cy) > 1 || Math.abs(v.k / o.k - 1) > 0.001) ed.set({ view: v }); } };
    const look = () => { w.placing = ed.state.placing; w.sync(ed.state); };
    let cam = ed.state.camera, seen = ed.state;
    const changed = () => { look(); if (ed.state.camera !== cam) { cam = ed.state.camera; w.stop(); w.view(cam, cam === "walk" ? 1100 : 700); if (cam === "walk") catchMouse(); else if (document.pointerLockElement === node) document.exitPointerLock(); }
      else if (!w.walking && (seen.levels !== ed.state.levels || seen.lift !== ed.state.lift || seen.floor !== ed.state.floor)) w.fit(700);
      seen = ed.state; };
    look();
    w.dress(getShade());
    w.from2d(ed.state.view);
    w.view(cam, 900);
    const stop = ed.subscribe(changed);
    const flatten = (e: Event) => {
      if (e.defaultPrevented) return;
      e.preventDefault();
      w.view("top", 480);
      setTimeout(() => ed.set({ mode: "2d", view: w.view2d, tool: "select", placing: null, draft: null, guides: [], hover: null, camera: ed.state.camera === "walk" || ed.state.camera === "top" ? "orbit" : ed.state.camera }), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 500);
    };
    const fit = () => w.fit(), zoom = (e: Event) => w.zoom((e as CustomEvent<number>).detail);
    const ghost = (e: Event) => {
      const { x, y, drop } = (e as CustomEvent<{ x: number; y: number; drop: boolean }>).detail, def = ed.state.placing;
      if (!def) return;
      const r = node.getBoundingClientRect(), at = x > r.left && x < r.right && y > r.top && y < r.bottom ? w.onPlane(x - r.left, y - r.top) : null;
      if (!at) return ed.set({ draft: null, guides: [], ...(drop ? { tool: "select", placing: null } : {}) });
      const { guides: _g, ...d } = itemAt(ed, def, at, false);
      if (drop) placeItem(ed, def, d.i); else ed.set({ draft: d });
    };
    const wheel = (e: WheelEvent) => { e.preventDefault(); const r = node.getBoundingClientRect(); w.zoom(Math.exp(-Math.max(-160, Math.min(160, e.deltaY * (e.deltaMode ? 20 : 1))) * (e.ctrlKey ? 0.01 : 0.0018)), e.clientX - r.left, e.clientY - r.top); };
    const key = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (e.type === "keyup") return w.key(k, false);
      if (w.walking && k === "e" && nearNow.current && !e.repeat) { ed.toggle([nearNow.current]); e.preventDefault(); e.stopImmediatePropagation(); return; }
      if (!w.walking || !WALK.includes(k) || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest("input,textarea,select,[role=menu],[role=dialog]")) return;
      w.key(k, true);
      if (k !== "shift") { e.preventDefault(); e.stopImmediatePropagation(); }
    };
    const blur = () => w.stop();
    addEventListener("pl:flatten", flatten); addEventListener("pl:fit", fit); addEventListener("pl:zoom", zoom); addEventListener("pl:ghost", ghost); addEventListener("blur", blur);
    addEventListener("keydown", key, true); addEventListener("keyup", key, true);
    node.addEventListener("wheel", wheel, { passive: false });
    (window as unknown as { __world?: World }).__world = import.meta.env.DEV ? w : undefined;
    return () => {
      if (document.pointerLockElement === node) document.exitPointerLock();
      document.removeEventListener("pointerlockchange", onLock); document.removeEventListener("mousemove", onMouse);
      ed.partsOf = () => []; ed.picture = () => Promise.reject(new Error("Open the 3D view first."));
      stop(); watch.disconnect(); w.dispose(); world.current = null;
      removeEventListener("pl:flatten", flatten); removeEventListener("pl:fit", fit); removeEventListener("pl:zoom", zoom); removeEventListener("pl:ghost", ghost); removeEventListener("blur", blur);
      removeEventListener("keydown", key, true); removeEventListener("keyup", key, true);
      node.removeEventListener("wheel", wheel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ed]);

  const shadeNow = useRef(shade);
  shadeNow.current = shade;
  function getShade() { return shadeNow.current; }
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    // The theme's colours land on the page just after this runs.
    const t = requestAnimationFrame(() => world.current?.dress(getShade()));
    return () => cancelAnimationFrame(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shade, theme]);
  useEffect(() => { const m = matchMedia("(prefers-color-scheme: dark)"), f = () => setTimeout(() => world.current?.dress(getShade()), 60); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  useEffect(() => { world.current?.wake(); }, [rooms.length, roomLabels]);

  /* ---------------------------------------------------------------- pointers */

  const local = (e: { clientX: number; clientY: number }): Pt => { const r = box.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  /** What a click means: the thing under it, or the room or ground there. */
  const meaning = (p: Picked | null): Sel | null => {
    if (!p) return null;
    if (p.sel) return p.sel;
    const f = ed.state.plan.floors.find((x) => x.id === p.floor)!, h = hit(ed.state.plan, f, p.at, 1, false);
    return h && (h.kind === "room" || h.kind === "area") ? h : null;
  };
  const down = (e: RPE) => {
    const w = world.current, at = local(e);
    if (!w) return;
    (document.activeElement as HTMLElement | null)?.blur?.();
    if (w.walking && mouse && e.pointerType === "mouse") {
      // The first click takes the mouse; after that a click uses what's in front of you.
      if (document.pointerLockElement !== box.current) void Promise.resolve(box.current!.requestPointerLock()).catch(() => undefined);
      else if (nearNow.current) ed.toggle([nearNow.current]);
      return;
    }
    box.current!.setPointerCapture(e.pointerId);
    if (e.pointerType === "touch") {
      fingers.current.set(e.pointerId, at);
      if (fingers.current.size === 2) { cancel(); const [a, b] = [...fingers.current.values()]; g.current = { is: "pinch", d: dist(a, b), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; return; }
    }
    const h = w.walking || e.button > 0 ? null : w.pick(...at), sel = h?.sel;
    const held = !!h && !!sel && h.floor === ed.state.floor && ed.state.sel.some((x) => x.id === sel.id) && ["item", "opening", "stair", "wall", "roof", "deck"].includes(sel.kind);
    if (e.button > 0 || (e.shiftKey && !ed.state.placing && !held)) { e.preventDefault(); g.current = { is: "pan", last: at, from: at, moved: false, hit: e.button ? null : w.pick(...at), shift: e.shiftKey }; setGrab(true); return; }
    const ring = w.ring();
    if (ring) {
      const k = w.project(ring.knob, ring.z, floorId), on = w.onPlane(at[0], at[1], ring.z);
      if (on && dist([k.x, k.y], at) < (e.pointerType === "touch" ? 26 : 15)) { ed.set({ busy: true }); g.current = { is: "ring", base: ed.state.plan, c: ring.c, z: ring.z, start: Math.atan2(on[1] - ring.c[1], on[0] - ring.c[0]) }; return; }
    }
    if (ring) {
      const reach = e.pointerType === "touch" ? 24 : 12, side = ring.sides.map((h) => ({ h, p: w.project(h.at, h.z, floorId) })).filter(({ p }) => p.ahead && dist([p.x, p.y], at) < reach).sort((p, q) => dist([p.p.x, p.p.y], at) - dist([q.p.x, q.p.y], at))[0]?.h;
      if (side) { ed.set({ busy: true, hover: null, view: w.view2d }); g.current = { is: "size", base: ed.state.plan, side: side.id, z: side.z, c: ring.c }; return; }
    }
    // Only what's already selected moves, so looking round never shifts anything.
    if (h && held && !ed.state.placing) {
      const from = w.onPlane(at[0], at[1], h.z);
      if (from) { ed.set({ busy: true, hover: null, view: w.view2d }); g.current = { is: "drag", from, at, z: h.z, base: ed.state.plan, sel: ed.state.sel, hit: h, shift: e.shiftKey, moved: false }; return; }
    }
    g.current = { is: "turn", last: at, from: at, moved: false, hit: h, shift: e.ctrlKey || e.metaKey };
  };
  const move = (e: RPE) => {
    const w = world.current, at = local(e), x = g.current;
    if (!w) return;
    if (fingers.current.has(e.pointerId)) fingers.current.set(e.pointerId, at);
    if (!x) {
      if (e.pointerType === "touch") return;
      if (ed.state.placing) { const p = w.onPlane(...at); if (p) { const { guides: _g, ...d } = itemAt(ed, ed.state.placing, p, e.altKey); ed.set({ draft: d }); } return; }
      if (w.walking) return;
      const h = w.pick(...at), s = h?.floor === ed.state.floor ? h.sel : null, was = ed.state.hover;
      if (s?.id !== was?.id) { ed.set({ hover: s ?? null }); setOver(!!s); }
      return;
    }
    if (x.is === "pinch") {
      const [a, b] = [...fingers.current.values()];
      if (!a || !b) return;
      const d = dist(a, b), m: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      w.zoom(d / x.d, m[0], m[1]); w.pan(m[0] - x.mid[0], m[1] - x.mid[1]);
      x.d = d; x.mid = m;
      return;
    }
    if (x.is === "drag") { if (!x.moved && dist(at, x.at) < 4) return; x.moved = true; const p = w.onPlane(at[0], at[1], x.z); if (p) dragSel(ed, x.base, x.sel, x.from, p, e.altKey, e.shiftKey); return; }
    if (x.is === "size") {
      const sel = ed.state.sel[0], was = x.base.floors.find((f) => f.id === floorId)?.items.find((i) => i.id === sel?.id);
      if (!was) return;
      if (x.side === "h") {
        const up = w.heightOver(at[0], at[1], x.c), grid = e.altKey ? 1 : 10;
        if (up !== null) ed.show(editItems(x.base, floorId, new Set([was.id]), (i) => ({ ...i, h: Math.max(20, Math.min(20000, Math.round((i.h + up - x.z) / grid) * grid)) })));
      } else { const p = w.onPlane(at[0], at[1], x.z); if (p) ed.show(dragHandle(x.base, floorId, sel, x.side, p, snapping(ed, e.altKey)).plan); }
      const now = ed.floor.items.find((i) => i.id === was.id)!;
      return setTip({ at, text: `${fmt(now.w, units, true)} × ${fmt(now.d, units, true)} × ${fmt(now.h, units)}` });
    }
    if (x.is === "ring") {
      const p = w.onPlane(at[0], at[1], x.z);
      if (!p) return;
      const raw = ((Math.atan2(p[1] - x.c[1], p[0] - x.c[0]) - x.start) * 180) / Math.PI, id = ed.state.sel[0]?.id, was = x.base.floors.find((f) => f.id === floorId)?.items.find((i) => i.id === id)?.rot ?? 0;
      const deg = e.altKey ? Math.round(raw) : Math.round((was + raw) / 15) * 15 - was;
      return ed.show(turnSel(x.base, floorId, ed.state.sel, mod(deg, 360)));
    }
    if (!x.moved && dist(at, x.from) < (e.pointerType === "touch" ? 8 : 4)) return;
    if (!x.moved) { x.moved = true; setGrab(true); ed.set({ hover: null }); if (x.is === "turn" && (ed.state.camera === "top" || ed.state.camera === "iso")) free(); }
    if (x.is === "pan") w.pan(at[0] - x.last[0], at[1] - x.last[1]); else w.orbit(at[0] - x.last[0], at[1] - x.last[1]);
    x.last = at;
  };
  /** Turning by hand leaves the fixed views, keeping their lens. */
  const free = () => { const w = world.current!; w.loose = true; ed.set({ camera: "orbit" }); w.loose = false; };
  const up = (e: RPE) => {
    fingers.current.delete(e.pointerId);
    const x = g.current, w = world.current;
    g.current = null;
    setGrab(false);
    setTip(null);
    if (!x || !w) return;
    if (x.is === "pinch") return;
    if (x.is === "size") { ed.set({ busy: false }); return ed.commit(x.base); }
    if (x.is === "drag" || x.is === "ring") {
      ed.set({ busy: false, guides: [] });
      // A click on a door or drawer of what's already selected opens it.
      if (x.is === "drag" && !x.moved && !x.shift && x.hit.part && ed.state.sel.length === 1) return ed.toggle([x.hit.part]);
      if (x.is === "drag" && !x.moved && x.shift) return ed.select(ed.state.sel.filter((q) => q.id !== x.hit.sel!.id));
      return ed.commit(x.base);
    }
    if (x.moved) return;
    if (e.button && x.is === "pan") return;
    if (ed.state.placing) { const p = w.onPlane(...local(e)); if (p) { const { guides: _g, ...d } = itemAt(ed, ed.state.placing, p, e.altKey); placeItem(ed, ed.state.placing, d.i, e.shiftKey); } return; }
    if (w.walking) { const h = w.pick(...local(e)); if (h?.part && h.far < ARM * 2) return ed.toggle([h.part]); if (h && !(h.sel && h.sel.kind !== "stair" && h.sel.kind !== "deck")) w.goTo(h.at, h.z, h.floor); return; }
    const s = meaning(x.hit);
    if (!s) return ed.select([]);
    const more = x.shift || (x.is === "pan" && x.shift), floor = x.hit!.floor;
    if (floor !== ed.state.floor && s.kind !== "area") return ed.set({ floor, sel: [s], hover: null });
    const f = ed.state.plan.floors.find((q) => q.id === floor)!;
    ed.select(more ? (ed.state.sel.some((q) => q.id === s.id) ? ed.state.sel.filter((q) => q.id !== s.id) : withGroups(f, [...ed.state.sel, s])) : withGroups(f, [s]));
  };
  const cancel = () => { const x = g.current; setTip(null); if (x?.is === "drag" || x?.is === "ring" || x?.is === "size") ed.set({ plan: x.base, busy: false, guides: [] }); g.current = null; setGrab(false); };
  useEffect(() => { const esc = () => { if (g.current) cancel(); }; addEventListener("pl:escape", esc); return () => removeEventListener("pl:escape", esc); });

  return (
    <div ref={box} className={`pl-3d${grab ? " is-grabbing" : over ? " is-over" : ""}${camera === "walk" ? " is-walking" : ""}`} data-own-swipe data-own-pinch role="application" aria-label="Plan in 3D" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={(e) => { fingers.current.delete(e.pointerId); cancel(); }} onPointerLeave={() => { if (!g.current && ed.state.hover) ed.set({ hover: null }); }} onContextMenu={(e) => e.preventDefault()}>
      {broken ? <EmptyState icon="info" title="3D isn't available here" actions={<Button onClick={() => ed.set({ mode: "2d" })}>Back to 2D</Button>}>This browser has WebGL turned off. The 2D plan works as usual.</EmptyState> : <canvas ref={canvas} aria-hidden />}
      <div ref={tags} className="pl-tags">{rooms.map((r) => <span key={r.key} className="pl-tag"><b>{r.name}</b><i /></span>)}</div>
      {tip && <div className="pl-tip" style={{ left: tip.at[0] + 16, top: tip.at[1] + 16 }}>{tip.text}</div>}
      {camera === "walk" && locked && <div className={`pl-aim${near ? " is-near" : ""}`} aria-hidden><i />{near && <span className="cx-floating">{open.has(near) ? "Shut" : "Open"}<Kbd>E</Kbd></span>}</div>}
      {camera === "walk" && <div className="pl-options pl-walkbar cx-floating">{phone ? <span className="pl-hint">Tap the floor to go there, or a door to open it. Drag to look round.</span> : <><span className="pl-hint"><Kbd>W</Kbd><Kbd>A</Kbd><Kbd>S</Kbd><Kbd>D</Kbd>walk</span><span className="pl-hint"><Kbd>Shift</Kbd>faster</span>{mouse ? <span className="pl-hint">{locked ? "Click to open things" : "Click the view to look round with the mouse"}</span> : <span className="pl-hint">Drag to look, click the floor to go there</span>}<span className="pl-hint"><Kbd>Esc</Kbd>{locked ? "free the mouse" : "leave"}</span></>}</div>}
    </div>
  );
}
