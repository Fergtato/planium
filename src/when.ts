import { dateLocale } from "hexium";

/** "5 min ago", then the date. */
export function when(at: number): string {
  const min = Math.round((Date.now() - at) / 60_000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min} min ago`;
  if (min < 24 * 60) return `${Math.round(min / 60)} hr ago`;
  return new Date(at).toLocaleDateString(dateLocale(), { day: "numeric", month: "short", year: "numeric" });
}
