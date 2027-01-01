import { useState, type FormEvent } from "react";
import { Button, Input, Modal, SettingsGroup, SettingsRow, Skeleton, Toggle, useDialog } from "hexium";
import { api, message } from "../api";
import { useLoad } from "../load";
import { toast } from "../toast";

type Kind = "anthropic" | "openai" | "gemini";
interface Saved { kind: Kind; baseUrl: string; model: string; everyone: boolean; perHour: number; hasKey: boolean }
interface Reply { available: boolean; settings: Saved | null }

const MAKERS: { id: string; name: string; kind: Kind; url: string; hint: string }[] = [
  { id: "claude", name: "Claude", kind: "anthropic", url: "https://api.anthropic.com", hint: "From the Claude Console, under API keys." },
  { id: "openai", name: "OpenAI", kind: "openai", url: "https://api.openai.com/v1", hint: "From the OpenAI platform, under API keys." },
  { id: "gemini", name: "Gemini", kind: "gemini", url: "https://generativelanguage.googleapis.com/v1beta", hint: "From Google AI Studio." },
  { id: "ollama", name: "Ollama", kind: "openai", url: "http://localhost:11434/v1", hint: "Leave empty. Ollama doesn't need one." },
  { id: "other", name: "Other", kind: "openai", url: "", hint: "Leave empty if it doesn't need one." },
];
const makerOf = (s: Saved) => MAKERS.find((m) => m.url === s.baseUrl) ?? MAKERS.find((m) => m.kind === s.kind && m.kind !== "openai") ?? (/:11434\b/.test(s.baseUrl) ? MAKERS[3] : MAKERS[4]);

/** The two things AI does here. Each has its own connection, as no one model is best at both. */
const JOBS = {
  items: { path: "/ai", name: "Make items with AI", hint: "Describe a piece, or show pictures of it, and get it in 3D at the right size.", title: "Connect AI", things: "items", gone: "Items already made stay." },
  photos: { path: "/ai/render-settings", name: "Make photos with AI", hint: "Turns a 3D view into a photo with Google's Gemini image models, such as Nano Banana. Google charges for each one.", title: "Connect Gemini", things: "photos", gone: "Photos already saved stay." },
};
type Job = keyof typeof JOBS;

/** Admin only: for the whole of Planium. */
export const Ai = () => <SettingsGroup title="AI"><Slot job="items" /><Slot job="photos" /></SettingsGroup>;

function Slot({ job }: { job: Job }) {
  const { path, name, hint, things, gone } = JOBS[job], ai = useLoad((signal) => api<Reply>(path, { signal }), [path]), [open, setOpen] = useState(false), dialog = useDialog(), s = ai.data?.settings;
  const save = async (change: Partial<Saved>) => {
    if (!s) return;
    try { await api(path, { method: "PUT", json: { kind: s.kind, baseUrl: s.baseUrl, model: s.model, everyone: s.everyone, perHour: s.perHour, ...change } }); } catch (e) { toast(message(e), { icon: "info" }); }
    ai.reload();
  };
  const remove = async () => {
    if (!(await dialog.confirm(`Disconnect AI for ${things}? The saved key is deleted. ${gone}`, { confirmLabel: "Disconnect", danger: true }))) return;
    try { await api(path, { method: "DELETE" }); toast("AI disconnected."); } catch (e) { toast(message(e), { icon: "info" }); }
    ai.reload();
  };
  return (
    <>
      {!ai.data && !ai.error && <Skeleton height={44} />}
      {ai.error && <SettingsRow name="Couldn't load the AI settings" hint={ai.error}><Button size="sm" onClick={ai.reload}>Try again</Button></SettingsRow>}
      {ai.data && !s && <SettingsRow name={name} hint={hint}><Button size="sm" onClick={() => setOpen(true)}>Connect</Button></SettingsRow>}
      {s && <>
        <SettingsRow name={name} hint={`${makerOf(s).name}, ${s.model}`}>
          <span className="pl-row"><Button size="sm" onClick={() => setOpen(true)}>Change</Button><Button size="sm" onClick={() => void remove()}>Disconnect</Button></span>
        </SettingsRow>
        <SettingsRow name={`Who can make ${things}`} hint={`Each person can make ${s.perHour} an hour, on your key.`}><Toggle checked={s.everyone} onChange={(everyone) => void save({ everyone })} label={s.everyone ? "Everyone" : "Only admins"} /></SettingsRow>
      </>}
      {open && <Connect job={job} saved={s ?? null} onClose={() => { setOpen(false); ai.reload(); }} />}
    </>
  );
}

