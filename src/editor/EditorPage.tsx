import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { Button, EmptyState, Icon, InlineRename, isLayerOpen, Menu, MenuItem, MenuSeparator, MenuTitle, Modal, OverflowMenu, Segmented, Sidebar, Skeleton, Spinner, TopBar, useDialog, usePhone, usePopover } from "hexium";
import type { ItemDef, Plan, PlanFull, PlanInfo } from "../../shared/plan.ts";
import { api, message } from "../api";
import { savePlanFile } from "../files";
import { useLoad } from "../load";
import { Mark } from "../mark";
import { setPrefs, usePrefs, type Prefs } from "../prefs";
import { useRouter } from "../router";
import { thumbOf } from "../thumb.ts";
import { toast } from "../toast";
import { when } from "../when.ts";
import { ToolIcon } from "./icons";
import { Act, Inspector } from "./Inspector";
import { actions, onKey } from "./keys.ts";
import { Library } from "./Library";
import { fitView, Stage } from "./Stage";
import { Editor, EditorContext, forget, unsaved, useEd, useEditor } from "./store.ts";
import { Cameras, CutBar, Floors, Options, Tools, View3dOptions, Zoom } from "./Toolbar";

const load3d = () => import("../three/View3d");
const View3d = lazy(load3d);
const Maker = lazy(() => import("../ai/Maker"));
const Photo = lazy(() => import("../ai/Photo"));
const ExportDialog = lazy(() => import("../export/ExportDialog"));

