import { useMemo, useState, type ReactNode } from "react";
import type { Floor, Plan } from "../../shared/plan.ts";
import { outerDims, roomDims, wallDims, type Dim } from "../geometry/dims.ts";
import { setFaceLength } from "../geometry/edit.ts";
import { fmt, fmtArea, parseLength, type Units } from "../geometry/units.ts";
import { add, bounds, dist, sub, unit, type Pt } from "../geometry/vec.ts";
import { roomLevel, stairRise } from "../geometry/levels.ts";
import { shapes } from "../geometry/walls.ts";
import { usePrefs } from "../prefs";
import { handles } from "./handles.ts";
import { onFloor, polyOf, type Sel } from "./ops.ts";
import { clearances, line, loop, OpeningArt, outline, StairArt, symbolOf } from "./Scene";
import { roomRect, wallEnd } from "./stage-tools.ts";
import { useEd, useEditor } from "./store.ts";

/** Everything drawn at screen size over the plan: names, sizes, handles, guides and what the tool is doing. */
export function Overlay({ w, h, phone }: { w: number; h: number; phone: boolean }) {
  const ed = useEditor(), { units, dims, roomLabels } = usePrefs();
  const plan = useEd((s) => s.plan), fid = useEd((s) => s.floor), v = useEd((s) => s.view), sel = useEd((s) => s.sel), hover = useEd((s) => s.hover), draft = useEd((s) => s.draft), guides = useEd((s) => s.guides), busy = useEd((s) => s.busy), tool = useEd((s) => s.tool), cursor = useEd((s) => s.cursor), placing = useEd((s) => s.placing);
  const f = plan.floors.find((x) => x.id === fid) ?? plan.floors[0], k = v.k;
  const S = (p: Pt): Pt => [(p[0] - v.cx) * k + w / 2, (p[1] - v.cy) * k + h / 2];
  const world = `matrix(${k} 0 0 ${k} ${w / 2 - v.cx * k} ${h / 2 - v.cy * k})`;
  const s = shapes(f), one = sel.length === 1 ? sel[0] : null;
  const outer = useMemo(() => (dims ? outerDims(f) : []), [dims, f]);
  const own: Dim[] = one?.kind === "wall" ? wallDims(f, one.id) : one?.kind === "room" ? roomDims(f, one.id) : [];
  const item = one?.kind === "item" ? f.items.find((i) => i.id === one.id) : undefined;
  const gaps = item && !item.roof && !phone ? clearances(plan, f, item) : [];
  const box = draft?.is === "rect" ? roomRect(ed, draft, units) : null, to = draft?.is === "wall" ? wallEnd(draft, units) : box?.[1] ?? null;
  const hs = tool === "select" && !busy ? handles(plan, f, sel, k) : [];

  return (
    <>
      <svg className="pl-over" width={w} height={h} aria-hidden>
        {roomLabels && s.rooms.map((r) => <RoomName key={r.key} at={S(r.at)} name={r.name} area={`${fmtArea(r.area, units)}${roomLevel(r) ? ` · ${roomLevel(r) > 0 ? "+" : ""}${fmt(roomLevel(r), units, true)}` : ""}`} room={bounds(r.poly)![2] * k} high={bounds(r.poly)![3] * k} />)}
        {f.labels.map((l) => <text key={l.id} className="pl-label" style={{ fontSize: Math.max(4, l.size * k) }} x={S([l.x, l.y])[0]} y={S([l.x, l.y])[1]}>{l.text}</text>)}
        {outer.map((d, i) => <DimLine key={i} a={S(d.a)} b={S(d.b)} out={d.out} off={34} text={fmt(d.len, units, true)} quiet />)}
        {f.measures.map((m) => { const a = S([m.x1, m.y1]), b = S([m.x2, m.y2]), u = unit(sub(b, a)); return <DimLine key={m.id} a={a} b={b} out={[u[1], -u[0]]} off={0} text={fmt(dist([m.x1, m.y1], [m.x2, m.y2]), units)} />; })}
        {gaps.map((d, i) => <DimLine key={i} a={S(d.a)} b={S(d.b)} out={[0, 0]} off={0} text={fmt(d.len, units, true)} faint />)}
        <g transform={world}>
          {hover && !sel.some((x) => x.id === hover.id) && <path className="pl-hover" d={loop(polyOf(plan, f, hover) ?? [])} />}
          {sel.map((x) => <Picked key={x.kind + x.id} plan={plan} f={f} s={x} />)}
          {draft?.is === "opening" && <g className="pl-ghost"><OpeningArt floor={f} o={draft.o} /></g>}
          {draft?.is === "stair" && <g className="pl-ghost"><StairArt s={draft.s} rise={stairRise(plan, f, draft.s)} /></g>}
          {draft?.is === "item" && placing && <g className="pl-ghost" transform={`translate(${draft.i.x} ${draft.i.y}) rotate(${draft.i.rot}) translate(${-placing.w / 2} ${-placing.d / 2})`}><svg width={placing.w} height={placing.d} overflow="visible" viewBox={`${-placing.w / 2} ${-placing.d / 2} ${placing.w} ${placing.d}`}><GhostArt def={placing} /></svg></g>}
          {draft?.is === "wall" && to && <path className="pl-draft is-wall" style={{ strokeWidth: Math.max(2, ed.wallT * k) }} d={line([draft.chain[draft.chain.length - 1], to])} />}
          {draft?.is === "rect" && to && <path className="pl-draft" d={loop([box![0], [to[0], box![0][1]], to, [box![0][0], to[1]]])} />}
          {draft?.is === "poly" && <path className="pl-draft" d={line([...draft.pts, draft.to])} />}
          {draft?.is === "box" && <path className="pl-box" d={loop([draft.a, [draft.b[0], draft.a[1]], draft.b, [draft.a[0], draft.b[1]]])} />}
        </g>
        {guides.map((q, i) => { const a = S(q.a), b = S(q.b); return <line key={i} className="pl-guide" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />; })}
        {draft?.is === "measure" && dist(draft.a, draft.b) > 1 && <DimLine a={S(draft.a)} b={S(draft.b)} out={[0, 0]} off={0} text={fmt(dist(draft.a, draft.b), units)} />}
        {cursor && ["wall", "room", "area", "deck", "measure", "roof"].includes(tool) && <Cross at={S(cursor)} />}
        {own.map((d, i) => <DimLine key={`o${i}`} a={S(d.a)} b={S(d.b)} out={d.out} off={one?.kind === "room" ? 22 : 26} text="" />)}
        {hs.map((x) => { const p = S(x.at); return (
          <g key={x.id} data-handle={x.id} className={`pl-handle${x.round ? " is-round" : ""}${x.ghost ? " is-ghost" : ""}`}>
            <title>{x.hint}</title><circle cx={p[0]} cy={p[1]} r={14} className="pl-handle__hit" />
            {x.round || x.ghost ? <circle cx={p[0]} cy={p[1]} r={x.ghost ? 3.5 : 5} /> : <rect x={p[0] - 4} y={p[1] - 4} width={8} height={8} />}
          </g>); })}
      </svg>
      {own.map((d, i) => <DimEdit key={`${one!.id}${i}`} d={d} at={mid(S(d.a), S(d.b), d.out, one?.kind === "room" ? 22 : 26)} units={units} onSet={(mm) => d.wall && ed.change((p) => onFloor(p, f.id, (g) => setFaceLength(g, d.wall!, d.side!, mm)), {})} />)}
      {draft?.is === "wall" && to && <Tip at={S(to)}>{draft.typed ? <b>{draft.typed}▏</b> : fmt(dist(draft.chain[draft.chain.length - 1], to), units)}</Tip>}
      {draft?.is === "rect" && to && dist(box![0], to) > 10 && <Tip at={S(to)}>{draft.typed ? <b>{draft.typed}▏</b> : <>{fmt(Math.abs(to[0] - box![0][0]), units, true)} × {fmt(Math.abs(to[1] - box![0][1]), units)}{draft.what === "room" && <> · {fmtArea(Math.abs((to[0] - box![0][0]) * (to[1] - box![0][1])), units)}</>}</>}</Tip>}
    </>
  );
}
const GhostArt = ({ def }: { def: Parameters<typeof symbolOf>[0] }) => <>{symbolOf(def).map((o, i) => <path key={i} className={`pl-o${o.tone ? ` is-${o.tone}` : ""}${o.open ? " is-open" : ""}`} d={outline(o)} />)}</>;

