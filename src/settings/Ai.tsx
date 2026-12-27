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

/** Admin only: one AI connection for the whole of Planium. */
export function Ai() {
  const ai = useLoad((signal) => api<Reply>("/ai", { signal }), []), [open, setOpen] = useState(false), dialog = useDialog(), s = ai.data?.settings;
  const save = async (change: Partial<Saved>) => {
    if (!s) return;
    try { await api("/ai", { method: "PUT", json: { kind: s.kind, baseUrl: s.baseUrl, model: s.model, everyone: s.everyone, perHour: s.perHour, ...change } }); } catch (e) { toast(message(e), { icon: "info" }); }
    ai.reload();
  };
  const remove = async () => {
    if (!(await dialog.confirm("Disconnect AI? The saved key is deleted. Items already made stay.", { confirmLabel: "Disconnect", danger: true }))) return;
    try { await api("/ai", { method: "DELETE" }); toast("AI disconnected."); } catch (e) { toast(message(e), { icon: "info" }); }
    ai.reload();
  };
  return (
    <SettingsGroup title="AI">
      {!ai.data && !ai.error && <Skeleton height={44} />}
      {ai.error && <SettingsRow name="Couldn't load the AI settings" hint={ai.error}><Button size="sm" onClick={ai.reload}>Try again</Button></SettingsRow>}
      {ai.data && !s && <SettingsRow name="Make items with AI" hint="Describe a piece, or show pictures of it, and get it in 3D at the right size."><Button size="sm" onClick={() => setOpen(true)}>Connect</Button></SettingsRow>}
      {s && <>
        <SettingsRow name={makerOf(s).name} hint={s.model}>
          <span className="pl-row"><Button size="sm" onClick={() => setOpen(true)}>Change</Button><Button size="sm" onClick={() => void remove()}>Disconnect</Button></span>
        </SettingsRow>
        <SettingsRow name="Who can use it" hint={`Each person can make ${s.perHour} an hour, on your key.`}><Toggle checked={s.everyone} onChange={(everyone) => void save({ everyone })} label={s.everyone ? "Everyone" : "Only admins"} /></SettingsRow>
      </>}
      {open && <Connect saved={s ?? null} onClose={() => { setOpen(false); ai.reload(); }} />}
    </SettingsGroup>
  );
}

function Connect({ saved, onClose }: { saved: Saved | null; onClose: () => void }) {
  const [maker, setMaker] = useState(saved ? makerOf(saved) : MAKERS[0]), [url, setUrl] = useState(saved?.baseUrl ?? MAKERS[0].url), [key, setKey] = useState(""), [model, setModel] = useState(saved?.model ?? ""), [perHour, setPerHour] = useState(String(saved?.perHour ?? 20));
  const [list, setList] = useState<string[] | null>(null), [busy, setBusy] = useState<"models" | "save" | null>(null), [error, setError] = useState("");
  const keeps = !!saved?.hasKey && saved.kind === maker.kind && saved.baseUrl === url, typed = key.trim() || undefined;
  const run = async (what: "models" | "save", work: () => Promise<void>) => { setBusy(what); setError(""); try { await work(); } catch (e) { setError(message(e)); } setBusy(null); };
  const look = () => run("models", async () => {
    const { models } = await api<{ models: string[] }>("/ai/models", { json: { kind: maker.kind, baseUrl: url, key: typed } });
    setList(models);
    if (!models.length) setError("It connected, but has no models to choose from.");
    else if (!models.includes(model)) setModel("");
  });
  const save = (e: FormEvent) => {
    e.preventDefault();
    void run("save", async () => {
      await api("/ai", { method: "PUT", json: { kind: maker.kind, baseUrl: url, key: typed, model, everyone: saved?.everyone ?? false, perHour: Math.max(1, Math.min(500, Math.round(Number(perHour)) || 20)) } });
      toast("AI connected.");
      onClose();
    });
  };
  return (
    <Modal open onClose={onClose} title="Connect AI" subtitle="The key is kept encrypted on this server and never shown again." size="sm" footer={<Button type="submit" form="pl-ai" variant="primary" disabled={!!busy || !model || !url}>{busy === "save" ? "Saving" : "Save"}</Button>}>
      <form id="pl-ai" className="auth-form" onSubmit={save}>
        <label className="cx-field"><span className="cx-label">Provider</span>
          <select className="cx-select" value={maker.id} onChange={(e) => { const m = MAKERS.find((x) => x.id === e.target.value)!; setMaker(m); setUrl(m.url); setKey(""); setModel(""); setList(null); setError(""); }}>{MAKERS.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
        </label>
        {(maker.id === "ollama" || maker.id === "other") && <Input label="Address" type="url" required value={url} onChange={(e) => { setUrl(e.target.value.trim()); setList(null); }} placeholder="http://192.168.1.10:11434/v1" hint="As seen from the server Planium runs on." />}
        <Input label="API key" type="password" autoComplete="off" value={key} onChange={(e) => { setKey(e.target.value); setList(null); }} placeholder={keeps ? "Saved" : ""} hint={keeps ? "Leave empty to keep the saved one." : maker.hint} />
        {list?.length ? (
          <label className="cx-field"><span className="cx-label">Model</span><select className="cx-select" value={model} onChange={(e) => setModel(e.target.value)}><option value="" disabled>Choose a model</option>{list.map((m) => <option key={m}>{m}</option>)}</select></label>
        ) : (
          <div className="cx-field"><span className="cx-label">Model</span><span className="pl-row">{model && <span className="pl-muted">{model}</span>}<Button size="sm" disabled={!!busy || !url} onClick={() => void look()}>{busy === "models" ? "Checking" : "Check and choose a model"}</Button></span></div>
        )}
        <Input label="Items each person can make an hour" type="number" inputMode="numeric" min={1} max={500} value={perHour} onChange={(e) => setPerHour(e.target.value)} />
        {error && <p className="auth-error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
