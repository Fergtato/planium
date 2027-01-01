import { Button, Icon, Toggle, type IconName } from "hexium";
import { AREAS, DOORS, FINISHES, floorBase, WINDOWS, type Deck, type Finish, type Floor, type Plan } from "../../shared/plan.ts";
import { lookUp } from "../catalogue/index.ts";
import { U } from "../catalogue/kit.ts";
import { clampOpenings, setWallLength } from "../geometry/edit.ts";
import { hostFloor, stairRise } from "../geometry/levels.ts";
import { isWindow, OPENINGS } from "../geometry/openings.ts";
import { compass, roofRise, slopeAt } from "../geometry/roof.ts";
import { risers } from "../geometry/stairs.ts";
import { fmt, fmtArea } from "../geometry/units.ts";
import { area, dist, mod } from "../geometry/vec.ts";
import { shapes } from "../geometry/walls.ts";
import { usePrefs } from "../prefs";
import { ToolIcon, type ToolIconName } from "./icons";
import { Length, Num, Pick, Words } from "./Field";
import { actions } from "./keys.ts";
import { alignSel, atSlot, editItems, hostOf, nameRoom, onFloor, rackSlots, setDecks, setRoom, settle, setWall, turnSel, zOf, type Align } from "./ops.ts";
import { useEd, useEditor } from "./store.ts";

const FINISH_NAMES: Record<Finish, string> = { wood: "Wood", concrete: "Concrete", tile: "Tiles", carpet: "Carpet", epoxy: "Workshop epoxy" };
export const AREA_NAMES: Record<(typeof AREAS)[number], string> = { drive: "Driveway", gravel: "Gravel", patio: "Patio", grass: "Grass", planting: "Planting", decking: "Decking" };
const ALIGN: { how: Align; name: string; d: string }[] = [
  { how: "left", name: "Align left", d: "M4 4v16 M8 7h12v4H8z M8 14h7v4H8z" }, { how: "middle", name: "Align middles", d: "M12 4v16 M6 7h12v4H6z M8 14h8v4H8z" }, { how: "right", name: "Align right", d: "M20 4v16 M4 7h12v4H4z M9 14h7v4H9z" }, { how: "across", name: "Space evenly across", d: "M4 4v16 M20 4v16 M9 8h6v8H9z" },
  { how: "top", name: "Align tops", d: "M4 4h16 M7 8v12h4V8z M14 8v7h4V8z" }, { how: "centre", name: "Align centres", d: "M4 12h16 M7 6v12h4V6z M14 8v8h4V8z" }, { how: "bottom", name: "Align bottoms", d: "M4 20h16 M7 4v12h4V4z M14 9v7h4V9z" }, { how: "down", name: "Space evenly down", d: "M4 4h16 M4 20h16 M8 9v6h8V9z" },
];

export function Act({ icon, tool, name, kbd, on, onClick, danger, disabled }: { icon?: IconName; tool?: ToolIconName; name: string; kbd?: string; on?: boolean; onClick: () => void; danger?: boolean; disabled?: boolean }) {
  return <button type="button" className={`pl-act${danger ? " is-danger" : ""}`} disabled={disabled} aria-pressed={on} title={kbd ? `${name} (${kbd})` : name} aria-label={name} onClick={onClick}>{tool ? <ToolIcon name={tool} size={16} /> : <Icon name={icon!} size={16} />}</button>;
}