export function EditorPage({ id }: { id: string }) {
  const { navigate } = useRouter(), dialog = useDialog();
  const full = useLoad((signal) => api<PlanFull>(`/plans/${id}`, { signal }), [id]);
  const [ed, setEd] = useState<Editor | null>(null);

  useEffect(() => {
    if (!full.data) return;
    const data = full.data, kept = unsaved(id);
    let gone = false, mine: Editor | null = null;
    void (async () => {
      let pending: Plan | null = null;
      if (kept) {
        if (kept.rev === data.rev) pending = kept.doc;
        else {
          // Changes from a lost connection, and the plan has moved on since.
          const pick = await dialog.choose(`This browser has changes to ${data.name} from ${when(kept.at).toLowerCase()} that were never saved, and the plan was changed somewhere else since.`, [{ label: "Keep them as a copy", value: "copy" }, { label: "Discard them", value: "drop" }]);
          if (gone || !pick) { if (gone) return; }
          if (pick === "copy") try { await api("/plans", { json: { name: `${data.name} (unsaved copy)`.slice(0, 100), doc: kept.doc, thumb: thumbOf(kept.doc) } }); forget(id); toast("Saved as a copy. It's on the Plans page."); } catch (e) { toast(message(e), { icon: "info" }); }
          if (pick === "drop") forget(id);
        }
      }
      if (gone) return;
      mine = new Editor(data, pending);
      if (pending) toast("Brought back changes that hadn't been saved.");
      setEd(mine);
    })();
    return () => { gone = true; mine?.close(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full.data, id]);

  if (full.error && !ed) return <main className="cx-main"><TopBar crumbs={["Plans"]} /><div className="cx-canvas"><EmptyState icon="info" title="Couldn't open this plan" actions={<><Button onClick={full.reload}>Try again</Button><Button variant="ghost" onClick={() => navigate("/")}>All plans</Button></>}>{full.error}</EmptyState></div></main>;
  if (!ed) return <main className="cx-main"><TopBar crumbs={["Plans", <Skeleton key="s" width={120} height={12} />]} /><div className="pl-wait"><Spinner size={20} /></div></main>;
  return <EditorContext.Provider value={ed}><Workspace key={ed.serial} reload={() => { forget(id); setEd(null); full.setData(() => undefined); full.reload(); }} /></EditorContext.Provider>;
}

function Workspace({ reload }: { reload: () => void }) {
  const ed = useEditor(), phone = usePhone(), { navigate } = useRouter(), dialog = useDialog(), { shade, library, details, magnet, dims } = usePrefs();
  const mode = useEd((s) => s.mode), name = useEd((s) => s.name), undo = useEd((s) => s.undo), redo = useEd((s) => s.redo), sel = useEd((s) => s.sel.length), roofs = useEd((s) => s.roofs), hasRoofs = useEd((s) => s.plan.roofs.length > 0);
  const items = useLoad((signal) => api<ItemDef[]>("/items", { signal }), []), ai = useLoad((signal) => api<{ available: boolean }>("/ai", { signal }), []);
  const [make, setMake] = useState<{ edit?: ItemDef } | null>(null), [naming, setNaming] = useState(false), [sheet, setSheet] = useState<"library" | "details" | null>(null), [exporting, setExporting] = useState(false), [photo, setPhoto] = useState(false), [narrow, setNarrow] = useState(() => innerWidth < 1100);
  const more = usePopover<HTMLButtonElement>();

  useEffect(() => { ed.open(); const f = () => setNarrow(innerWidth < 1100); addEventListener("resize", f); return () => removeEventListener("resize", f); }, [ed]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (isLayerOpen() || t.closest("input,textarea,select,[contenteditable]")) return; if ((e.key === "Enter" || e.key === " ") && t.closest("button,a")) return; if (onKey(ed, e, phone)) e.preventDefault(); };
    const leave = (e: BeforeUnloadEvent) => { if (ed.dirty) { void ed.save(); e.preventDefault(); } };
    const hide = () => { if (document.visibilityState === "hidden" && ed.dirty) void ed.save(); };
    addEventListener("keydown", key); addEventListener("beforeunload", leave); document.addEventListener("visibilitychange", hide);
    return () => { removeEventListener("keydown", key); removeEventListener("beforeunload", leave); document.removeEventListener("visibilitychange", hide); };
  }, [ed, phone]);
  // An agent may be working on this plan: what it does shows up here within a few seconds.
  useEffect(() => {
    let stop = false, timer: ReturnType<typeof setTimeout>;
    const look = async () => {
      try {
        if (document.visibilityState === "visible" && !ed.dirty) {
          const r = await api<{ rev: number; by: string | null }>(`/plans/${ed.state.id}/rev`);
          if (!stop && r.rev > ed.state.rev && !ed.dirty && ed.take(await api<PlanFull>(`/plans/${ed.state.id}`))) toast(`${r.by ?? "Another tab or device"} changed this plan.`, { action: { label: "Undo", run: ed.undo } });
        }
      } catch { /* away for a moment: the next look will tell */ }
      if (!stop) timer = setTimeout(() => void look(), 4000);
    };
    timer = setTimeout(() => void look(), 4000);
    return () => { stop = true; clearTimeout(timer); };
  }, [ed]);
  // The 3D code waits until the drawing is up, so the first switch is quick.
  useEffect(() => { const t = setTimeout(() => void load3d(), 2500); return () => clearTimeout(t); }, []);

  const rename = async (to: string) => { setNaming(false); const n = to.trim().slice(0, 100); if (!n || n === name) return; ed.set({ name: n }); try { await api(`/plans/${ed.state.id}`, { method: "PATCH", json: { name: n } }); } catch (e) { ed.set({ name }); toast(message(e), { icon: "info" }); } };
  const setMode = useCallback((m: string) => {
    // 3D swings back to face straight down first, then hands over.
    if (m === "2d" && ed.state.mode === "3d" && !dispatchEvent(new Event("pl:flatten", { cancelable: true }))) return;
    ed.set({ mode: m as "2d" | "3d", tool: "select", placing: null, draft: null, guides: [], hover: null });
  }, [ed]);
  const history = async () => { await ed.save(); navigate(`/plan/${ed.state.id}/history`); };
  const saveAs = async () => {
    const n = await dialog.prompt("Name this version", "");
    if (!n?.trim()) return;
    try { await ed.save(); await api(`/plans/${ed.state.id}/versions`, { json: { name: n.trim().slice(0, 100) } }); toast("Version saved."); } catch (e) { toast(message(e), { icon: "info" }); }
  };
  const duplicate = async () => { try { await ed.save(); const p = await api<PlanInfo>(`/plans/${ed.state.id}/duplicate`, { json: {} }); toast(`${p.name} made.`, { action: { label: "Open it", run: () => navigate(`/plan/${p.id}`) } }); } catch (e) { toast(message(e), { icon: "info" }); } };
  const back = () => { void ed.save(); navigate("/"); };
  const lib = <Library mine={items.data ?? []} reload={items.reload} ai={!!ai.data?.available} onMake={(edit) => setMake({ edit })} onPlaced={() => setSheet(null)} />;
  const menu = [
    { label: "Rename", icon: "pencil" as const, onSelect: () => setNaming(true) }, { label: "Duplicate plan", icon: "copy" as const, onSelect: () => void duplicate() },
    { label: "Name this version", icon: "flag" as const, onSelect: () => void saveAs() }, { label: "History", icon: "clock" as const, onSelect: () => void history() }, { label: "Export", icon: "download" as const, onSelect: () => setExporting(true) },
  ];
  const showLib = library && !phone, showDetails = !phone && details && !(narrow && !sel);
  const switches = <>
    <Segmented size="sm" aria-label="View" value={mode} onChange={setMode} options={[{ value: "2d", label: "2D" }, { value: "3d", label: "3D" }]} />
    <Segmented size="sm" aria-label="Look" value={shade} onChange={(v) => setPrefs({ shade: v as Prefs["shade"] })} options={[{ value: "flat", label: "Flat" }, { value: "shaded", label: "Shaded" }, { value: "real", label: "Realistic" }]} />
  </>;
  return <>
    {showLib && <Sidebar className="pl-side" title={<button type="button" className="brand pl-home" onClick={back} aria-label="All plans"><Mark />Planium</button>} sections={[]}>{lib}</Sidebar>}
    <main className="cx-main">
      <TopBar
        lead={phone ? <Button variant="ghost" size="sm" icon="chevron-left" aria-label="All plans" onClick={back} /> : <Button variant="ghost" size="sm" icon="sidebar" aria-label={library ? "Hide the library" : "Show the library"} aria-pressed={library} onClick={() => setPrefs({ library: !library })} />}
        crumbs={[...(phone ? [] : [<a key="p" href="/" onClick={(e) => { e.preventDefault(); back(); }}>Plans</a>]), naming ? <InlineRename key="r" value={name} onCommit={(v) => void rename(v)} onCancel={() => setNaming(false)} /> : <span key="n" role="button" tabIndex={0} className="pl-name" title="Rename" onClick={() => setNaming(true)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); setNaming(true); } }}>{name}</span>]}
        actions={phone ? <><Button variant="ghost" size="sm" icon="undo" aria-label="Undo" disabled={!undo} onClick={ed.undo} /><OverflowMenu label="Plan" items={menu} /></> : <>
          <Button variant="ghost" size="sm" icon="undo" aria-label="Undo" title="Undo (Ctrl Z)" disabled={!undo} onClick={ed.undo} />
          <Button variant="ghost" size="sm" icon="redo" aria-label="Redo" title="Redo (Ctrl Shift Z)" disabled={!redo} onClick={ed.redo} />
          {switches}
          <Button size="sm" icon="download" onClick={() => setExporting(true)}>Export</Button>
          <OverflowMenu label="Plan" items={menu.slice(0, 4)} />
          <Button variant="ghost" size="sm" icon="info" aria-label={details ? "Hide details" : "Show details"} aria-pressed={details} onClick={() => setPrefs({ details: !details })} />
        </>}
      />
      {phone && <div className="pl-phonebar">{switches}</div>}
      <div className="pl-work">
        <div className="pl-view">
          {mode === "2d" ? <Stage /> : <Suspense fallback={<><Stage /><div className="pl-wait is-over"><Spinner size={20} /></div></>}><View3d /></Suspense>}
          {!phone && (mode === "2d" ? <><Tools /><Options /></> : <Cameras />)}
          {mode === "3d" && <CutBar />}
          <Conflict reload={reload} />
          <div className="pl-corner is-left"><Saved /></div>
          <div className="pl-corner is-right">
            {mode === "2d" && !phone && <button type="button" {...more.trigger} className="pl-floorbtn cx-floating" aria-label="View options"><Icon name="eye" size={16} /></button>}
            <Menu open={more.open} onClose={more.close} anchor={more.ref} placement="top-end">
              <MenuTitle>Show</MenuTitle>
              <MenuItem checked={dims} onClick={() => setPrefs({ dims: !dims })}>Dimensions</MenuItem>
              <MenuItem checked={roofs} onClick={() => ed.set({ roofs: !roofs, sel: [] })}>Roofs and what's on them</MenuItem>
              <MenuSeparator />
              <MenuItem checked={magnet} hint="Alt" onClick={() => setPrefs({ magnet: !magnet })}>Snap into place</MenuItem>
            </Menu>
            {hasRoofs && mode === "2d" && roofs && <button type="button" className="pl-floorbtn cx-floating" onClick={() => ed.set({ roofs: false, sel: [] })}><ToolIcon name="roof" size={16} />Hide roofs</button>}
            {mode === "3d" && <button type="button" className="pl-floorbtn cx-floating" aria-label="Picture of this view" title="Picture of this view" onClick={() => setPhoto(true)}><ToolIcon name="camera" size={16} /></button>}
            {mode === "3d" && <View3dOptions phone={phone} />}
            <Floors />
            {!phone && <Zoom />}
          </div>
          {phone && <PhoneActions onLibrary={() => setSheet("library")} onDetails={() => setSheet("details")} />}
        </div>
        {showDetails && <aside className="pl-aside" aria-label="Details"><Inspector /></aside>}
      </div>
    </main>
    {phone && <Modal open={sheet === "library"} onClose={() => setSheet(null)} title="Add an item" size="lg">{lib}</Modal>}
    {phone && <Modal open={sheet === "details"} onClose={() => setSheet(null)} title="Details" size="sm"><Inspector /></Modal>}
    <Suspense fallback={null}>
      {make && <Maker edit={make.edit} onClose={() => setMake(null)} onSaved={(d, place) => { items.reload(); setMake(null); setSheet(null); if (place) { if (phone || ed.state.mode === "3d") { const { cx, cy } = ed.state.view; ed.set({ sel: [] }); void import("./stage-tools.ts").then((m) => m.placeItem(ed, d, { x: Math.round(cx), y: Math.round(cy), rot: 0 })); } else ed.place(d); } }} />}
      {photo && <Photo name={name} onClose={() => setPhoto(false)} />}
      {exporting && <ExportDialog plan={ed.state.plan} floor={ed.floor.id} name={name} onClose={() => setExporting(false)} onFile={() => savePlanFile(name, ed.state.plan)} />}
    </Suspense>
  </>;
}

