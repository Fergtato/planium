import { createContext, useContext, useRef, useSyncExternalStore } from "react";
import type { Area, Deck, ItemDef, Item, Opening, OpeningKind, Plan, PlanFull, PlanInfo, Roof, Stair } from "../../shared/plan.ts";
import { api, ApiError, message } from "../api";
import { getPrefs, setPrefs } from "../prefs";
import { defOf } from "../catalogue/index.ts";
import type { Guide } from "../geometry/snap.ts";
import type { Pt } from "../geometry/vec.ts";
import { thumbOf } from "../thumb.ts";
import { floorOf, polyOf, type Clip, type Sel } from "./ops.ts";

export type Tool = "select" | "wall" | "room" | "door" | "window" | "stair" | "roof" | "area" | "deck" | "measure" | "label" | "place";
export type Saving = "saved" | "saving" | "waiting" | "conflict" | "failed";
/** Where the drawing is looking: the plan point in the middle, and screen pixels to a millimetre. */
export interface View { cx: number; cy: number; k: number }
export interface Cut { side: "front" | "side" | "top"; at: number }
export type Draft =
  | { is: "wall"; chain: Pt[]; to: Pt; typed: string }
  | { is: "rect"; what: "room" | "roof" | "area" | "deck"; a: Pt; b: Pt; typed: string }
  | { is: "poly"; what: "area" | "deck"; pts: Pt[]; to: Pt }
  | { is: "measure"; a: Pt; b: Pt }
  | { is: "opening"; o: Opening }
  | { is: "stair"; s: Stair }
  | { is: "item"; i: Item }
  | { is: "box"; a: Pt; b: Pt };

export interface EditorState {
  id: string; name: string; rev: number;
  plan: Plan; floor: string;
  sel: Sel[]; hover: Sel | null;
  tool: Tool; placing: ItemDef | null;
  draft: Draft | null; guides: Guide[]; cursor: Pt | null;
  view: View; mode: "2d" | "3d";
  saving: Saving; error: string;
  undo: number; redo: number;
  /** Something is being dragged. */
  busy: boolean;
  door: OpeningKind; window: OpeningKind; stair: Stair["kind"]; roofKind: Roof["kind"]; area: Area["kind"]; deck: Deck["kind"];
  /** Roofs are drawn solid and can be picked. */
  roofs: boolean;
  levels: "this" | "upto" | "all"; lift: boolean; walls: "auto" | "up" | "low"; camera: "orbit" | "iso" | "top" | "walk";
  /** Doors, drawers and lids that are open. Only how it's being looked at, never part of the plan. */
  open: ReadonlySet<string>;
  /** The building cut open, and how far in. */
  cut: Cut | null;
}

const localKey = (id: string) => `planium.unsaved.${id}`;
export interface Unsaved { rev: number; doc: Plan; at: number }
export function unsaved(id: string): Unsaved | null {
  try { return JSON.parse(localStorage.getItem(localKey(id)) ?? "null") as Unsaved | null; } catch { return null; }
}
export const forget = (id: string) => { try { localStorage.removeItem(localKey(id)); } catch { /* nothing kept */ } };

let clip: Clip | null = null;
export const clipboard = { get: () => clip, set: (c: Clip | null) => { if (c) clip = c; } };

/**
 * One open plan: the document, what's selected, undo, and saving. The plan is
 * immutable; `change` and gestures swap in new ones.
 */
let serial = 0;
export class Editor {
  readonly serial = ++serial;
  state: EditorState;
  private listeners = new Set<() => void>();
  private past: Plan[] = [];
  private future: Plan[] = [];
  private timer: ReturnType<typeof setTimeout> | undefined;
  private keepTimer: ReturnType<typeof setTimeout> | undefined;
  private saved: Plan;
  private running = false;
  private retry = 2000;
  private closed = false;

  constructor(full: PlanFull, pending: Plan | null) {
    this.saved = full.doc;
    this.state = {
      id: full.id, name: full.name, rev: full.rev, plan: pending ?? full.doc, floor: full.doc.floors[0].id, sel: [], hover: null, tool: "select", placing: null, draft: null, guides: [], cursor: null,
      view: { cx: 0, cy: 0, k: 0 }, mode: "2d", saving: "saved", error: "", undo: 0, redo: 0, busy: false, door: "single", window: "casement", stair: "straight", roofKind: "gable", area: "patio", deck: "deck", roofs: false,
      levels: "upto", lift: false, walls: "auto", camera: "orbit", open: new Set(), cut: null,
    };
    if (pending) this.touch();
  }