const mid = (a: Pt, b: Pt, out: Pt, off: number): Pt => [(a[0] + b[0]) / 2 + out[0] * off, (a[1] + b[1]) / 2 + out[1] * off];

function Picked({ plan, f, s }: { plan: Plan; f: Floor; s: Sel }) {
  const p = polyOf(plan, f, s);
  return p ? <path className={`pl-picked is-${s.kind}`} d={s.kind === "measure" ? line(p) : loop(p)} /> : null;
}
function RoomName({ at, name, area, room, high }: { at: Pt; name: string; area: string; room: number; high: number }) {
  if (room < 46) return null;
  // A long name goes on two lines. An area on its own says nothing, so it only follows a name.
  const fits = (s: string) => s.length * 7.4 < room - 8, words = name.split(" "), cut = words.map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]).sort((a, b) => Math.max(a[0].length, a[1].length) - Math.max(b[0].length, b[1].length))[0].filter(Boolean);
  const lines = !name ? [] : fits(name) ? [name] : cut.every(fits) ? cut : null;
  if (!lines || high < lines.length * 16 + 8) return null;
  return <g className="pl-room" transform={`translate(${at[0]} ${at[1] - (lines.length > 1 ? 8 : 0)})`}>{lines.map((l, i) => <text key={i} className="pl-room__name" y={i * 16}>{l}</text>)}{room > 70 && high > lines.length * 16 + 34 && <text className="pl-room__area" y={lines.length * 16}>{area}</text>}</g>;
}
const Cross = ({ at }: { at: Pt }) => <path className="pl-cross" d={`M${at[0] - 7} ${at[1]}h14M${at[0]} ${at[1] - 7}v14`} />;

