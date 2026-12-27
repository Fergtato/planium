import type { ReactNode } from "react";
import { Button, Icon, Kbd, Menu, MenuItem, MenuSeparator, MenuTitle, useDialog, usePopover, type IconName } from "hexium";
import { AREAS, emptyFloor, WINDOWS, DOORS, type Floor } from "../../shared/plan.ts";
import { outsideWalls } from "../geometry/edit.ts";
import { OPENINGS } from "../geometry/openings.ts";
import { setPrefs, usePrefs } from "../prefs";
import { Length } from "./Field";
import { ToolIcon, type ToolIconName } from "./icons";
import { AREA_NAMES } from "./Inspector";
import { fitView, zoomBy } from "./Stage";
import { useEd, useEditor, type EditorState, type Tool } from "./store.ts";

const TOOLS: { id: Tool; name: string; key: string; icon?: IconName; tool?: ToolIconName; gap?: boolean }[] = [
  { id: "select", name: "Select", key: "V", icon: "cursor" }, { id: "wall", name: "Wall", key: "W", tool: "wall", gap: true }, { id: "room", name: "Room", key: "R", tool: "room" }, { id: "door", name: "Door", key: "D", tool: "door" }, { id: "window", name: "Window", key: "N", tool: "window" },
  { id: "stair", name: "Stairs", key: "S", tool: "stairs" }, { id: "roof", name: "Roof", key: "F", tool: "roof" }, { id: "area", name: "Outside area", key: "A", tool: "area", gap: true }, { id: "measure", name: "Measure", key: "M", tool: "measure" }, { id: "label", name: "Label", key: "T", tool: "label" },
];
export function Tools() {
  const ed = useEditor(), tool = useEd((s) => s.tool);
  return (
    <div className="pl-tools cx-floating" role="toolbar" aria-label="Tools" aria-orientation="vertical">
      {TOOLS.map((t) => (
        <button key={t.id} type="button" aria-label={t.name} aria-pressed={tool === t.id || (t.id === "select" && tool === "place")} className={t.gap ? "has-gap" : undefined} onClick={() => ed.use(t.id)}>
          {t.icon ? <Icon name={t.icon} size={18} /> : <ToolIcon name={t.tool!} />}
          <span className="pl-tools__tip">{t.name}<Kbd>{t.key}</Kbd></span>
        </button>
      ))}
    </div>
  );
}

const Chips = <T extends string>({ value, options, onPick }: { value: T; options: { value: T; label: string }[]; onPick: (v: T) => void }) => {
  const { ref, open, close, trigger } = usePopover<HTMLButtonElement>();
  return <>
    <button type="button" {...trigger} className="pl-pickbtn">{options.find((o) => o.value === value)?.label}<Icon name="chevron-down" size={14} /></button>
    <Menu open={open} onClose={close} anchor={ref}>{options.map((o) => <MenuItem key={o.value} checked={o.value === value} onClick={() => { onPick(o.value); close(); }}>{o.label}</MenuItem>)}</Menu>
  </>;
};

