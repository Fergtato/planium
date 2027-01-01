import { useRef, useState } from "react";
import { Button, Segmented, SettingsGroup, SettingsRow, ThemeSettings } from "hexium";
import { message } from "../api";
import { useMe } from "../auth";
import { backUp, openFile } from "../files";
import { Page } from "../Page";
import { setPrefs, usePrefs } from "../prefs";
import { Account } from "../settings/Account";
import { Agents } from "../settings/Agents";
import { Ai } from "../settings/Ai";
import { People } from "../settings/People";
import { toast } from "../toast";
import type { Units } from "../geometry/units.ts";

export function Settings() {
  const { theme, units } = usePrefs(), me = useMe();
  return (
    <Page title="Settings">
      <SettingsGroup title="Units">
        <SettingsRow name="Lengths" hint="You can still type any unit, such as 3m or 9' 10&quot;.">
          <Segmented aria-label="Units" value={units} onChange={(v) => setPrefs({ units: v as Units })} options={[{ value: "mm", label: "mm" }, { value: "cm", label: "cm" }, { value: "m", label: "m" }, { value: "ft", label: "ft in" }]} />
        </SettingsRow>
      </SettingsGroup>
      <ThemeSettings prefs={theme} onChange={(theme) => setPrefs({ theme })} />
      <Account />
      <Agents />
      {me?.admin && <People />}
      {me?.admin && <Ai />}
      <Data />
    </Page>
  );
}

function Data() {
  const file = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false);
  const run = async (work: () => Promise<string>) => {
    setBusy(true);
    try { toast(await work()); } catch (e) { toast(message(e), { icon: "info" }); }
    setBusy(false);
  };
  return (
    <SettingsGroup title="Data">
      <SettingsRow name="Back up" hint="All your plans and items in one file. History isn't included.">
        <Button size="sm" icon="download" disabled={busy} onClick={() => void run(async () => { const n = await backUp(); return `${n} ${n === 1 ? "plan" : "plans"} backed up.`; })}>Back up</Button>
      </SettingsRow>
      <SettingsRow name="Bring back" hint="Adds the plans in a .planium file. Nothing you have is replaced.">
        <Button size="sm" disabled={busy} onClick={() => file.current?.click()}>Choose file</Button>
        <input ref={file} type="file" accept=".planium,application/json" hidden onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void run(async () => { const n = (await openFile(f)).length; return `${n} ${n === 1 ? "plan" : "plans"} added.`; });
        }} />
      </SettingsRow>
    </SettingsGroup>
  );
}