  subscribe = (f: () => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  set(change: Partial<EditorState>) { this.state = { ...this.state, ...change }; this.listeners.forEach((f) => f()); }

  get floor() { return floorOf(this.state.plan, this.state.floor); }
  defOf = (i: Item) => defOf(this.state.plan, i);
  get wallT() { return getPrefs().wall; }
  get ground() { return this.state.plan.floors[0].id === this.floor.id; }

  /* -------------------------------------------------------------- changing */

  /** Shows a plan without making an undo step, in the middle of a gesture. */
  show(plan: Plan, more: Partial<EditorState> = {}) { this.set({ plan, ...more }); }
  /** Ends a gesture or edit: everything since `before` is one step. */
  commit(before: Plan, more: Partial<EditorState> = {}) {
    if (this.state.plan !== before) {
      this.past.push(before);
      if (this.past.length > 300) this.past.shift();
      this.future = [];
      this.touch();
    }
    this.set({ ...more, ...this.counts(), sel: (more.sel ?? this.state.sel).filter((s) => polyOf(this.state.plan, this.floor, s)) });
  }
  change(fn: (p: Plan) => Plan, more: Partial<EditorState> = {}) {
    const before = this.state.plan, plan = fn(before);
    if (plan !== before) this.show(plan);
    this.commit(before, more);
  }
  private counts = () => ({ undo: this.past.length, redo: this.future.length });
  private step(from: Plan[], to: Plan[]) {
    const plan = from.pop();
    if (!plan || this.state.busy) { if (plan) from.push(plan); return; }
    to.push(this.state.plan);
    const floor = plan.floors.some((f) => f.id === this.state.floor) ? this.state.floor : plan.floors[0].id;
    this.set({ plan, floor, draft: null, guides: [], ...this.counts(), sel: this.state.sel.filter((s) => polyOf(plan, floorOf(plan, floor), s)) });
    this.touch();
  }
  undo = () => this.step(this.past, this.future);
  redo = () => this.step(this.future, this.past);

  /** What the 3D view shows, as a picture. `real` takes it in the Realistic look. */
  picture: (width: number, real: boolean) => Promise<Blob> = () => Promise.reject(new Error("Open the 3D view first."));
  /** The plan as someone else left it: an agent, or another tab. Undo goes back to before. */
  take(full: PlanFull): boolean {
    if (this.dirty || this.state.busy || this.state.draft || this.running || full.rev <= this.state.rev) return false;
    this.past.push(this.state.plan); this.future = [];
    this.saved = full.doc;
    const floor = full.doc.floors.some((f) => f.id === this.state.floor) ? this.state.floor : full.doc.floors[0].id;
    this.set({ plan: full.doc, rev: full.rev, name: full.name, floor, ...this.counts(), sel: this.state.sel.filter((s) => polyOf(full.doc, floorOf(full.doc, floor), s)), saving: "saved", error: "" });
    return true;
  }
  /** What opens on something: the 3D view knows, as it has the models. */
  partsOf: (s: Sel) => string[] = () => [];
  /** Opens what's shut, or shuts it if all of it is open. */
  toggle(keys: string[]) { if (!keys.length) return; const open = new Set(this.state.open), shut = keys.every((k) => open.has(k)); for (const k of keys) if (shut) open.delete(k); else open.add(k); this.set({ open }); }

  select(sel: Sel[]) { this.set({ sel }); }
  use(tool: Tool, placing: ItemDef | null = null) { this.set({ tool, placing, draft: null, guides: [], hover: null, ...(tool === "select" ? {} : { sel: [] }) }); }
  place(def: ItemDef) {
    setPrefs({ recent: [def.id, ...getPrefs().recent.filter((x) => x !== def.id)].slice(0, 12) });
    this.use("place", def);
  }

  /* ---------------------------------------------------------------- saving */

  private touch() {
    if (this.state.saving === "conflict") return void this.keep();
    this.state = { ...this.state, saving: "waiting" };
    clearTimeout(this.keepTimer);
    this.keepTimer = setTimeout(() => this.keep(), 150);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.save(), 900);
  }
  /** The copy in the browser, until the server has it. */
  private keep() {
    try { localStorage.setItem(localKey(this.state.id), JSON.stringify({ rev: this.state.rev, doc: this.state.plan, at: Date.now() } satisfies Unsaved)); } catch { /* no room: the server copy is on its way */ }
  }
  async save(): Promise<void> {
    clearTimeout(this.timer);
    if (this.running || this.state.saving === "conflict") return;
    const doc = this.state.plan;
    if (doc === this.saved) { this.set({ saving: "saved", error: "" }); return forget(this.state.id); }
    if (this.state.busy) { this.timer = setTimeout(() => void this.save(), 500); return; }
    this.running = true;
    this.set({ saving: "saving" });
    try {
      const r = await api<PlanInfo>(`/plans/${this.state.id}`, { method: "PUT", json: { base: this.state.rev, doc, thumb: thumbOf(doc) } });
      this.saved = doc;
      this.retry = 2000;
      this.running = false;
      this.set({ rev: r.rev, error: "" });
      if (this.state.plan === doc) { clearTimeout(this.keepTimer); forget(this.state.id); this.set({ saving: "saved" }); } else { this.keep(); await this.save(); }
    } catch (e) {
      this.running = false;
      this.keep();
      if (e instanceof ApiError && e.status === 409) return this.set({ saving: "conflict", error: message(e) });
      this.set({ saving: "failed", error: message(e) });
      const again = !(e instanceof ApiError) || e.status === 0 || e.status >= 500 || e.status === 429 || e.status === 401;
      if (again && !this.closed) { this.timer = setTimeout(() => void this.save(), this.retry); this.retry = Math.min(30_000, this.retry * 2); }
    }
  }
  /** Leaving the page: keep a copy and send what's left. */
  close() {
    this.closed = true;
    clearTimeout(this.timer);
    if (this.state.plan !== this.saved) { this.keep(); void this.save(); }
  }
  open() { this.closed = false; }
  get dirty() { return this.state.plan !== this.saved; }
}

export const EditorContext = createContext<Editor | null>(null);
export function useEditor(): Editor {
  const e = useContext(EditorContext);
  if (!e) throw new Error("useEditor needs an open plan");
  return e;
}
/** Part of the open plan's state. Redraws only when that part changes. */
export function useEd<T>(pick: (s: EditorState) => T): T {
  const e = useEditor(), fn = useRef(pick);
  fn.current = pick;
  return useSyncExternalStore(e.subscribe, () => fn.current(e.state));
}
