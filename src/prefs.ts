import { useSyncExternalStore } from "react";
import type { ThemePrefs } from "hexium";

/** What this device remembers. Add the app's own settings here. */
export interface Prefs {
  theme: ThemePrefs;
}

const KEY = "planium.prefs";
const listeners = new Set<() => void>();
let prefs: Prefs = { theme: { themeId: "dark" } };
try {
  prefs = { ...prefs, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Prefs>) };
} catch {
  /* unreadable or unavailable: start from the defaults */
}

export function setPrefs(change: Partial<Prefs>): void {
  prefs = { ...prefs, ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* storage unavailable: the change lasts until the page closes */
  }
  listeners.forEach((f) => f());
}

export const usePrefs = () =>
  useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => prefs,
  );
