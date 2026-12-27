import { useState, type ReactNode } from "react";
import { fmt, parseLength } from "../geometry/units.ts";
import { usePrefs } from "../prefs";

/** One line of the details panel. */
export const Line = ({ name, children }: { name: string; children: ReactNode }) => <div className="pl-line"><span className="pl-line__name">{name}</span>{children}</div>;

/** A length to type in any unit. Arrow keys step it. Goes back if it isn't a length. */
export function Length({ name, value, onSet, min = 1, max = 100_000, step = 10, disabled }: { name: string; value: number; onSet: (mm: number) => void; min?: number; max?: number; step?: number; disabled?: boolean }) {
  const { units } = usePrefs();
  return <Typed name={name} shown={fmt(value, units, true)} unit={units === "ft" ? "" : units} disabled={disabled} read={(t) => { const v = parseLength(t, units); return v === null ? null : Math.max(min, Math.min(max, v)); }} onSet={(v) => v !== Math.round(value) && onSet(v)} nudge={(by) => onSet(Math.max(min, Math.min(max, Math.round(value + by * step))))} />;
}
export function Num({ name, value, unit = "", onSet, min, max, step = 1 }: { name: string; value: number; unit?: string; onSet: (n: number) => void; min: number; max: number; step?: number }) {
  return <Typed name={name} shown={String(Math.round(value * 10) / 10)} unit={unit} read={(t) => { const v = Number(t.replace(",", ".").replace(/[^\d.-]/g, "")); return t.trim() && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : null; }} onSet={onSet} nudge={(by) => onSet(Math.max(min, Math.min(max, value + by * step)))} />;
}
function Typed({ name, shown, unit, read, onSet, nudge, disabled }: { name: string; shown: string; unit: string; read: (t: string) => number | null; onSet: (n: number) => void; nudge: (by: number) => void; disabled?: boolean }) {
  const [text, setText] = useState<string | null>(null);
  const done = () => { const v = text === null ? null : read(text); setText(null); if (v !== null && text !== shown) onSet(v); };
  return (
    <label className="pl-field">
      <span>{name}</span>
      <input value={text ?? shown} disabled={disabled} aria-label={name} onFocus={(e) => { setText(shown); const t = e.target; requestAnimationFrame(() => t.select()); }} onChange={(e) => setText(e.target.value)} onBlur={done}
        onKeyDown={(e) => { if (e.key === "Enter") { done(); (e.target as HTMLElement).blur(); } if (e.key === "Escape") { e.stopPropagation(); setText(null); (e.target as HTMLElement).blur(); } if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); setText(null); nudge((e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 10 : 1)); } }} />
      {unit && <i className={unit === "°" ? "is-kept" : undefined}>{unit}</i>}
    </label>
  );
}
export function Words({ name, value, onSet, placeholder }: { name: string; value: string; onSet: (t: string) => void; placeholder?: string }) {
  const [text, setText] = useState<string | null>(null);
  const done = () => { if (text !== null && text !== value) onSet(text); setText(null); };
  return <label className="pl-field is-wide"><span>{name}</span><input value={text ?? value} placeholder={placeholder} maxLength={200} onChange={(e) => setText(e.target.value)} onBlur={done} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLElement).blur(); if (e.key === "Escape") { e.stopPropagation(); setText(null); } }} /></label>;
}
export function Pick<T extends string>({ name, value, options, onSet }: { name: string; value: T; options: { value: T; label: string }[]; onSet: (v: T) => void }) {
  return <label className="pl-field is-wide"><span>{name}</span><select className="cx-select" value={value} onChange={(e) => onSet(e.target.value as T)}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>;
}