/** What the chosen tool does and its few settings, above the drawing. */
export function Options() {
  const ed = useEditor(), tool = useEd((s) => s.tool), draft = useEd((s) => s.draft?.is), placing = useEd((s) => s.placing), { wall } = usePrefs();
  const door = useEd((s) => s.door), window_ = useEd((s) => s.window), stair = useEd((s) => s.stair), roof = useEd((s) => s.roofKind), area = useEd((s) => s.area);
  const keys = (list: [string, string][]) => list.map(([k, t]) => <span key={k} className="pl-hint"><Kbd>{k}</Kbd>{t}</span>);
  let body: ReactNode = null;
  if (tool === "wall") body = <><Length name="Thick" value={wall} min={10} max={1000} onSet={(v) => setPrefs({ wall: v })} />{keys(draft ? [["0–9", "type a length"], ["Esc", "finish"]] : [["Shift", "straight or 45°"], ["Alt", "place freely"]])}</>;
  if (tool === "room") body = <><Length name="Walls" value={wall} min={10} max={1000} onSet={(v) => setPrefs({ wall: v })} />{draft ? keys([["0–9", "type 4000 x 3000"], ["Enter", "done"]]) : <span className="pl-hint">Drag a rectangle. Sizes are inside the walls.</span>}</>;
  if (tool === "door") body = <><Chips value={door} options={[...DOORS, "opening" as const].map((k) => ({ value: k, label: OPENINGS[k].name }))} onPick={(k) => ed.set({ door: k })} />{keys([["R", "other hinge"]])}</>;
  if (tool === "window") body = <Chips value={window_} options={WINDOWS.map((k) => ({ value: k, label: OPENINGS[k].name }))} onPick={(k) => ed.set({ window: k })} />;
  if (tool === "stair") body = <><Chips value={stair} options={[{ value: "straight", label: "Straight" }, { value: "l", label: "Quarter turn" }, { value: "u", label: "Half turn" }, { value: "spiral", label: "Spiral" }]} onPick={(k) => ed.set({ stair: k })} />{keys([["R", "turn"]])}</>;
  if (tool === "roof") body = <><Chips value={roof} options={[{ value: "gable", label: "Gable" }, { value: "hip", label: "Hip" }, { value: "shed", label: "Single slope" }, { value: "flat", label: "Flat" }]} onPick={(k) => ed.set({ roofKind: k })} /><span className="pl-hint">Click to cover the building, or drag a rectangle.</span></>;
  if (tool === "area") body = <><Chips value={area} options={AREAS.map((k) => ({ value: k, label: AREA_NAMES[k] }))} onPick={(k) => ed.set({ area: k })} />{draft === "poly" ? keys([["Enter", "finish"]]) : <span className="pl-hint">Drag a rectangle, or click corner by corner.</span>}</>;
  if (tool === "measure") body = <span className="pl-hint">Click two points.</span>;
  if (tool === "label") body = <span className="pl-hint">Click where the label goes.</span>;
  if (tool === "place") body = <><strong>{placing?.name}</strong>{keys([["R", "turn"], ["Shift", "place several"], ["Esc", "cancel"]])}</>;
  return body && <div className="pl-options cx-floating" key={tool}>{body}</div>;
}

const CAMERAS: { id: EditorState["camera"]; name: string; key: string; tool: ToolIconName }[] = [
  { id: "orbit", name: "Orbit", key: "1", tool: "orbit" }, { id: "iso", name: "Isometric", key: "2", tool: "iso" }, { id: "top", name: "From above", key: "3", tool: "top" }, { id: "walk", name: "Walk through", key: "4", tool: "walk" },
];
/** Ways of looking at the plan in 3D. */
export function Cameras() {
  const ed = useEditor(), camera = useEd((s) => s.camera);
  return (
    <div className="pl-tools cx-floating" role="toolbar" aria-label="Camera" aria-orientation="vertical">
      {CAMERAS.map((c) => <button key={c.id} type="button" aria-label={c.name} aria-pressed={camera === c.id} className={c.id === "walk" ? "has-gap" : undefined} onClick={() => ed.set({ camera: c.id })}><ToolIcon name={c.tool} /><span className="pl-tools__tip">{c.name}<Kbd>{c.key}</Kbd></span></button>)}
    </div>
  );
}
/** What 3D shows: walls, floors, the roof and room names. */
export function View3dOptions({ phone }: { phone: boolean }) {
  const ed = useEditor(), { ref, open, close, trigger } = usePopover<HTMLButtonElement>(), { roomLabels } = usePrefs();
  const walls = useEd((s) => s.walls), levels = useEd((s) => s.levels), lift = useEd((s) => s.lift), camera = useEd((s) => s.camera), many = useEd((s) => s.plan.floors.length > 1), roof = useEd((s) => s.plan.roofs.length > 0);
  return <>
    <button type="button" {...trigger} className="pl-floorbtn cx-floating" aria-label="View options"><Icon name="eye" size={16} /></button>
    <Menu open={open} onClose={close} anchor={ref} placement="top-end">
      {phone && <><MenuTitle>Camera</MenuTitle>{CAMERAS.map((c) => <MenuItem key={c.id} checked={camera === c.id} onClick={() => { ed.set({ camera: c.id }); close(); }}>{c.name}</MenuItem>)}<MenuSeparator /></>}
      <MenuTitle>Walls</MenuTitle>
      <MenuItem checked={walls === "auto"} onClick={() => ed.set({ walls: "auto" })}>Hide the ones in the way</MenuItem>
      <MenuItem checked={walls === "up"} onClick={() => ed.set({ walls: "up" })}>All up</MenuItem>
      <MenuItem checked={walls === "low"} onClick={() => ed.set({ walls: "low" })}>All low</MenuItem>
      {many && <><MenuSeparator /><MenuTitle>Floors</MenuTitle>
        <MenuItem checked={levels === "this"} onClick={() => ed.set({ levels: "this" })}>This floor only</MenuItem>
        <MenuItem checked={levels === "upto"} onClick={() => ed.set({ levels: "upto" })}>This floor and below</MenuItem>
        <MenuItem checked={levels === "all"} onClick={() => ed.set({ levels: "all" })}>{roof ? "Everything, with the roof" : "Every floor"}</MenuItem>
        <MenuItem checked={lift} onClick={() => ed.set({ lift: !lift, ...(lift ? {} : { levels: "all" }) })}>Lift floors apart</MenuItem></>}
      <MenuSeparator />
      {!many && roof && <MenuItem checked={levels === "all"} onClick={() => ed.set({ levels: levels === "all" ? "upto" : "all" })}>Roof</MenuItem>}
      <MenuItem checked={roomLabels} onClick={() => setPrefs({ roomLabels: !roomLabels })}>Room names</MenuItem>
    </Menu>
  </>;
}

