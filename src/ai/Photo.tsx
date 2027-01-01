import { useEffect, useRef, useState } from "react";
import { Button, Modal, Segmented, Spinner, useDialog } from "hexium";
import { api, message, saveFile } from "../api";
import { useMe } from "../auth";
import { defOf } from "../catalogue/index.ts";
import { useEditor } from "../editor/store.ts";
import { useLoad } from "../load";
import { setPrefs, usePrefs } from "../prefs";

/** The shapes Google's models make, widest first. */
const SHAPES = [["16:9", "Wide"], ["4:3", "Classic"], ["1:1", "Square"], ["9:16", "Tall"]] as const;
const LIGHTS = [["day", "Day"], ["golden", "Evening sun"], ["overcast", "Overcast"], ["night", "Night"]] as const;
const shareOf = (s: string) => { const [a, b] = s.split(":").map(Number); return a / b; };
interface Made { url: string; blob: Blob }

/** The middle of the view in the shape asked for. */
async function crop(view: Blob, share: number, type: string): Promise<Blob> {
  const img = await createImageBitmap(view), w = Math.min(img.width, Math.round(img.height * share)), h = Math.min(img.height, Math.round(img.width / share)), c = Object.assign(document.createElement("canvas"), { width: w, height: h });
  c.getContext("2d")!.drawImage(img, (img.width - w) / 2, (img.height - h) / 2, w, h, 0, 0, w, h);
  img.close();
  const b = await new Promise<Blob | null>((done) => c.toBlob(done, type, 0.9));
  if (!b) throw new Error("The picture couldn't be made.");
  return b;
}
const read = (b: Blob) => new Promise<string>((done, no) => { const r = new FileReader(); r.onload = () => done(String(r.result).replace(/^[^,]*,/, "")); r.onerror = () => no(new Error("The picture couldn't be read.")); r.readAsDataURL(b); });

