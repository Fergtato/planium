import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Button, EmptyState, OverflowMenu, Segmented, Skeleton, Spinner, useDialog } from "hexium";
import type { Plan, PlanFull, PlanInfo, VersionInfo } from "../../shared/plan.ts";
import { api, message } from "../api";
import { Patterns, Scene } from "../editor/Scene";
import { bounds } from "../geometry/vec.ts";
import { useLoad } from "../load";
import { Page } from "../Page";
import { useRouter } from "../router";
import { extent } from "../thumb.ts";
import { ThumbView } from "../ThumbView";
import { toast } from "../toast";
import { when } from "../when.ts";

/** A plan drawn to fit its box, only to look at. */
function Look({ plan, floorId }: { plan: Plan; floorId: string }) {
  const el = useRef<HTMLDivElement>(null), [size, setSize] = useState<[number, number] | null>(null);
  useLayoutEffect(() => {
    const node = el.current!, f = () => setSize([node.clientWidth, node.clientHeight]), o = new ResizeObserver(f);
    f(); o.observe(node);
    return () => o.disconnect();
  }, []);
  const floor = plan.floors.find((f) => f.id === floorId) ?? plan.floors[0], b = useMemo(() => bounds(extent(plan, floor)) ?? [0, 0, 8000, 6000], [plan, floor]);
  const k = size ? Math.min((size[0] - 48) / Math.max(b[2], 500), (size[1] - 48) / Math.max(b[3], 500)) : 0;
  return (
    <div ref={el} className="pl-stage" role="img" aria-label="The plan in this version">
      {size && k > 0 && <svg className="pl-draw" width={size[0]} height={size[1]} aria-hidden style={{ "--pl-px": `${1 / k}px` } as CSSProperties}>
        <Patterns />
        <g transform={`matrix(${k} 0 0 ${k} ${size[0] / 2 - (b[0] + b[2] / 2) * k} ${size[1] / 2 - (b[1] + b[3] / 2) * k})`} className={k < 0.025 ? "is-far" : undefined}><Scene plan={plan} floor={floor} shaded={false} roofs={false} /></g>
      </svg>}
    </div>
  );
}

export default function History({ id }: { id: string }) {
  const { navigate } = useRouter(), dialog = useDialog();
  const now = useLoad((signal) => api<PlanFull>(`/plans/${id}`, { signal }), [id]), list = useLoad((signal) => api<VersionInfo[]>(`/plans/${id}/versions`, { signal }), [id]);
  const [at, setAt] = useState<string | null>(null), [floor, setFloor] = useState(""), [busy, setBusy] = useState(false);
  const old = useLoad((signal) => (at ? api<{ doc: Plan }>(`/plans/${id}/versions/${at}`, { signal }).then((r) => ({ at, doc: r.doc })) : Promise.resolve(null)), [id, at]);
  const fail = (e: unknown) => toast(message(e), { icon: "info" });
  const doc = at ? (old.data?.at === at ? old.data.doc : null) : now.data?.doc, pick = list.data?.find((v) => v.id === at);
  const restore = async () => {
    setBusy(true);
    try {
      await api(`/plans/${id}/restore`, { json: { version: at } });
      toast("Restored. The plan as it was is kept in History.");
      navigate(`/plan/${id}`);
    } catch (e) { fail(e); setBusy(false); }
  };
  const copy = async () => {
    setBusy(true);
    try {
      const p = await api<PlanInfo>(`/plans/${id}/duplicate`, { json: at ? { version: at } : {} });
      toast(`${p.name} made.`, { action: { label: "Open it", run: () => navigate(`/plan/${p.id}`) } });
    } catch (e) { fail(e); }
    setBusy(false);
  };
  const rename = async (v: VersionInfo) => {
    const n = await dialog.prompt("Name this version", v.name ?? "");
    if (!n?.trim()) return;
    try { await api(`/plans/${id}/versions/${v.id}`, { method: "PATCH", json: { name: n.trim().slice(0, 100) } }); list.reload(); } catch (e) { fail(e); }
  };
  const remove = async (v: VersionInfo) => {
    if (!(await dialog.confirm(`Delete ${v.name ?? "this version"}? This can't be undone.`, { confirmLabel: "Delete version", danger: true }))) return;
    try { await api(`/plans/${id}/versions/${v.id}`, { method: "DELETE" }); if (at === v.id) setAt(null); list.reload(); } catch (e) { fail(e); }
  };
  const Row = ({ v }: { v: VersionInfo | null }) => (
    <li>
      <button type="button" className="pl-versions__pick" aria-current={at === (v?.id ?? null) || undefined} onClick={() => setAt(v?.id ?? null)}>
        <ThumbView thumb={v ? v.thumb : now.data?.thumb ?? null} /><strong>{v ? v.name ?? when(v.at) : "Now"}</strong><span>{v ? (v.name ? when(v.at) : "Saved by itself") : now.data ? when(now.data.updatedAt) : ""}</span>
      </button>
      {v && <OverflowMenu label={`Actions for ${v.name ?? when(v.at)}`} items={[{ label: v.name ? "Rename" : "Name and keep", icon: "flag", onSelect: () => void rename(v) }, { label: "Delete", icon: "trash", danger: true, onSelect: () => void remove(v) }]} />}
    </li>
  );
  const error = now.error ?? list.error;
  return (
    <Page title="History" about="Versions are saved as you work. Named ones are kept for good." parent={{ label: now.data?.name ?? "Plan", to: `/plan/${id}` }}>
      {error && !(now.data && list.data) ? <EmptyState icon="info" title="Couldn't load the history" actions={<Button onClick={() => { now.reload(); list.reload(); }}>Try again</Button>}>{error}</EmptyState>
        : !now.data || !list.data ? <div className="pl-history"><Skeleton height={420} /><Skeleton height={240} /></div>
        : <div className="pl-history">
          <section>
            <div className="pl-history__look">{doc ? <Look plan={doc} floorId={floor} /> : old.error ? <EmptyState icon="info" title="Couldn't load this version" actions={<Button onClick={old.reload}>Try again</Button>}>{old.error}</EmptyState> : <div className="pl-wait"><Spinner size={20} /></div>}</div>
            <div className="pl-history__bar">
              {doc && doc.floors.length > 1 ? <Segmented size="sm" aria-label="Floor" value={doc.floors.some((f) => f.id === floor) ? floor : doc.floors[0].id} onChange={setFloor} options={doc.floors.map((f) => ({ value: f.id, label: f.name }))} /> : <span />}
              <div><Button icon="copy" disabled={busy || !doc} onClick={() => void copy()}>Copy to a new plan</Button>{pick && <Button variant="primary" icon="undo" disabled={busy || !doc} onClick={() => void restore()}>Restore</Button>}</div>
            </div>
          </section>
          <ul className="pl-versions"><Row v={null} />{list.data.map((v) => <Row key={v.id} v={v} />)}</ul>
        </div>}
    </Page>
  );
}
