import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPE } from "react";
import { useDialog, usePhone } from "hexium";
import { newId, type Plan } from "../../shared/plan.ts";
import { angleSnap, snapPoint } from "../geometry/snap.ts";
import { add, bounds, clamp, dist, lockAxis, round, sub, type Pt } from "../geometry/vec.ts";
import { usePrefs } from "../prefs";
import { extent } from "../thumb.ts";
import { dragHandle } from "./handles.ts";
import { hit, inBox, onFloor, same, withGroups, type Sel } from "./ops.ts";
import { Overlay } from "./Overlay";
import { Patterns, Scene } from "./Scene";
import { commitMeasure, commitPoly, commitRect, commitWall, coverBuilding, dragSel, freshOpening, itemAt, openingAt, placeItem, placeOpening, snapping, stairAt, stairTo } from "./stage-tools.ts";
import { useEd, useEditor, type View } from "./store.ts";

type Gesture =
  | { is: "pan"; from: Pt; view: View; click: Pt | null }
  | { is: "pinch"; d: number; mid: Pt; view: View }
  | { is: "press"; from: Pt; at: Pt; hit: Sel | null; was: boolean; shift: boolean }
  | { is: "drag"; from: Pt; base: Plan; sel: Sel[] }
  | { is: "handle"; id: string; from: Pt; base: Plan; sel: Sel; moved: boolean }
  | { is: "box"; a: Pt; add: Sel[] }
  | { is: "tool"; at: Pt; moved: boolean };

