import { memo, useDeferredValue, useMemo, useRef, useState, type PointerEvent } from "react";
import { Button, EmptyState, Icon, Input, OverflowMenu, useDialog, usePhone } from "hexium";
import type { ItemDef } from "../../shared/plan.ts";
import { api, message } from "../api";
import { CATALOGUE, GROUPS, MINE, search } from "../catalogue/index.ts";
import { fmt } from "../geometry/units.ts";
import { getPrefs, setPrefs, usePrefs } from "../prefs";
import { toast } from "../toast";
import { ToolIcon } from "./icons";
import { SymbolArt } from "./Scene";
import { useEditor } from "./store.ts";
import { placeItem } from "./stage-tools.ts";
import { fitView } from "./Stage";

interface Props { mine: ItemDef[]; reload: () => void; onMake: (edit?: ItemDef) => void; onPlaced?: () => void; ai: boolean }

/** The items, by group. Drag one onto the drawing, or click it and then click the place. */
export function Library({ mine, reload, onMake, onPlaced, ai }: Props) {
  const ed = useEditor(), phone = usePhone(), dialog = useDialog(), { recent, stars } = usePrefs();
  const [text, setText] = useState(""), [open, setOpen] = useState<string | null>(null), words = useDeferredValue(text);
  const all = useMemo(() => [...mine, ...CATALOGUE], [mine]), byId = useMemo(() => new Map(all.map((d) => [d.id, d])), [all]);
  const found = useMemo(() => (words.trim() ? search(all, words).slice(0, 80) : null), [all, words]);
  const pickOf = (ids: string[]) => ids.flatMap((id) => byId.get(id) ?? []);
  const drag = useRef<{ x: number; y: number; def: ItemDef; on: boolean } | null>(null), dragged = useRef(false);

  const use = (def: ItemDef) => {
    if (dragged.current) { dragged.current = false; return; }
    if (phone || ed.state.mode === "3d") {
      // No pointer to follow: it lands in the middle of what's in view, near enough to nudge.
      const { cx, cy, k } = ed.state.view;
      setPrefs({ recent: [def.id, ...getPrefs().recent.filter((x) => x !== def.id)].slice(0, 12) });
      placeItem(ed, def, { x: Math.round(cx), y: Math.round(cy), rot: 0 });
      if (!k) fitView();
      return onPlaced?.();
    }
    ed.place(def);
  };
  const start = (e: PointerEvent, def: ItemDef) => {
    if (e.button || e.pointerType === "touch" || ed.state.mode === "3d") return;
    dragged.current = false;
    drag.current = { x: e.clientX, y: e.clientY, def, on: false };
    const move = (m: globalThis.PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      if (!d.on && Math.hypot(m.clientX - d.x, m.clientY - d.y) > 6) { d.on = dragged.current = true; ed.place(d.def); }
      if (d.on) dispatchEvent(new CustomEvent("pl:ghost", { detail: { x: m.clientX, y: m.clientY, drop: false } }));
    };
    const end = (u: globalThis.PointerEvent) => {
      if (drag.current?.on) dispatchEvent(new CustomEvent("pl:ghost", { detail: { x: u.clientX, y: u.clientY, drop: true } }));
      drag.current = null;
      removeEventListener("pointermove", move); removeEventListener("pointerup", end); removeEventListener("pointercancel", end);
      setTimeout(() => { dragged.current = false; }, 0);
    };
    addEventListener("pointermove", move); addEventListener("pointerup", end); addEventListener("pointercancel", end);
  };
  const remove = async (d: ItemDef) => {
    if (!(await dialog.confirm(`Delete ${d.name} from My items? Plans that use it keep it.`, { confirmLabel: "Delete item", danger: true }))) return;
    try { await api(`/items/${d.id}`, { method: "DELETE" }); reload(); } catch (e) { toast(message(e), { icon: "info" }); }
  };
  const list = (defs: ItemDef[], own = false) => (
    <div className="pl-cards">{defs.map((d) => <Card key={d.id} def={d} star={stars.includes(d.id)} onUse={use} onStart={start} menu={own ? <OverflowMenu label={`Actions for ${d.name}`} items={[...(ai ? [{ label: "Change with AI", icon: "sparkle" as const, onSelect: () => onMake(d) }] : []), { label: "Delete", icon: "trash" as const, danger: true, onSelect: () => void remove(d) }]} /> : undefined} />)}</div>
  );
  const group = (name: string, defs: ItemDef[], own = false) => (
    <section key={name} className="pl-group">
      <button type="button" className="pl-group__head" aria-expanded={open === name} onClick={() => setOpen(open === name ? null : name)}><Icon name="chevron-right" size={14} /><span>{name}</span><i>{defs.length || ""}</i></button>
      {open === name && (defs.length ? list(defs, own) : <p className="pl-muted">{ai ? "Describe something the library doesn't have." : "Items made with AI appear here. The admin turns it on in Settings."}</p>)}
    </section>
  );
  return (
    <div className="pl-library">
      <div className="pl-library__find"><Input icon="search" placeholder="Find an item" aria-label="Find an item" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape" && text) { e.stopPropagation(); setText(""); } if (e.key === "Enter" && found?.[0]) use(found[0]); }} /></div>
      {found ? (found.length ? list(found) : <EmptyState compact icon="search" title="Nothing by that name" actions={ai ? <Button size="sm" onClick={() => onMake()}>Make it with AI</Button> : undefined}>Try another word.</EmptyState>) : <>
        {ai && <button type="button" className="pl-make" onClick={() => onMake()}><ToolIcon name="spark" size={16} />Make an item</button>}
        {stars.length > 0 && group("Favourites", pickOf(stars))}
        {recent.length > 0 && group("Recent", pickOf(recent))}
        {group(MINE, mine, true)}
        {GROUPS.map((g) => group(g, CATALOGUE.filter((d) => d.group === g)))}
      </>}
    </div>
  );
}

const Card = memo(function Card({ def, star, onUse, onStart, menu }: { def: ItemDef; star: boolean; onUse: (d: ItemDef) => void; onStart: (e: PointerEvent, d: ItemDef) => void; menu?: React.ReactNode }) {
  const { units } = usePrefs();
  return (
    <div className="pl-libitem">
      <button type="button" className="pl-libitem__use" title={`${def.name}\n${fmt(def.w, units, true)} × ${fmt(def.d, units, true)} × ${fmt(def.h, units)}`} onPointerDown={(e) => onStart(e, def)} onClick={() => onUse(def)}>
        <SymbolArt def={def} /><span>{def.name}</span><i>{fmt(def.w, units, true)} × {fmt(def.d, units, true)}</i>
      </button>
      <span className="pl-libitem__more">{menu ?? <button type="button" className="pl-star" aria-pressed={star} aria-label={star ? `Remove ${def.name} from favourites` : `Add ${def.name} to favourites`} onClick={() => setPrefs({ stars: star ? getPrefs().stars.filter((x) => x !== def.id) : [...getPrefs().stars, def.id] })}><Icon name="star" size={14} /></button>}</span>
    </div>
  );
}, (a, b) => a.def === b.def && a.star === b.star);
