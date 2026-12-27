import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button, Checkbox, Input, Panel } from "hexium";
import type { Instance } from "../shared/plan.ts";
import { api } from "./api";
import { authClient, MIN_PASSWORD } from "./auth";
import { useLoad } from "./load";
import { Mark } from "./mark";

/** Shows the app only once someone is signed in. Before that: first-run setup, or sign-in. */
export function AuthGate({ children }: { children: ReactNode }) {
  const session = authClient.useSession();
  const instance = useLoad((signal) => api<Instance>("/instance", { signal }), []);
  // Kept here, not in the form: a sign-in refreshes the session, and the code step must survive that.
  const [code, setCode] = useState(false);
  const loaded = useRef(false);
  if (!session.isPending) loaded.current = true;
  const { refetch } = session;
  useEffect(() => {
    const on = () => void refetch();
    window.addEventListener("planium:signed-out", on);
    return () => window.removeEventListener("planium:signed-out", on);
  }, [refetch]);

  if (session.data) return <>{children}</>;
  if (code) return <CodeStep onBack={() => setCode(false)} />;
  if (instance.error || session.error)
    return <Frame title="Can't reach Planium" about="Check it's running and that you're connected, then try again."><Button onClick={() => { instance.reload(); void refetch(); }}>Try again</Button></Frame>;
  if (!loaded.current || !instance.data) return <div className="auth-screen" />;
  return <Form setup={instance.data.needsSetup} onCode={() => setCode(true)} />;
}

function Frame({ title, about, children }: { title: string; about?: ReactNode; children: ReactNode }) {
  return (
    <div className="auth-screen">
      <Panel className="auth-card">
        <div className="auth-brand"><span className="cx-rail__mark"><Mark size={28} /></span><span className="auth-brand__name">Planium</span></div>
        <div className="cx-page-head"><h1>{title}</h1>{about && <p>{about}</p>}</div>
        {children}
      </Panel>
    </div>
  );
}

function Form({ setup, onCode }: { setup: boolean; onCode: () => void }) {
  const [name, setName] = useState(""), [email, setEmail] = useState(""), [password, setPassword] = useState("");
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const r = setup ? await authClient.signUp.email({ name: name.trim() || email.split("@")[0], email, password }) : await authClient.signIn.email({ email, password });
    setBusy(false);
    if (r.error) setError(r.error.status === 429 ? "Too many tries. Wait a minute, then try again." : r.error.message ?? "Couldn't sign in. Try again.");
    else if ((r.data as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect) onCode();
  };
  return (
    <Frame title={setup ? "Set up Planium" : "Sign in"} about={setup ? "No accounts yet. This one becomes the admin." : undefined}>
      <form className="auth-form" onSubmit={(e) => void submit(e)}>
        {setup && <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" autoFocus />}
        <Input label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" autoFocus={!setup} />
        <Input label="Password" type="password" required minLength={setup ? MIN_PASSWORD : undefined} value={password} onChange={(e) => setPassword(e.target.value)}
          autoComplete={setup ? "new-password" : "current-password"} hint={setup ? `At least ${MIN_PASSWORD} characters` : undefined} invalid={!!error} />
        {error && <p className="auth-error" role="alert">{error}</p>}
        <Button type="submit" variant="primary" className="auth-submit" aria-busy={busy || undefined} disabled={busy}>{setup ? "Create admin account" : "Sign in"}</Button>
        {!setup && <p className="auth-note">No account? Ask the person who runs this Planium.</p>}
      </form>
    </Frame>
  );
}

function CodeStep({ onBack }: { onBack: () => void }) {
  const [backup, setBackup] = useState(false), [code, setCode] = useState(""), [trust, setTrust] = useState(false);
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const r = backup ? await authClient.twoFactor.verifyBackupCode({ code: code.trim(), trustDevice: trust }) : await authClient.twoFactor.verifyTotp({ code: code.replace(/\s+/g, ""), trustDevice: trust });
    setBusy(false);
    if (r.error) setError(r.error.message ?? "That code didn't work.");
    else location.reload();
  };
  return (
    <Frame title="Two-factor sign-in" about={backup ? "Enter one of your backup codes." : "Enter the 6-digit code from your authenticator app."}>
      <form className="auth-form" onSubmit={(e) => void submit(e)}>
        <Input label={backup ? "Backup code" : "Code"} required value={code} onChange={(e) => setCode(e.target.value)} autoComplete="one-time-code" inputMode={backup ? "text" : "numeric"} autoFocus invalid={!!error} />
        <Checkbox checked={trust} onChange={setTrust} label="Trust this device for 30 days" />
        {error && <p className="auth-error" role="alert">{error}</p>}
        <Button type="submit" variant="primary" className="auth-submit" aria-busy={busy || undefined} disabled={busy || !code.trim()}>Verify</Button>
        <Button variant="ghost" onClick={() => { setBackup(!backup); setCode(""); setError(""); }}>{backup ? "Use the authenticator app" : "Use a backup code"}</Button>
        <Button variant="ghost" onClick={onBack}>Back</Button>
      </form>
    </Frame>
  );
}