function DimLine({ a, b, out, off, text, quiet, faint }: { a: Pt; b: Pt; out: Pt; off: number; text: string; quiet?: boolean; faint?: boolean }) {
  const L = dist(a, b);
  if (L < 14) return null;
  const p = add(a, out, off), q = add(b, out, off), u = unit(sub(b, a)), m: Pt = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], width = text.length * 6.6 + 8;
  let deg = (Math.atan2(u[1], u[0]) * 180) / Math.PI;
  if (deg > 90.5 || deg <= -89.5) deg += 180;
  const gap = text && L > width + 14 ? width / 2 : 0, tick = (c: Pt) => `M${c[0] - (u[0] - u[1]) * 3.5} ${c[1] - (u[1] + u[0]) * 3.5}L${c[0] + (u[0] - u[1]) * 3.5} ${c[1] + (u[1] + u[0]) * 3.5}`;
  const cut = (x: Pt, dir: number) => add(x, u, dir);
  return (
    <g className={`pl-dim${quiet ? " is-quiet" : ""}${faint ? " is-faint" : ""}`}>
      <path d={gap ? line([p, cut(m, -gap)]) + line([cut(m, gap), q]) : line([p, q])} />
      {off > 0 && <path className="is-leg" d={line([add(a, out, 6), add(a, out, off + 5)]) + line([add(b, out, 6), add(b, out, off + 5)])} />}
      <path d={tick(p) + tick(q)} />
      {text && (gap || L > 26) && <text transform={`translate(${m[0]} ${m[1]}) rotate(${deg})`} y={gap ? 0 : -9}>{text}</text>}
    </g>
  );
}

/** A length on the drawing that can be typed over. */
function DimEdit({ d, at, units, onSet }: { d: Dim; at: Pt; units: Units; onSet: (mm: number) => void }) {
  const [text, setText] = useState<string | null>(null), shown = fmt(d.len, units, true);
  const done = (save: boolean) => { const v = text === null ? null : parseLength(text, units); setText(null); if (save && v && v >= 50 && Math.abs(v - d.len) >= 1) onSet(v); };
  if (!d.wall) return <span className="pl-dimedit is-plain" style={{ left: at[0], top: at[1] }}>{shown}</span>;
  return text === null
    ? <button data-own type="button" className="pl-dimedit" style={{ left: at[0], top: at[1] }} title="Change this length" onClick={() => setText(shown)}>{shown}</button>
    : <input data-own className="pl-dimedit" style={{ left: at[0], top: at[1] }} autoFocus value={text} aria-label="Length" onFocus={(e) => e.target.select()} onChange={(e) => setText(e.target.value)} onBlur={() => done(true)} onKeyDown={(e) => { if (e.key === "Enter") done(true); if (e.key === "Escape") done(false); e.stopPropagation(); }} />;
}
const Tip = ({ at, children }: { at: Pt; children: ReactNode }) => <div className="pl-tip" style={{ left: at[0] + 16, top: at[1] + 16 }}>{children}</div>;
