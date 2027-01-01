import { useRef, useState, type FormEvent } from "react";
import { Badge, Button, Input, Modal, Segmented, SettingsGroup, SettingsRow, Skeleton, useDialog } from "hexium";
import { api, message } from "../api";
import { useLoad } from "../load";
import { toast } from "../toast";
import { when } from "../when.ts";

interface Key { id: string; name: string; start: string; edit: boolean; createdAt: number; usedAt: number | null }

/** Keys that let an AI agent read and change this person's plans. */
export function Agents() {
  const keys = useLoad((signal) => api<Key[]>("/keys", { signal }), []), [open, setOpen] = useState(false), dialog = useDialog();
  const remove = async (k: Key) => {
    if (!(await dialog.confirm(`Remove ${k.name}? It can't reach your plans any more. What it changed stays.`, { confirmLabel: "Remove", danger: true }))) return;
    try { await api(`/keys/${k.id}`, { method: "DELETE" }); toast(`${k.name} removed.`); } catch (e) { toast(message(e), { icon: "info" }); }
    keys.reload();
  };
  return (
    <SettingsGroup title="AI agents">
      {!keys.data && !keys.error && <Skeleton height={44} />}
      {keys.error && <SettingsRow name="Couldn't load your agents" hint={keys.error}><Button size="sm" onClick={keys.reload}>Try again</Button></SettingsRow>}
      {keys.data?.map((k) => <SettingsRow key={k.id} name={k.name} hint={k.usedAt ? `Last used ${when(k.usedAt).toLowerCase()}` : "Not used yet"}><span className="pl-row"><Badge>{k.edit ? "Can change plans" : "Can only look"}</Badge><Button size="sm" onClick={() => void remove(k)}>Remove</Button></span></SettingsRow>)}
      <SettingsRow name="Connect an agent" hint="Lets Claude, Hermes or any other MCP agent work on your plans. You can undo what it does."><Button size="sm" icon="plus" onClick={() => setOpen(true)}>Add agent</Button></SettingsRow>
      {open && <Add onClose={() => { setOpen(false); keys.reload(); }} />}
    </SettingsGroup>
  );
}

/** Words to copy. Browsers only allow the modern way over https, so there's the old way too. */
function Copy({ label, text, rows }: { label: string; text: string; rows?: number }) {
  const box = useRef<HTMLTextAreaElement>(null);
  const copy = async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch { box.current?.select(); ok = document.execCommand("copy"); }
    toast(ok ? "Copied." : "Select the text and copy it.", ok ? {} : { icon: "info" });
  };
  return <div className="cx-field"><span className="cx-label">{label}</span><textarea ref={box} className="cx-textarea pl-copy" aria-label={label} readOnly rows={rows ?? 1} value={text} onFocus={(e) => e.target.select()} /><span><Button size="sm" icon="copy" type="button" onClick={() => void copy()}>Copy</Button></span></div>;
}

function Add({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState(""), [edit, setEdit] = useState("edit"), [key, setKey] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState(""), url = `${location.origin}/mcp`;
  const save = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError("");
    try { setKey((await api<{ key: string }>("/keys", { json: { name: name.trim(), edit: edit === "edit" } })).key); } catch (x) { setError(message(x)); }
    setBusy(false);
  };
  if (key) return (
    <Modal open onClose={onClose} title={`Connect ${name.trim()}`} subtitle="Copy the key now. It won't be shown again." size="md" footer={<Button variant="primary" onClick={onClose}>Done</Button>}>
      <div className="auth-form">
        <Copy label="Address" text={url} />
        <Copy label="Key, sent as a bearer token" text={key} rows={2} />
        <Copy label="For Claude Code, in a terminal" rows={3} text={`claude mcp add --transport http planium ${url} --header "Authorization: Bearer ${key}"`} />
        <Copy label="For agents set up with a file" rows={8} text={JSON.stringify({ mcpServers: { planium: { type: "http", url, headers: { Authorization: `Bearer ${key}` } } } }, null, 2)} />
      </div>
    </Modal>
  );
  return (
    <Modal open onClose={onClose} title="Add agent" size="sm" footer={<Button type="submit" form="pl-agent" variant="primary" disabled={busy || !name.trim()}>Make a key</Button>}>
      <form id="pl-agent" className="auth-form" onSubmit={(e) => void save(e)}>
        <Input label="Name" value={name} maxLength={60} autoFocus onChange={(e) => setName(e.target.value)} placeholder="Claude" hint="Shown in a plan's history beside what it changed." />
        <Segmented aria-label="What it can do" value={edit} onChange={setEdit} options={[{ value: "edit", label: "Change plans" }, { value: "look", label: "Only look" }]} />
        <p className="pl-muted">It reaches all of your plans and nobody else's. It can't delete a plan. Each time it changes one, the plan as it was is kept in History.</p>
        {error && <p className="auth-error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
