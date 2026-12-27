import { useRef, useState } from "react";
import { Button, EmptyState, InlineRename, Input, Modal, OverflowMenu, Skeleton } from "hexium";
import type { PlanInfo } from "../../shared/plan.ts";
import { api, message } from "../api";
import { openFile } from "../files";
import { useLoad } from "../load";
import { Page } from "../Page";
import { useRouter } from "../router";
import { STARTERS } from "../starters.ts";
import { ThumbView } from "../ThumbView";
import { thumbOf } from "../thumb.ts";
import { toast } from "../toast";
import { when } from "../when.ts";

export function Plans() {
  const { navigate } = useRouter();
  const plans = useLoad((signal) => api<PlanInfo[]>("/plans", { signal }), []);
  const [making, setMaking] = useState(false), [find, setFind] = useState(""), [naming, setNaming] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const fail = (e: unknown) => toast(message(e), { icon: "info" });
  const act = async (work: () => Promise<unknown>) => { try { await work(); plans.reload(); } catch (e) { fail(e); } };
  const remove = (p: PlanInfo) => act(async () => {
    plans.setData((d) => d?.filter((x) => x.id !== p.id));
    await api(`/plans/${p.id}`, { method: "DELETE" });
    toast(`${p.name} deleted.`, { icon: "trash", action: { label: "Undo", run: () => void act(() => api(`/plans/${p.id}/undelete`, { method: "POST" })) } });
  });
  const open = async (f: File) => { try { const made = await openFile(f); if (made.length === 1) navigate(`/plan/${made[0].id}`); else { toast(`${made.length} plans added.`); plans.reload(); } } catch (e) { fail(e); } };

  const all = plans.data ?? [], shown = all.filter((p) => p.name.toLowerCase().includes(find.trim().toLowerCase()));
  return (
    <Page title="Plans" about={plans.data?.length ? `${all.length} ${all.length === 1 ? "plan" : "plans"}` : undefined} actions={<>
      <Button variant="ghost" size="sm" icon="folder" aria-label="Open a .planium file" title="Open a .planium file" onClick={() => file.current?.click()} />
      <Button variant="primary" size="sm" icon="plus" onClick={() => setMaking(true)}>New plan</Button>
    </>}>
      <input ref={file} type="file" accept=".planium,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void open(f); }} />
      {all.length > 8 && <div className="pl-find"><Input icon="search" placeholder="Find a plan" aria-label="Find a plan" value={find} onChange={(e) => setFind(e.target.value)} /></div>}
      {plans.error && !plans.data && <EmptyState icon="info" title="Couldn't load your plans" actions={<Button onClick={plans.reload}>Try again</Button>}>{plans.error}</EmptyState>}
      {!plans.data && !plans.error && <div className="pl-plans">{[0, 1, 2].map((i) => <Skeleton key={i} height={240} />)}</div>}
      {plans.data?.length === 0 && <EmptyState icon="map" title="No plans yet" actions={<Button onClick={() => setMaking(true)}>New plan</Button>}>Start empty, or from a garage or a home and workshop.</EmptyState>}
      {all.length > 0 && !shown.length && <EmptyState compact icon="search" title={`No plans called “${find}”`}>Try fewer letters.</EmptyState>}
      {shown.length > 0 && (
        <ul className="pl-plans cx-cascade">
          {shown.map((p) => (
            <li key={p.id} className="pl-card">
              <a href={`/plan/${p.id}`} aria-label={`Open ${p.name}`} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); navigate(`/plan/${p.id}`); }}><ThumbView thumb={p.thumb} /></a>
              <div className="pl-card__foot">
                <div>
                  {naming === p.id
                    ? <InlineRename value={p.name} onCancel={() => setNaming("")} onCommit={(name) => { setNaming(""); void act(() => api(`/plans/${p.id}`, { method: "PATCH", json: { name: name.slice(0, 100) } })); }} />
                    : <strong>{p.name}</strong>}
                  <span>{when(p.updatedAt)}</span>
                </div>
                <OverflowMenu label={`Actions for ${p.name}`} items={[
                  { label: "Rename", icon: "pencil", onSelect: () => setNaming(p.id) },
                  { label: "Duplicate", icon: "copy", onSelect: () => void act(() => api(`/plans/${p.id}/duplicate`, { json: {} })) },
                  { label: "History", icon: "clock", onSelect: () => navigate(`/plan/${p.id}/history`) },
                  { label: "Delete", icon: "trash", danger: true, onSelect: () => void remove(p) },
                ]} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {making && <NewPlan onClose={() => setMaking(false)} />}
    </Page>
  );
}

function NewPlan({ onClose }: { onClose: () => void }) {
  const { navigate } = useRouter();
  const [name, setName] = useState(""), [from, setFrom] = useState(STARTERS[0].id), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [docs] = useState(() => STARTERS.map((s) => { const doc = s.make(); return { ...s, doc, thumb: thumbOf(doc) }; }));
  const make = async () => {
    setBusy(true);
    const s = docs.find((d) => d.id === from)!;
    try {
      const p = await api<PlanInfo>("/plans", { json: { name: name.trim() || (s.id === "empty" ? "Untitled plan" : s.name), doc: s.doc, thumb: s.thumb } });
      navigate(`/plan/${p.id}`);
    } catch (e) { setError(message(e)); setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title="New plan" size="lg" footer={<Button type="submit" form="pl-new" variant="primary" disabled={busy}>Create plan</Button>}>
      <form id="pl-new" className="auth-form" onSubmit={(e) => { e.preventDefault(); void make(); }}>
        <Input label="Name" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} placeholder="Untitled plan" autoFocus />
        <div className="pl-starters" role="radiogroup" aria-label="Start from">
          {docs.map((s) => (
            <button key={s.id} type="button" role="radio" aria-checked={from === s.id} onClick={() => setFrom(s.id)}>
              <ThumbView thumb={s.thumb} /><strong>{s.name}</strong><span>{s.about}</span>
            </button>
          ))}
        </div>
        {error && <p className="auth-error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