export function Inspector() {
  const ed = useEditor(), sel = useEd((s) => s.sel), plan = useEd((s) => s.plan), fid = useEd((s) => s.floor);
  const f = plan.floors.find((x) => x.id === fid) ?? plan.floors[0];
  const mode = useEd((s) => s.mode), open = useEd((s) => s.open), parts = mode === "3d" && sel.length === 1 ? ed.partsOf(sel[0]) : [];
  if (sel.length === 0) return <FloorDetails plan={plan} f={f} />;
  const items = f.items.filter((i) => sel.some((s) => s.kind === "item" && s.id === i.id)), locked = items.some((i) => i.locked), grouped = items.length > 1 && !!items[0].group && items.every((i) => i.group === items[0].group);
  const kinds = new Set(sel.map((s) => s.kind)), can = (...k: string[]) => sel.some((s) => k.includes(s.kind));
  return (
    <div className="pl-details" key={sel.map((s) => s.id).join()}>
      {sel.length > 1 ? <Head name={`${sel.length} selected`} /> : <One plan={plan} f={f} />}
      {sel.length > 1 && kinds.has("item") && items.length > 1 && <div className="pl-align">{ALIGN.map((a) => <button key={a.how} type="button" className="pl-act" title={a.name} aria-label={a.name} disabled={(a.how === "across" || a.how === "down") && items.length < 3} onClick={() => ed.change((p) => alignSel(p, f.id, sel, a.how))}><svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden><path d={a.d} /></svg></button>)}</div>}
      {!(sel.length === 1 && sel[0].kind === "room") && (
        <div className="pl-acts">
          {parts.length > 0 && <Act tool="open" name={parts.every((k) => open.has(k)) ? "Shut" : "Open"} kbd="E" on={parts.every((k) => open.has(k))} onClick={() => ed.toggle(parts)} />}
          {can("item", "stair", "roof") && <Act tool="turn" name="Turn a quarter" kbd="R" onClick={() => actions.turn(ed)} disabled={locked && items.length === sel.length} />}
          {can("item", "stair", "opening") && <Act tool="flip" name="Flip" kbd="F" onClick={() => actions.flip(ed)} />}
          {can("item", "stair", "roof", "area", "deck", "label", "measure") && <Act icon="copy" name="Duplicate" kbd="Ctrl D" onClick={() => actions.duplicate(ed)} />}
          {items.length > 1 && <Act icon="link" name={grouped ? "Ungroup" : "Group"} kbd="Ctrl G" on={grouped} onClick={() => actions.group(ed)} />}
          {items.length > 0 && <Act icon="lock" name={locked ? "Unlock" : "Lock in place"} kbd="Ctrl L" on={locked} onClick={() => actions.lock(ed)} />}
          {items.length > 0 && <Act tool="accent" name={items.some((i) => i.accent) ? "Remove the accent colour" : "Use the accent colour"} on={items.some((i) => i.accent)} onClick={() => actions.accent(ed)} />}
          <Act icon="trash" name="Delete" kbd="Del" danger disabled={locked && items.length === sel.length} onClick={() => actions.remove(ed)} />
        </div>
      )}
    </div>
  );
}
const Head = ({ name, note }: { name: string; note?: string }) => <header className="pl-details__head"><h2>{name}</h2>{note && <p>{note}</p>}</header>;

function FloorDetails({ plan, f }: { plan: Plan; f: Floor }) {
  const ed = useEditor(), { units, wall } = usePrefs(), rooms = shapes(f).rooms, total = rooms.reduce((n, r) => n + r.area, 0);
  const set = (change: Partial<Floor>) => ed.change((p) => onFloor(p, f.id, (g) => clampOpenings({ ...g, ...change })));
  return (
    <div className="pl-details">
      <Head name={f.name} note={f.mezz ? `Part of ${hostFloor(plan, f).name}` : rooms.length ? `${fmtArea(total, units)} inside` : undefined} />
      {plan.floors.length > 1 && <Words name="Name" value={f.name} onSet={(name) => name.trim() && set({ name: name.trim() })} />}
      <div className="pl-fields">{f.mezz && <Length name="Floor at" value={f.mezz} min={500} max={18000} step={50} onSet={(mezz) => set({ mezz })} />}<Length name="Ceiling" value={f.height} min={1500} max={20000} step={50} onSet={(height) => set({ height })} /></div>
      {rooms.length > 0 && <ul className="pl-rooms">{[...rooms].sort((a, b) => b.area - a.area).map((r) => <li key={r.key}><button type="button" onClick={() => ed.select([{ kind: "room", id: r.key }])}><span>{r.name || "Unnamed room"}</span><i>{fmtArea(r.area, units)}</i></button></li>)}</ul>}
      {f.mezz && !f.decks?.length && <p className="pl-muted">Choose Platform and drag where its floor goes.</p>}
      {!f.mezz && !rooms.length && !f.walls.length && <p className="pl-muted">Choose Room and drag a rectangle to start. New walls are {fmt(wall, units)} thick.</p>}
    </div>
  );
}

