import { boxOf, copySel, flipSel, moveSel, pasteClip, removeSel, turnSel, type Sel } from "./ops.ts";
import { commitMeasure, commitPoly, commitRect, commitWall, parsePair, stairAt, wallEnd } from "./stage-tools.ts";
import { clipboard, type Editor, type Tool } from "./store.ts";
import { getPrefs } from "../prefs";
import { parseLength } from "../geometry/units.ts";
import { fitView, zoomBy } from "./Stage";
import { newId } from "../../shared/plan.ts";

/** What people can do to what's selected: buttons, menus and keys all call these. */
export const actions = {
  remove: (ed: Editor) => ed.change((p) => removeSel(p, ed.floor.id, ed.state.sel), { sel: [] }),
  turn: (ed: Editor, deg = 90) => ed.change((p) => turnSel(p, ed.floor.id, ed.state.sel, deg)),
  flip: (ed: Editor) => ed.change((p) => flipSel(p, ed.floor.id, ed.state.sel)),
  duplicate: (ed: Editor) => {
    const c = copySel(ed.state.plan, ed.floor.id, ed.state.sel), b = boxOf(ed.state.plan, ed.floor, ed.state.sel);
    if (!c || !b) return;
    // Beside the first, so it's plain there are two now.
    const r = pasteClip(ed.state.plan, ed.floor.id, c, [Math.round(b[2] < 3000 ? b[2] + 50 : 300), b[2] < 3000 ? 0 : 300]);
    ed.change(() => r.plan, { sel: r.sel });
  },
  copy: (ed: Editor) => clipboard.set(copySel(ed.state.plan, ed.floor.id, ed.state.sel)),
  paste: (ed: Editor) => {
    const c = clipboard.get();
    if (!c) return;
    const { cursor, view } = ed.state, all = [...c.floor.items, ...c.floor.stairs, ...c.floor.labels, ...c.roofs], first = all[0], to = cursor ?? [view.cx, view.cy];
    const by: [number, number] = first ? [Math.round((to[0] - first.x) / 10) * 10, Math.round((to[1] - first.y) / 10) * 10] : [300, 300];
    const r = pasteClip(ed.state.plan, ed.floor.id, c, by);
    ed.change(() => r.plan, { sel: r.sel, tool: "select" });
  },
  group: (ed: Editor) => {
    const ids = new Set(ed.state.sel.filter((s) => s.kind === "item").map((s) => s.id)), items = ed.floor.items.filter((i) => ids.has(i.id));
    if (items.length < 2) return;
    const g = items[0].group, grouped = !!g && items.every((i) => i.group === g), id = newId();
    ed.change((p) => ({ ...p, floors: p.floors.map((f) => (f.id !== ed.floor.id ? f : { ...f, items: f.items.map((i) => { if (!ids.has(i.id)) return i; const { group: _g, ...rest } = i; return grouped ? rest : { ...rest, group: id }; }) })) }));
  },
  lock: (ed: Editor) => {
    const ids = new Set(ed.state.sel.map((s) => s.id)), on = !ed.floor.items.some((i) => ids.has(i.id) && i.locked);
    ed.change((p) => ({ ...p, floors: p.floors.map((f) => (f.id !== ed.floor.id ? f : { ...f, items: f.items.map((i) => { if (!ids.has(i.id)) return i; const { locked: _l, ...rest } = i; return on ? { ...rest, locked: true } : rest; }) })) }));
  },
  accent: (ed: Editor) => {
    const ids = new Set(ed.state.sel.map((s) => s.id)), on = !ed.floor.items.some((i) => ids.has(i.id) && i.accent);
    ed.change((p) => ({ ...p, floors: p.floors.map((f) => (f.id !== ed.floor.id ? f : { ...f, items: f.items.map((i) => { if (!ids.has(i.id)) return i; const { accent: _a, ...rest } = i; return on ? { ...rest, accent: true } : rest; }) })) }));
  },
  nudge: (ed: Editor, x: number, y: number) => ed.change((p) => moveSel(p, ed.floor.id, ed.state.sel, [x, y], { settle: true })),
  all: (ed: Editor) => ed.set({ tool: "select", sel: [...ed.floor.items.filter((i) => !i.locked && !i.roof).map((i): Sel => ({ kind: "item", id: i.id })), ...ed.floor.walls.map((w): Sel => ({ kind: "wall", id: w.id }))] }),
};

export const TOOL_KEYS: Record<string, Tool> = { v: "select", w: "wall", r: "room", d: "door", n: "window", s: "stair", f: "roof", a: "area", p: "deck", m: "measure", t: "label" };