/** Which floor is shown. One floor is one quiet word. */
export function Floors() {
  const ed = useEditor(), dialog = useDialog(), plan = useEd((s) => s.plan), fid = useEd((s) => s.floor), { ref, open, close, trigger } = usePopover<HTMLButtonElement>();
  const at = Math.max(0, plan.floors.findIndex((f) => f.id === fid)), f = plan.floors[at];
  const add = (copy: boolean) => {
    const top = plan.floors[plan.floors.length - 1], n = plan.floors.length, fresh: Floor = { ...emptyFloor(["Ground floor", "First floor", "Second floor", "Third floor"][n] ?? `Floor ${n}`), height: top.height, ...(copy ? outsideWalls(top) : {}) };
    // The roof moves up to sit on the new top floor.
    const lifted = top.items.filter((i) => i.roof);
    ed.change((p) => ({ ...p, floors: [...p.floors.map((x) => (x.id === top.id && lifted.length ? { ...x, items: x.items.filter((i) => !i.roof) } : x)), { ...fresh, items: lifted }], roofs: p.roofs.map((r) => (r.floor === top.id ? { ...r, floor: fresh.id } : r)) }), { floor: fresh.id, sel: [] });
    close();
  };
  const remove = async () => {
    close();
    if (await dialog.confirm(`Delete ${f.name.toLowerCase()} and everything on it?`, { confirmLabel: "Delete floor", danger: true })) ed.change((p) => ({ ...p, floors: p.floors.filter((x) => x.id !== f.id), roofs: p.roofs.filter((r) => r.floor !== f.id) }), { floor: plan.floors[at ? at - 1 : 1].id, sel: [] });
  };
  return <>
    <button type="button" {...trigger} className="pl-floorbtn cx-floating">{f.name}<Icon name="chevron-down" size={14} /></button>
    <Menu open={open} onClose={close} anchor={ref} placement="top-end">
      {[...plan.floors].reverse().map((x) => <MenuItem key={x.id} checked={x.id === f.id} onClick={() => { ed.set({ floor: x.id, sel: [], draft: null }); close(); }}>{x.name}</MenuItem>)}
      <MenuSeparator />
      <MenuItem icon="plus" onClick={() => add(true)}>Add floor with these outside walls</MenuItem>
      <MenuItem icon="plus" onClick={() => add(false)}>Add empty floor</MenuItem>
      {plan.floors.length > 1 && <MenuItem icon="trash" danger onClick={() => void remove()}>Delete this floor</MenuItem>}
    </Menu>
  </>;
}
export function Zoom() {
  return <div className="pl-zoom cx-floating"><Button variant="ghost" size="sm" icon="minus" aria-label="Zoom out" onClick={() => zoomBy(1 / 1.4)} /><Button variant="ghost" size="sm" icon="fit" aria-label="Fit the plan" title="Fit the plan (Ctrl 0)" onClick={fitView} /><Button variant="ghost" size="sm" icon="plus" aria-label="Zoom in" onClick={() => zoomBy(1.4)} /></div>;
}
