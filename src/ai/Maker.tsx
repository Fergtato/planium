import { useEffect, useRef, useState } from "react";
import { Button, Icon, Input, Modal, Spinner, useDialog } from "hexium";
import type { ItemDef } from "../../shared/plan.ts";
import { api, message } from "../api";
import { Length } from "../editor/Field";
import { fmt } from "../geometry/units.ts";
import { useLoad } from "../load";
import { setPrefs, usePrefs } from "../prefs";
import { ItemView } from "./ItemView";

interface Picture { type: "image/jpeg"; data: string; url: string }
const SIZES = [["w", "Width"], ["d", "Depth"], ["h", "Height"]] as const, MOST = 4, LIMIT = 5 * 1024 * 1024;

/** Pictures are made smaller here first: AI doesn't need more, and it drops where the photo was taken. */
async function shrink(f: File): Promise<Picture> {
  const bad = new Error(`${f.name} isn't a picture this browser can read.`);
  const img = await createImageBitmap(f).catch(() => { throw bad; }), k = Math.min(1, 1568 / Math.max(img.width, img.height));
  const c = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(img.width * k)), height: Math.max(1, Math.round(img.height * k)) }), x = c.getContext("2d")!;
  x.fillStyle = "white";
  x.fillRect(0, 0, c.width, c.height);
  x.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  const url = c.toDataURL("image/jpeg", 0.86), data = url.slice(url.indexOf(",") + 1);
  if ((data.length * 3) / 4 > LIMIT) throw new Error(`${f.name} is too big. Each picture can be up to 5 MB.`);
  return { type: "image/jpeg", data, url };
}