/** A picture of what the 3D view shows: as it is, or made into a photo by AI. */
export default function Photo({ name, onClose }: { name: string; onClose: () => void }) {
  const ed = useEditor(), dialog = useDialog(), me = useMe(), { photoTold } = usePrefs(), ai = useLoad((signal) => api<{ available: boolean; host?: string }>("/ai/render-settings", { signal }), []);
  const [what, setWhat] = useState("plain"), [shape, setShape] = useState(() => { const s = innerWidth / innerHeight; return [...SHAPES].sort((a, b) => Math.abs(shareOf(a[0]) - s) - Math.abs(shareOf(b[0]) - s))[0][0] as string; });
  const [light, setLight] = useState("day"), [size, setSize] = useState("2K"), [notes, setNotes] = useState(""), [view, setView] = useState<Made | null>(null), [made, setMade] = useState<Made[]>([]), [at, setAt] = useState(0), [busy, setBusy] = useState(false), [error, setError] = useState(""), [kept, setKept] = useState<Blob[]>([]), stop = useRef<AbortController | null>(null), urls = useRef<string[]>([]);
  const host = ai.data?.host ?? "", on = !!ai.data?.available, photo = what === "ai" ? made[at] : undefined, show = photo ?? view;
  const keep = (blob: Blob): Made => { const url = URL.createObjectURL(blob); urls.current.push(url); return { url, blob }; };
  useEffect(() => () => { stop.current?.abort(); urls.current.forEach((u) => URL.revokeObjectURL(u)); }, []);
  useEffect(() => {
    let gone = false;
    // The AI gets the Realistic look whatever is on screen: it copies materials better than lines.
    void (async () => { try { const b = await crop(await ed.picture(what === "ai" ? 2048 : 3840, what === "ai"), shareOf(shape), what === "ai" ? "image/jpeg" : "image/png"); if (!gone) setView(keep(b)); } catch (e) { if (!gone) setError(message(e)); } })();
    return () => { gone = true; };
  }, [ed, shape, what]);

  const make = async () => {
    if (!view || busy) return;
    setBusy(true); setError("");
    const c = (stop.current = new AbortController());
    try {
      const f = ed.floor, things = [...new Set(f.items.map((i) => defOf(ed.state.plan, i).name))].slice(0, 80);
      const r = await api<{ type: string; data: string }>("/ai/render", { signal: c.signal, json: { picture: { type: "image/jpeg", data: await read(view.blob) }, shape, size, light, notes: notes.trim(), things } });
      setPrefs({ photoTold: host });
      const got = keep(new Blob([Uint8Array.from(atob(r.data), (x) => x.charCodeAt(0))], { type: r.type }));
      setMade((m) => { setAt(m.length); return [...m, got]; });
    } catch (e) { if (!c.signal.aborted) setError(message(e)); }
    if (stop.current === c) { stop.current = null; setBusy(false); }
  };
  const save = () => { if (!show) return; saveFile(show.blob, `${name}, ${what === "ai" ? "photo" : "3D view"}.${show.blob.type.split("/")[1].replace("jpeg", "jpg")}`); setKept([...kept, show.blob]); };
  const close = async () => { const left = made.some((m) => !kept.includes(m.blob)); if (!left || (await dialog.confirm("Close without saving the photos? They aren't kept in Planium.", { confirmLabel: "Close without saving", danger: true }))) onClose(); };
  const ready = what === "plain" || !!photo;
  return (
    <Modal open onClose={() => void close()} title="Picture of this view" size="lg" footer={<>
      {what === "ai" && on && (busy ? <Button onClick={() => { stop.current?.abort(); stop.current = null; setBusy(false); }}>Stop</Button> : <Button variant={photo ? "secondary" : "primary"} disabled={!view} onClick={() => void make()}>{photo ? "Make another" : "Make the photo"}</Button>)}
      {ready && <Button variant="primary" icon="download" disabled={!show || busy} onClick={save}>Save picture</Button>}
    </>}>
      <div className="auth-form">
        <Segmented aria-label="Kind of picture" value={what} onChange={(v) => { setWhat(v); setView(null); setError(""); }} options={[{ value: "plain", label: "As it looks" }, { value: "ai", label: "AI photo" }]} />
        <div className="pl-export">
          <div className="pl-export__look pl-photo" data-busy={busy || undefined}>{show && <img src={show.url} alt={photo ? `Photo ${at + 1} of ${name}` : `${name} in 3D`} />}{busy && <span className="pl-maker__wait" role="status"><Spinner />Making the photo. This can take a minute.</span>}</div>
          <div className="pl-export__form">
            <div><span className="cx-label">Shape</span><Segmented size="sm" aria-label="Shape" value={shape} onChange={setShape} options={SHAPES.map(([value, label]) => ({ value, label }))} /></div>
            {what === "ai" && on && <>
              <div><span className="cx-label">Light</span><select className="cx-select" aria-label="Light" value={light} onChange={(e) => setLight(e.target.value)}>{LIGHTS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></div>
              <div><span className="cx-label">Size</span><Segmented size="sm" aria-label="Size" value={size} onChange={setSize} options={["1K", "2K", "4K"].map((v) => ({ value: v, label: v }))} /></div>
              <label className="cx-field"><span className="cx-label">Anything to add</span><textarea className="cx-textarea" rows={3} maxLength={1000} value={notes} disabled={busy} placeholder="Oak floors, white walls, black window frames" onChange={(e) => setNotes(e.target.value)} /></label>
              {made.length > 1 && <span className="pl-row"><Button size="sm" variant="ghost" disabled={!at || busy} onClick={() => setAt(at - 1)}>Back</Button><span className="pl-muted">{at + 1} of {made.length}</span><Button size="sm" variant="ghost" disabled={at === made.length - 1 || busy} onClick={() => setAt(at + 1)}>Forward</Button></span>}
              {photoTold !== host && <p>This picture, your words and the names of the items are sent to {host}. Google charges whoever's key this is for each photo.</p>}
            </>}
            {what === "ai" && ai.data && !on && <p>{me?.admin ? "Connect Google's Gemini in Settings, under AI, to turn this view into a photo." : "An admin can turn this on in Settings."}</p>}
          </div>
        </div>
        {error && <p className="auth-error" role="alert">{error}</p>}
      </div>
    </Modal>
  );
}