function Connect({ job, saved, onClose }: { job: Job; saved: Saved | null; onClose: () => void }) {
  const { path, title, things } = JOBS[job], pictures = job === "photos", first = pictures ? MAKERS.find((m) => m.id === "gemini")! : MAKERS[0];
  const [maker, setMaker] = useState(saved ? makerOf(saved) : first), [url, setUrl] = useState(saved?.baseUrl ?? first.url), [key, setKey] = useState(""), [model, setModel] = useState(saved?.model ?? ""), [perHour, setPerHour] = useState(String(saved?.perHour ?? 20));
  const [list, setList] = useState<string[] | null>(null), [busy, setBusy] = useState<"models" | "save" | null>(null), [error, setError] = useState("");
  const keeps = !!saved?.hasKey && saved.kind === maker.kind && saved.baseUrl === url, typed = key.trim() || undefined;
  const run = async (what: "models" | "save", work: () => Promise<void>) => { setBusy(what); setError(""); try { await work(); } catch (e) { setError(message(e)); } setBusy(null); };
  const look = () => run("models", async () => {
    const { models } = await api<{ models: string[] }>("/ai/models", { json: { kind: maker.kind, baseUrl: url, key: typed, ...(pictures ? { pictures } : {}) } });
    setList(models);
    if (!models.length) setError("It connected, but has no models to choose from.");
    else if (!models.includes(model)) setModel(pictures ? models.filter((m) => !/preview|exp/.test(m)).sort().reverse().find((m) => /nano-banana/.test(m)) ?? "" : "");
  });
  const save = (e: FormEvent) => {
    e.preventDefault();
    void run("save", async () => {
      await api(path, { method: "PUT", json: { kind: maker.kind, baseUrl: url, key: typed, model, everyone: saved?.everyone ?? false, perHour: Math.max(1, Math.min(500, Math.round(Number(perHour)) || 20)) } });
      toast("AI connected.");
      onClose();
    });
  };
  return (
    <Modal open onClose={onClose} title={title} subtitle="The key is kept encrypted on this server and never shown again." size="sm" footer={<Button type="submit" form="pl-ai" variant="primary" disabled={!!busy || !model || !url}>{busy === "save" ? "Saving" : "Save"}</Button>}>
      <form id="pl-ai" className="auth-form" onSubmit={save}>
        {!pictures && <label className="cx-field"><span className="cx-label">Provider</span>
          <select className="cx-select" value={maker.id} onChange={(e) => { const m = MAKERS.find((x) => x.id === e.target.value)!; setMaker(m); setUrl(m.url); setKey(""); setModel(""); setList(null); setError(""); }}>{MAKERS.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
        </label>}
        {(maker.id === "ollama" || maker.id === "other") && <Input label="Address" type="url" required value={url} onChange={(e) => { setUrl(e.target.value.trim()); setList(null); }} placeholder="http://192.168.1.10:11434/v1" hint="As seen from the server Planium runs on." />}
        <Input label="API key" type="password" autoComplete="off" value={key} onChange={(e) => { setKey(e.target.value); setList(null); }} placeholder={keeps ? "Saved" : ""} hint={keeps ? "Leave empty to keep the saved one." : maker.hint} />
        {list?.length ? (
          <label className="cx-field"><span className="cx-label">Model</span><select className="cx-select" value={model} onChange={(e) => setModel(e.target.value)}><option value="" disabled>Choose a model</option>{list.map((m) => <option key={m}>{m}</option>)}</select></label>
        ) : (
          <div className="cx-field"><span className="cx-label">Model</span><span className="pl-row">{model && <span className="pl-muted">{model}</span>}<Button size="sm" disabled={!!busy || !url} onClick={() => void look()}>{busy === "models" ? "Checking" : "Check and choose a model"}</Button></span></div>
        )}
        <Input label={`${things === "items" ? "Items" : "Photos"} each person can make an hour`} type="number" inputMode="numeric" min={1} max={500} value={perHour} onChange={(e) => setPerHour(e.target.value)} />
        {error && <p className="auth-error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