function turnGhost(ed: Editor, deg: number): boolean {
  const d = ed.state.draft;
  if (d?.is === "item") { ed.set({ draft: { ...d, i: { ...d.i, rot: (d.i.rot + deg + 360) % 360 } } }); return true; }
  if (d?.is === "stair") { ed.set({ draft: { ...stairAt(ed, [d.s.x, d.s.y]), s: { ...d.s, rot: (d.s.rot + deg + 360) % 360 } } }); return true; }
  if (d?.is === "opening") { ed.set({ draft: { ...d, o: { ...d.o, hinge: !d.o.hinge } } }); return true; }
  return false;
}

/** Keys for the editor. Says whether it used the key. */
export function onKey(ed: Editor, e: KeyboardEvent, phone: boolean): boolean {
  const s = ed.state, cmd = e.ctrlKey || e.metaKey, key = e.key.toLowerCase(), d = s.draft, units = getPrefs().units;
  if (cmd) {
    if (e.altKey) return false;
    if (key === "z") { if (e.shiftKey) ed.redo(); else ed.undo(); return true; }
    if (key === "y") { ed.redo(); return true; }
    if (key === "s") { void ed.save(); return true; }
    if (key === "0") { fitView(); return true; }
    if (key === "=" || key === "+") { zoomBy(1.4); return true; }
    if (key === "-") { zoomBy(1 / 1.4); return true; }
    if (key === "v" && clipboard.get()) { actions.paste(ed); return true; }
    if (key === "a") { actions.all(ed); return true; }
    if (!s.sel.length) return false;
    if (key === "c") { actions.copy(ed); return true; }
    if (key === "x") { actions.copy(ed); actions.remove(ed); return true; }
    if (key === "d") { actions.duplicate(ed); return true; }
    if (key === "g") { actions.group(ed); return true; }
    if (key === "l") { actions.lock(ed); return true; }
    return false;
  }
  if (s.mode === "3d" && /^[1-4]$/.test(key)) { ed.set({ camera: (["orbit", "iso", "top", "walk"] as const)[Number(key) - 1] }); return true; }
  if (key === "escape") {
    dispatchEvent(new Event("pl:escape"));
    if (d) ed.set({ draft: null, guides: [] }); else if (s.tool !== "select") ed.use("select"); else if (s.sel.length) ed.select([]); else if (s.mode === "3d" && s.camera === "walk") ed.set({ camera: "orbit" }); else return false;
    return true;
  }
  // Typed sizes while drawing.
  if ((d?.is === "wall" || d?.is === "rect") && s.mode === "2d") {
    if (/^[0-9.,'"/ ]$/.test(e.key) || (d.typed && /^[a-z×]$/.test(key))) { ed.set({ draft: { ...d, typed: d.typed + e.key } }); return true; }
    if (key === "backspace") { ed.set({ draft: { ...d, typed: d.typed.slice(0, -1) } }); return true; }
    if (key === "enter" || key === "tab") {
      if (d.is === "wall") { if (!d.typed) ed.set({ draft: null }); else if (parseLength(d.typed, units)) commitWall(ed, wallEnd(d, units)); }
      else if (!d.typed) commitRect(ed); else if (parsePair(d.typed, units)) commitRect(ed);
      else if (parseLength(d.typed, units) && !/x|×|by/.test(d.typed)) ed.set({ draft: { ...d, typed: `${d.typed} x ` } });
      return true;
    }
  }
  if (key === "enter") { if (d?.is === "poly") { commitPoly(ed); return true; } if (d?.is === "measure") { commitMeasure(ed, d.b); return true; } return false; }
  if ((key === "delete" || key === "backspace") && s.sel.length) { actions.remove(ed); return true; }
  if (key === "r") { if (turnGhost(ed, e.shiftKey ? -90 : 90)) return true; if (s.sel.some((x) => ["item", "stair", "roof"].includes(x.kind))) { actions.turn(ed, e.shiftKey ? -90 : 90); return true; } }
  if (key === "f" && s.sel.some((x) => ["item", "stair", "opening"].includes(x.kind))) { actions.flip(ed); return true; }
  if (key === "e" && s.mode === "3d" && s.sel.length === 1) { const k = ed.partsOf(s.sel[0]); if (k.length) { ed.toggle(k); return true; } }
  const arrow = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[key];
  if (arrow && s.sel.length && s.mode === "2d") { const by = e.shiftKey ? 100 : 10; actions.nudge(ed, arrow[0] * by, arrow[1] * by); return true; }
  if (key === "o" && s.mode === "2d" && !phone) { ed.set({ door: "opening" }); ed.use("door"); return true; }
  if (TOOL_KEYS[key] && !phone && (s.mode === "2d" || key === "v")) { if (key === "d" && s.door === "opening") ed.set({ door: "single" }); ed.use(TOOL_KEYS[key]); return true; }
  return false;
}