const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Stage() {
  const ed = useEditor(), dialog = useDialog(), phone = usePhone();
  const el = useRef<HTMLDivElement>(null), g = useRef<Gesture | null>(null), fingers = useRef(new Map<number, Pt>()), space = useRef(false), anim = useRef(0);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const plan = useEd((s) => s.plan), floorId = useEd((s) => s.floor), view = useEd((s) => s.view), tool = useEd((s) => s.tool), roofs = useEd((s) => s.roofs), roofTool = tool === "roof";
  const { shade } = usePrefs(), [panning, setPanning] = useState(false);
  const floor = plan.floors.find((f) => f.id === floorId) ?? plan.floors[0];

  const toPlan = (x: number, y: number): Pt => { const r = el.current!.getBoundingClientRect(), v = ed.state.view; return [(x - r.left - r.width / 2) / v.k + v.cx, (y - r.top - r.height / 2) / v.k + v.cy]; };

  useLayoutEffect(() => {
    const node = el.current!;
    const measure = () => setSize({ w: node.clientWidth, h: node.clientHeight });
    measure();
    const o = new ResizeObserver(measure);
    o.observe(node);
    return () => o.disconnect();
  }, []);

  const go = useMemo(() => (to: View, slow = true) => {
    cancelAnimationFrame(anim.current);
    const from = ed.state.view;
    if (!slow || !from.k || reduce()) return ed.set({ view: to });
    const t0 = performance.now();
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / 260), e = 1 - (1 - p) ** 3;
      ed.set({ view: { cx: from.cx + (to.cx - from.cx) * e, cy: from.cy + (to.cy - from.cy) * e, k: from.k * (to.k / from.k) ** e } });
      if (p < 1) anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  }, [ed]);
  const zoomAt = (x: number, y: number, f: number) => {
    const r = el.current!.getBoundingClientRect(), v = ed.state.view, k = clamp(v.k * f, 0.002, 3), px = x - r.left - r.width / 2, py = y - r.top - r.height / 2;
    ed.set({ view: { k, cx: v.cx + px / v.k - px / k, cy: v.cy + py / v.k - py / k } });
  };
  const fit = useMemo(() => (slow = true) => {
    const node = el.current;
    if (!node) return;
    const b = bounds(extent(ed.state.plan, ed.floor)), w = node.clientWidth, h = node.clientHeight, pad = w < 640 ? 32 : 110;
    if (!b) return go({ cx: 4000, cy: 3000, k: Math.min(w / 12000, h / 9000) }, slow);
    go({ cx: b[0] + b[2] / 2, cy: b[1] + b[3] / 2, k: clamp(Math.min((w - pad * 2) / Math.max(b[2], 500), (h - pad * 2) / Math.max(b[3], 500)), 0.003, 1) }, slow);
  }, [ed, go]);
  useEffect(() => { if (size && !ed.state.view.k) fit(false); }, [size, ed, fit]);
  useEffect(() => {
    const onFit = () => fit(), onZoom = (e: Event) => { const r = el.current!.getBoundingClientRect(), v = ed.state.view; void r; go({ ...v, k: clamp(v.k * (e as CustomEvent<number>).detail, 0.002, 3) }); };
    // The library drags its items over the drawing.
    const onGhost = (e: Event) => {
      const { x, y, drop } = (e as CustomEvent<{ x: number; y: number; drop: boolean }>).detail, def = ed.state.placing;
      if (!def) return;
      const r = el.current!.getBoundingClientRect(), over = x > r.left && x < r.right && y > r.top && y < r.bottom;
      if (!over) return ed.set({ draft: null, guides: [], ...(drop ? { tool: "select", placing: null } : {}) });
      const { guides, ...d } = itemAt(ed, def, toPlan(x, y), false);
      if (drop) placeItem(ed, def, d.i); else ed.set({ draft: d, guides });
    };
    addEventListener("pl:fit", onFit); addEventListener("pl:zoom", onZoom); addEventListener("pl:ghost", onGhost);
    return () => { removeEventListener("pl:fit", onFit); removeEventListener("pl:zoom", onZoom); removeEventListener("pl:ghost", onGhost); };
  }, [ed, fit, go]);

  useEffect(() => {
    const node = el.current!;
    const wheel = (e: WheelEvent) => { e.preventDefault(); cancelAnimationFrame(anim.current); zoomAt(e.clientX, e.clientY, Math.exp(-clamp(e.deltaY * (e.deltaMode ? 20 : 1), -160, 160) * (e.ctrlKey ? 0.01 : 0.0022))); };
    node.addEventListener("wheel", wheel, { passive: false });
    const key = (e: KeyboardEvent) => { if (e.code === "Space" && !(e.target as HTMLElement).closest("input,textarea,button,a,[role=radio]")) { space.current = e.type === "keydown"; setPanning(space.current); if (e.type === "keydown") e.preventDefault(); } };
    addEventListener("keydown", key); addEventListener("keyup", key);
    return () => { node.removeEventListener("wheel", wheel); removeEventListener("keydown", key); removeEventListener("keyup", key); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------------------------------------------------------------- pointers */

  /** Puts the document back as it was before an unfinished drag. */
  const abort = () => {
    const x = g.current;
    if (x?.is === "drag" || x?.is === "handle") ed.set({ plan: x.base });
    ed.set({ busy: false, guides: [], draft: x?.is === "box" ? null : ed.state.draft });
    g.current = null;
  };
  useEffect(() => {
    const esc = (e: Event) => { if (g.current && g.current.is !== "tool") { abort(); e.preventDefault(); } };
    addEventListener("pl:escape", esc);
    return () => removeEventListener("pl:escape", esc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Shows what the tool would do with the pointer here. */
  const preview = (p: Pt, e: { altKey: boolean; shiftKey: boolean }) => {
    const s = ed.state, d = s.draft, o = snapping(ed, e.altKey);
    switch (s.tool) {
      case "wall": {
        const from = d?.is === "wall" ? d.chain[d.chain.length - 1] : null, w = snapPoint(ed.floor, p, { ...o, from });
        const to = from && e.shiftKey ? round(add(from, angleSnap(sub(p, from), 45))) : w.p;
        return ed.set({ cursor: to, guides: w.guides, draft: d?.is === "wall" ? { ...d, to } : d });
      }
      case "room": case "roof": case "area": case "deck": case "measure": {
        const w = snapPoint(ed.floor, p, { ...o, from: s.tool === "measure" && d?.is === "measure" ? d.a : null }), q = w.p;
        return ed.set({ cursor: q, guides: w.guides, draft: d?.is === "rect" ? { ...d, b: q } : d?.is === "poly" ? { ...d, to: q } : d?.is === "measure" ? { ...d, b: q } : d });
      }
      case "door": case "window": {
        const kind = s.tool === "door" ? s.door : s.window, x = openingAt(ed, p, { ...freshOpening(kind), hinge: d?.is === "opening" ? d.o.hinge : undefined }, 60 / s.view.k, o.free ?? false);
        return ed.set({ cursor: p, draft: x ? { is: "opening", o: x } : null });
      }
      case "stair": return ed.set({ draft: stairAt(ed, p) });
      case "place": if (s.placing) { const { guides, ...x } = itemAt(ed, s.placing, p, e.altKey); ed.set({ draft: x, guides }); } return;
      case "label": return ed.set({ cursor: p });
      default: { const h = hit(s.plan, ed.floor, p, 6 / s.view.k, s.roofs), was = s.hover; if ((h && was && same(h, was)) || (!h && !was)) return; ed.set({ hover: h }); }
    }
  };

  const down = (e: RPE) => {
    if ((e.target as HTMLElement).closest("[data-own]")) return;
    const at: Pt = [e.clientX, e.clientY], p = toPlan(...at), s = ed.state;
    (document.activeElement as HTMLElement | null)?.blur?.();
    cancelAnimationFrame(anim.current);
    el.current!.setPointerCapture(e.pointerId);
    if (e.pointerType === "touch") {
      fingers.current.set(e.pointerId, at);
      if (fingers.current.size === 2) {
        abort();
        const [a, b] = [...fingers.current.values()];
        ed.set({ draft: null });
        g.current = { is: "pinch", d: dist(a, b), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], view: ed.state.view };
        return;
      }
    }
    if (e.button === 1 || e.button === 2 || space.current) { e.preventDefault(); g.current = { is: "pan", from: at, view: s.view, click: null }; setPanning(true); return; }
    if (e.button) return;
    const handle = (e.target as Element).closest("[data-handle]")?.getAttribute("data-handle");
    if (handle && s.sel[0]) { ed.set({ busy: true }); g.current = { is: "handle", id: handle, from: p, base: s.plan, sel: s.sel[0], moved: false }; return; }
    if (s.tool === "select") {
      const tol = (e.pointerType === "touch" ? 14 : 6) / s.view.k, h = hit(s.plan, ed.floor, p, tol, s.roofs), was = !!h && s.sel.some((x) => same(x, h));
      // Ground, rooms and roof outlines are picked by a click; dragging on them does what empty space does.
      const solid = h && (was ? h.kind !== "room" : !["room", "area", "roof"].includes(h.kind));
      if (!solid && e.pointerType === "touch") { g.current = { is: "pan", from: at, view: s.view, click: p }; return; }
      g.current = { is: "press", from: p, at, hit: solid ? h : null, was, shift: e.shiftKey || e.ctrlKey || e.metaKey };
      return;
    }
    preview(p, e);
    const c = ed.state.cursor ?? round(p), d = ed.state.draft;
    if (s.tool === "wall") { if (d?.is === "wall") commitWall(ed, d.to, snapPoint(ed.floor, p, snapping(ed, e.altKey)).on); else ed.set({ draft: { is: "wall", chain: [c], to: c, typed: "" } }); }
    else if (s.tool === "room" || s.tool === "roof") { if (d?.is === "rect") commitRect(ed); else ed.set({ draft: { is: "rect", what: s.tool, a: c, b: c, typed: "" } }); }
    else if (s.tool === "area" || s.tool === "deck") { if (d?.is === "poly") { if (dist(c, d.pts[0]) < 12 / s.view.k && d.pts.length > 2) commitPoly(ed); else ed.set({ draft: { ...d, pts: [...d.pts, c] } }); } else ed.set({ draft: { is: "rect", what: s.tool, a: c, b: c, typed: "" } }); }
    else if (s.tool === "measure") { if (d?.is === "measure") commitMeasure(ed, d.b); else ed.set({ draft: { is: "measure", a: c, b: c } }); }
    g.current = { is: "tool", at, moved: false };
  };

  const move = (e: RPE) => {
    const at: Pt = [e.clientX, e.clientY], x = g.current, k = ed.state.view.k;
    if (fingers.current.has(e.pointerId)) fingers.current.set(e.pointerId, at);
    if (!x) { if (e.pointerType !== "touch" && !(e.target as HTMLElement).closest("[data-own]")) preview(toPlan(...at), e); return; }
    if (x.is === "pinch") {
      const [a, b] = [...fingers.current.values()];
      if (!a || !b) return;
      const r = el.current!.getBoundingClientRect(), nk = clamp((x.view.k * dist(a, b)) / x.d, 0.002, 3), m: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], c: Pt = [r.left + r.width / 2, r.top + r.height / 2];
      ed.set({ view: { k: nk, cx: x.view.cx + (x.mid[0] - c[0]) / x.view.k - (m[0] - c[0]) / nk, cy: x.view.cy + (x.mid[1] - c[1]) / x.view.k - (m[1] - c[1]) / nk } });
      return;
    }
    if (x.is === "pan") { if (x.click && dist(at, x.from) > 6) x.click = null; if (!x.click) ed.set({ view: { ...x.view, cx: x.view.cx - (at[0] - x.from[0]) / k, cy: x.view.cy - (at[1] - x.from[1]) / k } }); return; }
    const p = toPlan(...at);
    if (x.is === "press") {
      if (dist(at, x.at) < 4) return;
      if (x.hit) {
        const sel = x.was ? ed.state.sel : withGroups(ed.floor, x.shift ? [...ed.state.sel, x.hit] : [x.hit]);
        ed.set({ sel, busy: true, hover: null });
        g.current = { is: "drag", from: x.from, base: ed.state.plan, sel };
      } else { ed.set({ hover: null }); g.current = { is: "box", a: x.from, add: x.shift ? ed.state.sel : [] }; }
      return move(e);
    }
    if (x.is === "drag") return dragSel(ed, x.base, x.sel, x.from, p, e.altKey, e.shiftKey);
    if (x.is === "handle") { x.moved = true; const r = dragHandle(x.base, ed.floor.id, x.sel, x.id, e.shiftKey && x.id.includes(":") || e.shiftKey && x.id[0] === "m" ? add(x.from, lockAxis(sub(p, x.from))) : p, snapping(ed, e.altKey || e.shiftKey)); return ed.show(r.plan, { guides: r.guides }); }
    if (x.is === "box") { const inb = inBox(ed.state.plan, ed.floor, x.a, p); return ed.set({ draft: { is: "box", a: x.a, b: p }, sel: withGroups(ed.floor, [...x.add, ...inb.filter((s) => !x.add.some((y) => same(s, y)))]) }); }
    if (dist(at, x.at) > 6) x.moved = true;
    preview(p, e);
  };

  const up = (e: RPE) => {
    fingers.current.delete(e.pointerId);
    const x = g.current, p = toPlan(e.clientX, e.clientY);
    g.current = null;
    setPanning(space.current);
    if (!x) return;
    if (x.is === "pinch") return;
    if (x.is === "pan") {
      if (x.click) { const h = hit(ed.state.plan, ed.floor, x.click, 14 / ed.state.view.k, ed.state.roofs); ed.select(h ? withGroups(ed.floor, [h]) : []); }
      return;
    }
    if (x.is === "press") {
      const h = hit(ed.state.plan, ed.floor, x.from, 6 / ed.state.view.k, ed.state.roofs);
      if (!h) return x.shift ? undefined : ed.select([]);
      if (x.shift) return ed.select(ed.state.sel.some((s) => same(s, h)) ? ed.state.sel.filter((s) => !same(s, h)) : withGroups(ed.floor, [...ed.state.sel.filter((s) => s.kind !== "room"), h]));
      return ed.select(withGroups(ed.floor, [h]));
    }
    if (x.is === "drag" || x.is === "handle") { ed.set({ busy: false, guides: [] }); return ed.commit(x.base); }
    if (x.is === "box") return ed.set({ draft: null });
    // Tools: a drag finishes on release, a click waits for the next one.
    const d = ed.state.draft;
    if (d?.is === "wall" && x.moved) { commitWall(ed, d.to, snapPoint(ed.floor, p, snapping(ed, e.altKey)).on); if (e.pointerType === "touch") ed.set({ draft: null }); }
    else if (d?.is === "rect" && x.moved) commitRect(ed);
    else if (d?.is === "rect" && d.what === "roof" && !x.moved && coverBuilding(ed, p)) return;
    else if (d?.is === "rect" && (d.what === "area" || d.what === "deck") && !x.moved) ed.set({ draft: { is: "poly", what: d.what, pts: [d.a], to: d.a } });
    else if (d?.is === "measure" && x.moved) commitMeasure(ed, d.b);
    else if (d?.is === "opening") placeOpening(ed, d.o);
    else if (d?.is === "stair") { const id = newId(); ed.change((q) => onFloor(q, ed.floor.id, (f) => ({ ...f, stairs: [...f.stairs, { ...stairTo(q, f.id, d.s), id }] })), { draft: null, tool: "select", sel: [{ kind: "stair", id }] }); }
    else if (d?.is === "item" && ed.state.placing) placeItem(ed, ed.state.placing, d.i, e.shiftKey);
    else if (ed.state.tool === "label") void dialog.prompt("Label text").then((t) => {
      if (!t?.trim()) return;
      const id = newId(), q = round(p);
      ed.change((pl) => onFloor(pl, ed.floor.id, (f) => ({ ...f, labels: [...f.labels, { id, x: q[0], y: q[1], text: t.trim().slice(0, 200), size: 300 }] })), { tool: "select", sel: [{ kind: "label", id }] });
    });
  };

  const k = view.k || 1, w = size?.w ?? 0, h = size?.h ?? 0;
  const x0 = w / 2 - view.cx * k, y0 = h / 2 - view.cy * k;
  const fine = [100, 500, 1000, 5000, 10000, 50000].find((s) => s * k >= 11) ?? 100000, major = fine * ({ 100: 10, 500: 10, 1000: 5, 5000: 2, 10000: 5 }[fine] ?? 2);
  const shaded = shade !== "flat";
  return (
    <div
      ref={el} className={`pl-stage${shaded ? " is-shaded" : ""}${panning ? " is-panning" : ""}`} data-tool={tool} data-own-swipe data-own-pinch role="application" aria-label="Plan drawing"
      style={{ backgroundSize: `${major * k}px ${major * k}px, ${major * k}px ${major * k}px, ${fine * k}px ${fine * k}px, ${fine * k}px ${fine * k}px`, backgroundPosition: `${x0}px ${y0}px` }}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={(e) => { fingers.current.delete(e.pointerId); abort(); }}
      onPointerLeave={() => !g.current && ed.set({ hover: null, cursor: null, ...(ed.state.draft && ["opening", "stair", "item"].includes(ed.state.draft.is) ? { draft: null } : {}) })}
      onDoubleClick={() => { const d = ed.state.draft; if (d?.is === "poly") commitPoly(ed); else if (d?.is === "wall") ed.set({ draft: null }); }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {size && view.k > 0 && <>
        <svg className="pl-draw" width={w} height={h} aria-hidden style={{ "--pl-px": `${1 / k}px` } as CSSProperties}>
          <Patterns />
          <linearGradient id="pl-teal" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" className="pl-teal-0" /><stop offset="1" className="pl-teal-1" /></linearGradient>
          <linearGradient id="pl-pale" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" className="pl-pale-0" /><stop offset="1" className="pl-pale-1" /></linearGradient>
          <g transform={`matrix(${k} 0 0 ${k} ${x0} ${y0})`} className={k < 0.025 ? "is-far" : undefined}><Scene plan={plan} floor={floor} shaded={shaded} roofs={roofs || roofTool} /></g>
        </svg>
        <Overlay w={w} h={h} phone={phone} />
      </>}
    </div>
  );
}
export const fitView = () => dispatchEvent(new Event("pl:fit"));
export const zoomBy = (f: number) => dispatchEvent(new CustomEvent("pl:zoom", { detail: f }));