function PhoneActions({ onLibrary, onDetails }: { onLibrary: () => void; onDetails: () => void }) {
  const ed = useEditor(), sel = useEd((s) => s.sel);
  const turns = sel.some((s) => ["item", "stair", "roof"].includes(s.kind));
  return (
    <div className="pl-phoneacts cx-floating">
      <Button variant="ghost" icon="plus" aria-label="Add an item" onClick={onLibrary} />
      {!sel.length && <Button variant="ghost" icon="fit" aria-label="Fit the plan" onClick={fitView} />}
      {sel.length > 0 && <>{turns && <Act tool="turn" name="Turn a quarter" onClick={() => actions.turn(ed)} />}<Act icon="copy" name="Duplicate" onClick={() => actions.duplicate(ed)} /><Act icon="trash" name="Delete" danger onClick={() => actions.remove(ed)} /></>}
      <Button variant="ghost" icon="info" aria-label="Details" onClick={onDetails} />
    </div>
  );
}

function Saved() {
  const ed = useEditor(), s = useEd((x) => x.saving), error = useEd((x) => x.error);
  const text = { saved: "Saved", saving: "Saving", waiting: "Saving", conflict: "Not saved", failed: "Not saved. Kept in this browser." }[s];
  return <span className={`pl-saved is-${s}`} role="status" title={error || undefined}>{s === "failed" ? <button type="button" onClick={() => void ed.save()}>{text} Try again</button> : text}</span>;
}

function Conflict({ reload }: { reload: () => void }) {
  const ed = useEditor(), on = useEd((s) => s.saving === "conflict"), { navigate } = useRouter();
  if (!on) return null;
  const copy = async () => {
    try { const p = await api<PlanInfo>("/plans", { json: { name: `${ed.state.name} (copy)`.slice(0, 100), doc: ed.state.plan, thumb: thumbOf(ed.state.plan) } }); forget(ed.state.id); navigate(`/plan/${p.id}`, { replace: true }); } catch (e) { toast(message(e), { icon: "info" }); }
  };
  return <div className="pl-conflict cx-floating" role="alert"><p>This plan was changed in another tab, on another device or by an agent. Your changes here aren't saved.</p><Button size="sm" onClick={() => void copy()}>Keep mine as a copy</Button><Button size="sm" variant="ghost" onClick={reload}>Load the other one</Button></div>;
}
