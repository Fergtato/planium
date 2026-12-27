import { lazy, Suspense, useState, type FormEvent } from "react";
import { Badge, Button, Input, Modal, SettingsGroup, SettingsRow } from "hexium";
import { saveFile } from "../api";
import { authClient, MIN_PASSWORD, useMe } from "../auth";
import { toast } from "../toast";

const QrCode = lazy(() => import("./QrCode"));

export function Account() {
  const me = useMe();
  const [open, setOpen] = useState<"password" | "two" | null>(null);
  if (!me) return null;
  const signOut = async () => { await authClient.signOut(); location.assign("/"); };
  return (
    <SettingsGroup title="Account">
      <SettingsRow name={me.name} hint={me.email}>{me.admin && <Badge>Admin</Badge>}</SettingsRow>
      <SettingsRow name="Password"><Button size="sm" onClick={() => setOpen("password")}>Change password</Button></SettingsRow>
      <SettingsRow name="Two-factor sign-in" hint={me.twoFactor ? "Signing in asks for a code from your authenticator app." : "Ask for a code from an authenticator app after your password."}>
        <span className="pl-row">{me.twoFactor && <Badge tone="positive">On</Badge>}<Button size="sm" onClick={() => setOpen("two")}>{me.twoFactor ? "Manage" : "Set up"}</Button></span>
      </SettingsRow>
      <SettingsRow name="Sign out" hint="On this device."><Button size="sm" icon="logout" onClick={() => void signOut()}>Sign out</Button></SettingsRow>
      {open === "password" && <Password onClose={() => setOpen(null)} />}
      {open === "two" && <TwoFactor on={me.twoFactor} onClose={() => setOpen(null)} />}
    </SettingsGroup>
  );
}

function Password({ onClose }: { onClose: () => void }) {
  const [now, setNow] = useState(""), [next, setNext] = useState(""), [error, setError] = useState("");
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const r = await authClient.changePassword({ currentPassword: now, newPassword: next, revokeOtherSessions: true });
    if (r.error) setError(r.error.message ?? "Couldn't change the password. Try again.");
    else { toast("Password changed. Other devices were signed out."); onClose(); }
  };
  return (
    <Modal open onClose={onClose} title="Change password" size="sm" footer={<Button type="submit" form="pl-pw" variant="primary" disabled={!now || next.length < MIN_PASSWORD}>Change password</Button>}>
      <form id="pl-pw" className="auth-form" onSubmit={(e) => void save(e)}>
        <Input label="Current" type="password" value={now} onChange={(e) => setNow(e.target.value)} autoComplete="current-password" autoFocus />
        <Input label="New" type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" hint={`At least ${MIN_PASSWORD} characters`} />
        {error && <p className="auth-error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}

type Step = { is: "password"; then: "on" | "off" | "codes" } | { is: "scan"; uri: string; codes: string[] } | { is: "codes"; codes: string[] } | { is: "choose" };
function TwoFactor({ on, onClose }: { on: boolean; onClose: () => void }) {
  const [step, setStep] = useState<Step>(on ? { is: "choose" } : { is: "password", then: "on" });
  const [password, setPassword] = useState(""), [code, setCode] = useState(""), [error, setError] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (step.is === "scan") {
      const r = await authClient.twoFactor.verifyTotp({ code: code.replace(/\s+/g, "") });
      if (r.error) return setError(r.error.message ?? "That code didn't work.");
      return setStep({ is: "codes", codes: step.codes });
    }
    if (step.is !== "password") return;
    if (step.then === "on") {
      const r = await authClient.twoFactor.enable({ password });
      if (r.error || !r.data || !("totpURI" in r.data)) return setError(r.error?.message ?? "Couldn't start. Try again.");
      setStep({ is: "scan", uri: r.data.totpURI, codes: r.data.backupCodes });
    } else if (step.then === "off") {
      const r = await authClient.twoFactor.disable({ password });
      if (r.error) return setError(r.error.message ?? "Couldn't turn it off. Try again.");
      toast("Two-factor sign-in is off.");
      onClose();
    } else {
      const r = await authClient.twoFactor.generateBackupCodes({ password });
      if (r.error || !r.data) return setError(r.error?.message ?? "Couldn't make new codes. Try again.");
      setStep({ is: "codes", codes: r.data.backupCodes });
    }
  };
  const secret = step.is === "scan" ? new URL(step.uri).searchParams.get("secret") : null;
  const footer = step.is === "password" ? <Button type="submit" form="pl-2f" variant="primary" disabled={!password}>Continue</Button>
    : step.is === "scan" ? <Button type="submit" form="pl-2f" variant="primary" disabled={code.replace(/\s+/g, "").length < 6}>Turn on</Button>
    : step.is === "codes" ? <Button variant="primary" onClick={onClose}>Done</Button> : undefined;
  return (
    <Modal open onClose={onClose} dismissable={step.is !== "codes"} title="Two-factor sign-in" size="sm" footer={footer}>
      <form id="pl-2f" className="auth-form" onSubmit={(e) => void submit(e)}>
        {step.is === "choose" && <>
          <Button onClick={() => setStep({ is: "password", then: "codes" })}>New backup codes</Button>
          <Button variant="danger" onClick={() => setStep({ is: "password", then: "off" })}>Turn off</Button>
        </>}
        {step.is === "password" && <Input label="Your password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" autoFocus invalid={!!error} />}
        {step.is === "scan" && <>
          <p className="pl-muted">Scan this with your authenticator app, then enter the code it shows.</p>
          <Suspense fallback={<div className="pl-qr" />}><QrCode text={step.uri} /></Suspense>
          <p className="pl-muted">Or enter this key: <code className="pl-code">{secret}</code></p>
          <Input label="Code" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" autoFocus invalid={!!error} />
        </>}
        {step.is === "codes" && <>
          <p className="pl-muted">Each of these signs you in once if you lose your phone. Keep them somewhere safe: they won't be shown again.</p>
          <ul className="pl-codes">{step.codes.map((c) => <li key={c}>{c}</li>)}</ul>
          <Button icon="download" onClick={() => saveFile(`Planium backup codes\nEach works once.\n\n${step.codes.join("\n")}\n`, "planium-backup-codes.txt", "text/plain")}>Download</Button>
        </>}
        {error && <p className="auth-error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
