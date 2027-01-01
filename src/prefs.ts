import { useSyncExternalStore } from "react";
import type { ThemePrefs } from "hexium";
import type { Units } from "./geometry/units.ts";

/** What this device remembers. */
export interface Prefs {
  theme: ThemePrefs;
  units: Units;
  /** Snap to the grid, walls and other things. */
  magnet: boolean;
  shade: "flat" | "shaded" | "real";
  /** Walking: the mouse turns your head, or dragging does. */
  walk: "mouse" | "drag";
  dims: boolean;
  roomLabels: boolean;
  library: boolean;
  details: boolean;
  /** Last used, newest first, and starred library items. */
  recent: string[];
  stars: string[];
  wall: number;
  /** Told where descriptions and pictures go, for this provider. */
  aiTold: string;
  /** The same, for photos. */
  photoTold: string;
}

const KEY = "planium.prefs";
const listeners = new Set<() => void>();
let prefs: Prefs = { theme: { themeId: "dark" }, units: "mm", magnet: true, shade: "flat", walk: "mouse", dims: true, roomLabels: true, library: true, details: true, recent: [], stars: [], wall: 100, aiTold: "", photoTold: "" };
try {
  prefs = { ...prefs, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Prefs>) };
} catch {
  /* unreadable or unavailable: start from the defaults */
}

export const getPrefs = () => prefs;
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