function One({ plan, f }: { plan: Plan; f: Floor }) {
  const ed = useEditor(), s = useEd((x) => x.sel[0]), { units } = usePrefs();
  const floor = (fn: (g: Floor) => Floor) => ed.change((p) => onFloor(p, f.id, fn));
  const patch = <K extends "openings" | "stairs" | "labels" | "measures">(key: K, change: Partial<Floor[K][number]>) => floor((g) => clampOpenings({ ...g, [key]: (g[key] as { id: string }[]).map((x) => (x.id === s.id ? { ...x, ...change } : x)) }));
  switch (s.kind) {
    case "item": {
      const i = f.items.find((x) => x.id === s.id);
      if (!i) return null;
      const def = ed.defOf(i), host = hostOf(plan, f, i), z = zOf(plan, i), roof = i.roof ? plan.roofs.find((r) => r.id === i.roof) : undefined, slope = roof && slopeAt(roof, i.x, i.y), known = lookUp(plan, i.def);
      const set = (c: Partial<typeof i>) => ed.change((p) => editItems(p, f.id, new Set([i.id]), (x) => ({ ...x, ...c }))), true_ = i.w === def.w && i.d === def.d && i.h === def.h;
      const rack = host && ed.defOf(host).rack && def.units ? ed.defOf(host).rack! : null, slot = rack ? Math.round((z - zOf(plan, host!) - rack.z) / U) : 0;
      const move = (by: number) => { const n = Math.ceil(def.units!), taken = rackSlots(plan, f, host!).filter((t) => t.id !== i.id); for (let q = slot + by; q >= 0 && q + n <= rack!.units; q += by) if (!taken.some((t) => q < t.to && q + n > t.from)) return set({ z: atSlot(plan, host!, q) }); };
      return <>
        <Head name={i.name || def.name} note={known ? def.group : "Not in the library any more"} />
        <div className="pl-fields is-three"><Length name="W" value={i.w} onSet={(w) => set({ w })} disabled={i.locked} /><Length name="D" value={i.d} onSet={(d) => set({ d })} disabled={i.locked} /><Length name="H" value={i.h} onSet={(h) => set({ h })} disabled={i.locked} /></div>
        {!true_ && <Button size="sm" variant="ghost" onClick={() => set({ w: def.w, d: def.d, h: def.h })}>Back to true size</Button>}
        {!roof && <div className="pl-fields"><Num name="Turn" unit="°" value={i.rot} min={-3600} max={3600} step={5} onSet={(r) => ed.change((p) => turnSel(p, f.id, [s], mod(r, 360) - i.rot))} />{!rack && <Length name="Up" value={z} min={0} max={20000} onSet={(v) => set({ z: v })} />}</div>}
        {rack && <div className="pl-slot"><span>Rack unit {slot + 1} of {rack.units}</span><Act icon="arrow-down" name="Move down the rack" onClick={() => move(-1)} /><Act icon="arrow-up" name="Move up the rack" onClick={() => move(1)} /></div>}
        {host && !rack && <p className="pl-muted">On {(host.name || ed.defOf(host).name).toLowerCase()}. <button type="button" className="pl-linkish" onClick={() => ed.change((p) => editItems(p, f.id, new Set([i.id]), (x) => settle(p, f, { ...x, z: 0 })))}>Settle again</button></p>}
        {slope && <p className="pl-muted">Tilted {Math.round(slope.tilt)}°{slope.tilt ? `, facing ${compass(slope.faces)}` : ""}.</p>}
        {def.rack && <p className="pl-muted">{def.rack.units - rackSlots(plan, f, i).reduce((n, t) => n + t.to - t.from, 0)} of {def.rack.units} units free. Drop rack gear on it.</p>}
        <Words name="Name" value={i.name ?? ""} placeholder={def.name} onSet={(name) => set({ name: name.trim() || undefined })} />
      </>;
    }
    case "wall": {
      const w = shapes(f).walls.get(s.id);
      if (!w) return null;
      const one = new Set([s.id]);
      return <>
        <Head name="Wall" note="Change a length on the drawing, or here." />
        <div className="pl-fields">
          <Length name="Length" value={w.len} min={50} onSet={(v) => floor((g) => setWallLength(g, s.id, v))} />
          <Length name="Thick" value={w.wall.t} min={10} max={2000} onSet={(t) => ed.change((p) => setWall(p, f.id, one, { t }))} />
          <Length name="Height" value={w.wall.h ?? f.height} min={100} max={20000} step={50} onSet={(h) => ed.change((p) => setWall(p, f.id, one, { h: h === f.height ? undefined : h }))} />
        </div>
      </>;
    }
    case "opening": {
      const o = f.openings.find((x) => x.id === s.id);
      if (!o) return null;
      const win = isWindow(o.kind), swaps = OPENINGS[o.kind].swings, kinds = win ? WINDOWS : [...DOORS, "opening" as const];
      return <>
        <Head name={OPENINGS[o.kind].name} />
        <Pick name="Kind" value={o.kind} options={kinds.map((k) => ({ value: k, label: OPENINGS[k].name }))} onSet={(kind) => patch("openings", { kind, w: OPENINGS[kind].w, h: OPENINGS[kind].h, sill: OPENINGS[kind].sill })} />
        <div className="pl-fields is-three"><Length name="W" value={o.w} min={200} max={12000} step={50} onSet={(v) => patch("openings", { w: v })} /><Length name="H" value={o.h} min={200} max={12000} step={50} onSet={(h) => patch("openings", { h })} /><Length name="Sill" value={o.sill} min={0} max={5000} step={50} onSet={(sill) => patch("openings", { sill })} /></div>
        {swaps && <Toggle checked={!!o.flip} onChange={(flip) => patch("openings", { flip })} label="Other side of the wall" />}
        {swaps && <Toggle checked={!!o.hinge} onChange={(hinge) => patch("openings", { hinge })} label="Other end" />}
      </>;
    }
    case "stair": {
      const x = f.stairs.find((q) => q.id === s.id);
      if (!x) return null;
      const rise = stairRise(plan, f, x), { n, r } = risers(rise), base = floorBase(plan, f.id), higher = plan.floors.filter((g) => g.id !== f.id && floorBase(plan, g.id) > base + 99);
      const go = (v: string) => patch("stairs", v === "height" ? { to: undefined, rise } : v === "next" ? { to: undefined, rise: undefined } : { to: v, rise: undefined });
      return <>
        <Head name="Stairs" note={`${n} steps of ${fmt(r, units)}, up ${fmt(rise, units)}`} />
        <Pick name="Goes to" value={x.rise ? "height" : x.to && higher.some((g) => g.id === x.to) ? x.to : "next"} options={[{ value: "next", label: "The next floor" }, ...higher.map((g) => ({ value: g.id, label: g.name })), { value: "height", label: "A set height" }]} onSet={go} />
        <Pick name="Kind" value={x.kind} options={[{ value: "straight", label: "Straight" }, { value: "l", label: "Quarter turn" }, { value: "u", label: "Half turn" }, { value: "spiral", label: "Spiral" }]} onSet={(kind) => patch("stairs", { kind, ...(kind === "spiral" ? { w: Math.max(1500, x.w) } : x.kind === "spiral" ? { w: 900 } : {}) })} />
        <div className="pl-fields"><Length name="Width" value={x.w} min={500} max={6000} step={50} onSet={(w) => patch("stairs", { w })} />{x.kind !== "spiral" && <Length name="Length" value={x.l} min={1000} max={12000} step={50} onSet={(l) => patch("stairs", { l })} />}{x.rise && <Length name="Up" value={x.rise} min={100} max={20000} step={50} onSet={(v) => patch("stairs", { rise: v })} />}</div>
        <Toggle checked={!!x.rail} onChange={(rail) => patch("stairs", { rail: rail || undefined })} label="Handrails" />
      </>;
    }
    case "roof": {
      const r = plan.roofs.find((q) => q.id === s.id);
      if (!r) return null;
      const set = (c: Partial<typeof r>) => ed.change((p) => ({ ...p, roofs: p.roofs.map((q) => (q.id === r.id ? { ...q, ...c } : q)) }));
      return <>
        <Head name="Roof" note={r.kind === "flat" ? undefined : `Rises ${fmt(roofRise(r), units)}`} />
        <Pick name="Kind" value={r.kind} options={[{ value: "flat", label: "Flat" }, { value: "shed", label: "Single slope" }, { value: "gable", label: "Gable" }, { value: "hip", label: "Hip" }]} onSet={(kind) => set({ kind, pitch: kind === "flat" ? 0 : r.pitch || 30 })} />
        <div className="pl-fields"><Length name="W" value={r.w} min={500} step={50} onSet={(w) => set({ w })} /><Length name="D" value={r.d} min={500} step={50} onSet={(d) => set({ d })} />{r.kind !== "flat" && <Num name="Pitch" unit="°" value={r.pitch} min={1} max={75} onSet={(pitch) => set({ pitch })} />}<Length name="Overhang" value={r.overhang} min={0} max={5000} step={50} onSet={(overhang) => set({ overhang })} /><Length name="Starts at" value={r.z ?? plan.floors.find((g) => g.id === r.floor)?.height ?? 0} min={0} max={20000} step={50} onSet={(z) => set({ z })} /></div>
      </>;
    }
    case "area": {
      const a = plan.areas.find((q) => q.id === s.id);
      if (!a) return null;
      const set = (c: Partial<typeof a>) => ed.change((p) => ({ ...p, areas: p.areas.map((q) => (q.id === a.id ? { ...q, ...c } : q)) }));
      return <><Head name={AREA_NAMES[a.kind]} note={fmtArea(Math.abs(area(a.pts)), units)} /><Pick name="Kind" value={a.kind} options={AREAS.map((k) => ({ value: k, label: AREA_NAMES[k] }))} onSet={(kind) => set({ kind })} /></>;
    }
    case "label": { const l = f.labels.find((q) => q.id === s.id); return l ? <><Head name="Label" /><Words name="Text" value={l.text} onSet={(text) => text.trim() && patch("labels", { text })} /><div className="pl-fields"><Length name="Size" value={l.size} min={50} max={5000} step={50} onSet={(size) => patch("labels", { size })} /></div></> : null; }
    case "measure": { const m = f.measures.find((q) => q.id === s.id); return m ? <Head name="Measurement" note={fmt(dist([m.x1, m.y1], [m.x2, m.y2]), units)} /> : null; }
    case "room": {
      const r = shapes(f).rooms.find((q) => q.key === s.id);
      if (!r) return null;
      // A room that gets a new record can change its key's details but never its key.
      const set = (c: Parameters<typeof setRoom>[3]) => ed.change((p) => setRoom(p, f.id, r.key, c)), i = r.info, upstairs = plan.floors[0].id !== f.id && !f.mezz;
      return <>
        <Head name={r.name || "Room"} note={fmtArea(r.area, units)} />
        <Words name="Name" value={r.name} placeholder="Workshop" onSet={(name) => ed.change((p) => nameRoom(p, f.id, r.key, name))} />
        <div className="pl-fields"><Length name="Level" value={i?.level ?? 0} min={-5000} max={5000} step={50} disabled={!!i?.open} onSet={(level) => set({ level })} /><Length name="Ceiling" value={i?.ceiling ?? f.height - (i?.level ?? 0)} min={1500} max={20000} step={50} onSet={(ceiling) => set({ ceiling: ceiling === f.height - (i?.level ?? 0) ? undefined : ceiling })} /></div>
        {!i?.open && <Pick name="Floor" value={i?.finish ?? "concrete"} options={FINISHES.map((k) => ({ value: k, label: FINISH_NAMES[k] }))} onSet={(finish) => set({ finish: finish === "concrete" ? undefined : finish })} />}
        {upstairs && <Toggle checked={!!i?.open} onChange={(open) => set({ open })} label="Open to the room below" />}
      </>;
    }
    case "deck": {
      const d = f.decks?.find((q) => q.id === s.id);
      if (!d) return null;
      const set = (c: Partial<Deck>) => ed.change((p) => setDecks(p, f.id, (l) => l.map((q) => (q.id === d.id ? { ...q, ...c } : q)))), first = plan.floors[0].id === f.id;
      return <>
        <Head name={d.kind === "deck" ? "Platform" : "Opening in the floor"} note={fmtArea(Math.abs(area(d.pts)), units)} />
        {!first && <Pick name="Kind" value={d.kind} options={[{ value: "deck", label: "Platform" }, { value: "void", label: "Opening in the floor" }]} onSet={(kind) => set({ kind })} />}
        <Pick name="Railing" value={d.rail ?? "none"} options={[{ value: "none", label: "None" }, { value: "steel", label: "Steel bars" }, { value: "glass", label: "Glass" }]} onSet={(rail) => set({ rail })} />
        {d.kind === "deck" && <div className="pl-fields"><Length name="Height" value={d.z ?? 0} min={0} max={5000} step={50} onSet={(z) => set({ z: z || undefined })} /></div>}
      </>;
    }
  }
}