export default function Maker({ edit, onClose, onSaved }: { edit?: ItemDef; onClose: () => void; onSaved: (d: ItemDef, place: boolean) => void }) {
  const ai = useLoad((signal) => api<{ available: boolean; host?: string; model?: string }>("/ai", { signal }), []), { units, aiTold } = usePrefs(), dialog = useDialog();
  const [text, setText] = useState(""), [pics, setPics] = useState<Picture[]>([]), [size, setSize] = useState<{ w?: number; d?: number; h?: number }>({});
  const [tries, setTries] = useState<ItemDef[]>(edit ? [edit] : []), [at, setAt] = useState(0), [name, setName] = useState(edit?.name ?? "");
  const [busy, setBusy] = useState<"make" | "save" | null>(null), [error, setError] = useState(""), [over, setOver] = useState(false), file = useRef<HTMLInputElement>(null), stop = useRef<AbortController | null>(null);
  const def = tries[at] as ItemDef | undefined, host = ai.data?.host ?? "", told = !!host && aiTold === host, fresh = tries.length > (edit ? 1 : 0);
  useEffect(() => () => stop.current?.abort(), []);

  const addPics = async (files: Iterable<File>) => {
    const list = [...files].filter((f) => f.type.startsWith("image/"));
    if (!list.length) return;
    setError(list.length + pics.length > MOST ? `Up to ${MOST} pictures. The first ${MOST} were kept.` : "");
    try { const got = await Promise.all(list.slice(0, MOST - pics.length).map(shrink)); setPics((p) => [...p, ...got].slice(0, MOST)); } catch (e) { setError(message(e)); }
  };
  const make = async () => {
    if (busy || (!text.trim() && !pics.length)) return;
    setBusy("make"); setError("");
    const c = (stop.current = new AbortController());
    try {
      const d = await api<ItemDef>("/ai/item", { signal: c.signal, json: { text: text.trim(), ...size, pictures: pics.map(({ type, data }) => ({ type, data })), ...(def ? { from: { ...def, name: name.trim() || def.name } } : {}) } });
      if (host) setPrefs({ aiTold: host });
      const kept = [...tries.slice(0, at + 1), d];
      setTries(kept); setAt(kept.length - 1); setName(def ? name || d.name : d.name); setText(""); setPics([]);
    } catch (e) { if (!c.signal.aborted) setError(message(e)); }
    if (stop.current === c) { stop.current = null; setBusy(null); }
  };
  const cancel = () => { stop.current?.abort(); stop.current = null; setBusy(null); };
  const save = async (place: boolean) => {
    if (!def) return;
    setBusy("save"); setError("");
    const d = { ...def, name: name.trim() || def.name };
    try { await api(`/items/${encodeURIComponent(d.id)}`, { method: "PUT", json: d }); onSaved(d, place); } catch (e) { setError(message(e)); setBusy(null); }
  };
  const close = async () => { if (!fresh || busy === "save" || (await dialog.confirm("Close without saving this item?", { confirmLabel: "Close without saving", danger: true }))) onClose(); };

  const ask = (
    <div className="pl-maker__ask" onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void addPics(e.dataTransfer.files); }} data-over={over || undefined}>
      <label className="pl-maker__text"><span className="cx-label">{def ? "Ask for a change" : "Describe it"}</span>
        <textarea className="cx-textarea" rows={def ? 2 : 4} maxLength={4000} value={text} disabled={busy === "make"} placeholder={def ? "Add a drawer on the left" : "A low workbench with two drawers, a vice on the left and a pegboard behind"} autoFocus
          onChange={(e) => setText(e.target.value)} onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); void addPics(e.clipboardData.files); } }} onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void make(); }} />
      </label>
      <div className="pl-maker__pics">
        {pics.map((p, i) => <button key={i} type="button" className="pl-maker__pic" aria-label={`Remove picture ${i + 1}`} onClick={() => setPics(pics.filter((_, j) => j !== i))}><img src={p.url} alt="" /><Icon name="x" size={14} /></button>)}
        {pics.length < MOST && <Button size="sm" icon="plus" disabled={busy === "make"} onClick={() => file.current?.click()}>Add pictures</Button>}
        <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; void addPics(f); }} />
      </div>
      <fieldset className="pl-maker__sizes" disabled={busy === "make"}><legend className="cx-label">Exact size, if you know it</legend>
        {SIZES.map(([k, label]) => size[k] === undefined
          ? <button key={k} type="button" className="pl-maker__any" onClick={() => setSize({ ...size, [k]: def?.[k] ?? 600 })}><span>{label}</span>Any</button>
          : <span key={k} className="pl-maker__set"><Length name={label} value={size[k]!} max={20_000} onSet={(v) => setSize({ ...size, [k]: v })} /><button type="button" aria-label={`Any ${label.toLowerCase()}`} onClick={() => setSize({ ...size, [k]: undefined })}><Icon name="x" size={14} /></button></span>)}
      </fieldset>
      {host && !told && <p className="pl-muted">Your description and pictures are sent to {host}, which this Planium uses for AI.</p>}
      {error && <p className="auth-error" role="alert">{error}</p>}
    </div>
  );
  const go = busy === "make" ? <Button onClick={cancel}>Stop</Button> : <Button variant={def ? "secondary" : "primary"} disabled={!!busy || (!text.trim() && !pics.length)} onClick={() => void make()}>{def ? "Change it" : "Make it"}</Button>;
  return (
    <Modal open onClose={() => void close()} title={edit ? `Change ${edit.name}` : "Make an item"} size={def ? "lg" : "md"} footer={def ? <>{go}<Button disabled={!!busy || !fresh && name.trim() === def.name} onClick={() => void save(false)}>Save</Button><Button variant="primary" disabled={!!busy} onClick={() => void save(true)}>Save and place</Button></> : go}>
      <div className="pl-maker" data-made={!!def || undefined}>
        {def && <div className="pl-maker__made">
          <div className="pl-maker__view" data-busy={busy === "make" || undefined}><ItemView def={def} />{busy === "make" && <span className="pl-maker__wait" role="status"><Spinner />Changing it</span>}</div>
          <Input label="Name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          <p className="pl-maker__facts"><span className="pl-num">{fmt(def.w, units)} × {fmt(def.d, units)} × {fmt(def.h, units)}</span>
            {tries.length > 1 && <span className="pl-row"><Button size="sm" variant="ghost" disabled={!at || !!busy} onClick={() => setAt(at - 1)}>Back</Button><span className="pl-muted">{at + 1} of {tries.length}</span><Button size="sm" variant="ghost" disabled={at === tries.length - 1 || !!busy} onClick={() => setAt(at + 1)}>Forward</Button></span>}</p>
        </div>}
        {!def && busy === "make" ? <div className="pl-maker__first" role="status"><Spinner /><p>Designing it. This can take a minute.</p></div> : ask}
      </div>
    </Modal>
  );
}
