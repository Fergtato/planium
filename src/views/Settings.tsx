import { ThemeSettings } from "hexium";
import { Page } from "../Page";
import { setPrefs, usePrefs } from "../prefs";

export function Settings() {
  const { theme } = usePrefs();
  return (
    <Page title="Settings">
      <ThemeSettings prefs={theme} onChange={(theme) => setPrefs({ theme })} />
    </Page>
  );
}
