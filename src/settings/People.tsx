import { useState, type FormEvent } from "react";
import { Badge, Button, Input, Modal, OverflowMenu, Segmented, SettingsGroup, SettingsRow, Skeleton, useDialog } from "hexium";
import { authClient, MIN_PASSWORD, useMe } from "../auth";
import { useLoad } from "../load";
import { toast } from "../toast";

interface Person { id: string; name: string; email: string; role?: string | null; banned?: boolean | null }

/** Admin only: sign-up is closed, so accounts are made here. */
export function People() {
  const me = useMe(), dialog = useDialog();
  const people = useLoad(async () => {
    const r = await authClient.admin.listUsers({ query: { limit: 200, sortBy: "createdAt" } });
    if (r.error) throw new Error(r.error.message ?? "Couldn't load the people here.");
    return r.data.users as Person[];
  }, []);
  const [open, setOpen] = useState<{ is: "add" } | { is: "password"; who: Person } | null>(null);
  const run = async (work: Promise<{ error: { message?: string } | null }>, done: string) => {
    const r = await work;
    toast(r.error ? r.error.message ?? "That didn't work. Try again." : done, r.error ? { icon: "info" } : {});
    people.reload();
  };
  const remove = async (p: Person) => {
    if (await dialog.confirm(`Remove ${p.name}? Their account, plans and items are deleted. This can't be undone.`, { confirmLabel: "Remove person", danger: true }))
      await run(authClient.admin.removeUser({ userId: p.id }), `${p.name} was removed.`);
  };
  return (
    <SettingsGroup title="People">
      {!people.data && !people.error && <Skeleton height={44} />}
      {people.error && <SettingsRow name="Couldn't load the people here" hint={people.error}><Button size="sm" onClick={people.reload}>Try again</Button></SettingsRow>}
      {people.data?.map((p) => (
        <SettingsRow key={p.id} name={p.name} hint={p.email}>
          <span className="pl-row">
            {p.role === "admin" && <Badge>Admin</Badge>}
            {p.banned && <Badge tone="negative">Turned off</Badge>}
            {p.id === me?.id ? <Badge>You</Badge> : (
              <OverflowMenu label={`Actions for ${p.name}`} items={[
                { label: "Set a new password", icon: "lock", onSelect: () => setOpen({ is: "password", who: p }) },
                p.banned
                  ? { label: "Turn on", icon: "check", onSelect: () => void run(authClient.admin.unbanUser({ userId: p.id }), `${p.name} can sign in again.`) }
                  : { label: "Turn off", icon: "eye-off", onSelect: () => void run(authClient.admin.banUser({ userId: p.id }), `${p.name} can't sign in now.`) },
                { label: "Remove", icon: "trash", danger: true, onSelect: () => void remove(p) },
              ]} />
            )}
          </span>
        </SettingsRow>
      ))}
      <SettingsRow name="Add someone" hint="Sign-up is closed. Make an account here and give them the password."><Button size="sm" icon="plus" onClick={() => setOpen({ is: "add" })}>Add person</Button></SettingsRow>
      {open?.is === "add" && <Add onClose={() => { setOpen(null); people.reload(); }} />}
      {open?.is === "password" && <NewPassword who={open.who} onClose={() => setOpen(null)} />}
    </SettingsGroup>
  );
}

function Add({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState(""), [email, setEmail] = useState(""), [password, setPassword] = useState(""), [role, setRole] = useState("user"), [error, setError] = useState("");
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const r = await authClient.admin.createUser({ name: name.trim() || email.split("@")[0], email, password, role: role as "user" | "admin" });
    if (r.error) setError(r.error.message ?? "Couldn't add them. Try again.");
    else { toast("Person added."); onClose(); }
  };
  return (
    <Modal open onClose={onClose} title="Add person" size="sm" footer={<Button type="submit" form="pl-add" variant="primary">Add person</Button>}>
      <form id="pl-add" className="auth-form" onSubmit={(e) => void save(e)}>
        <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        <Input label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Input label="Password" type="password" required minLength={MIN_PASSWORD} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" hint={`At least ${MIN_PASSWORD} characters. They can change it in Settings.`} />
        <Segmented aria-label="Role" options={[{ value: "user", label: "Person" }, { value: "admin", label: "Admin" }]} value={role} onChange={setRole} />
        {error && <p className="auth-error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}

function NewPassword({ who, onClose }: { who: Person; onClose: () => void }) {
  const [password, setPassword] = useState(""), [error, setError] = useState("");
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const r = await authClient.admin.setUserPassword({ userId: who.id, newPassword: password });
    if (r.error) return setError(r.error.message ?? "Couldn't set it. Try again.");
    await authClient.admin.revokeUserSessions({ userId: who.id });
    toast(`New password set for ${who.name}.`);
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={`New password for ${who.name}`} subtitle="They're signed out everywhere." size="sm" footer={<Button type="submit" form="pl-np" variant="primary" disabled={password.length < MIN_PASSWORD}>Set password</Button>}>
      <form id="pl-np" className="auth-form" onSubmit={(e) => void save(e)}>
        <Input label="New password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" autoFocus hint={`At least ${MIN_PASSWORD} characters`} />
        {error && <p className="auth-error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
