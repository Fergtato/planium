export type Units = "mm" | "cm" | "m" | "ft";

/** A length as people write it. `bare` leaves the unit off, for drawings where it's obvious. */
export function fmt(mm: number, units: Units, bare = false): string {
  if (units === "ft") {
    const eighths = Math.round((Math.abs(mm) / 25.4) * 8), ft = Math.floor(eighths / 96), rest = eighths - ft * 96;
    let n = rest % 8, d = 8;
    while (n && n % 2 === 0) { n /= 2; d /= 2; }
    const inch = `${Math.floor(rest / 8)}${n ? ` ${n}/${d}` : ""}"`;
    return `${mm < 0 ? "-" : ""}${ft ? `${ft}' ` : ""}${inch}`;
  }
  const s = units === "mm" ? String(Math.round(mm)) : units === "cm" ? String(+(mm / 10).toFixed(1)) : (mm / 1000).toFixed(Math.round(mm) % 10 ? 3 : 2);
  return bare ? s : `${s} ${units}`;
}

export const fmtArea = (mm2: number, units: Units) => (units === "ft" ? `${(mm2 / 92903.04).toFixed(0)} sq ft` : `${(mm2 / 1e6).toFixed(1)} m²`);

const UNIT: Record<string, number> = { mm: 1, cm: 10, m: 1000, ft: 304.8, "'": 304.8, "′": 304.8, in: 25.4, '"': 25.4, "″": 25.4 };
const num = (s: string) => {
  const f = /^(?:(\d+)\s+)?(\d+)\/(\d+)$/.exec(s);
  return f ? Number(f[1] ?? 0) + Number(f[2]) / Number(f[3]) : Number(s.replace(",", "."));
};
/** Reads "3000", "3m", "3.2 m", "9' 10 1/2\"". A number alone is in the person's own units. Null when it isn't a length. */
export function parseLength(text: string, units: Units): number | null {
  const s = text.trim().toLowerCase().replace(/feet|foot/g, "ft").replace(/inches|inch/g, "in");
  if (!s) return null;
  const sign = s.startsWith("-") ? -1 : 1, body = s.replace(/^[-+]/, "").trim();
  const N = String.raw`\d+\s+\d+\/\d+|\d+\/\d+|\d*[.,]\d+|\d+[.,]?`;
  if (new RegExp(`^(?:${N})$`).test(body)) { const v = num(body) * UNIT[units]; return Number.isFinite(v) ? Math.round(sign * v) : null; }
  const part = new RegExp(`(${N})\\s*(mm|cm|m|ft|in|'|"|′|″)\\s*`, "y");
  let total = 0, at = 0;
  while (at < body.length) {
    part.lastIndex = at;
    const m = part.exec(body);
    if (!m) {
      // 9' 10 means ten inches.
      const tail = body.slice(at);
      if (at && units === "ft" && new RegExp(`^(?:${N})$`).test(tail)) return Math.round(sign * (total + num(tail) * 25.4));
      return null;
    }
    total += num(m[1]) * UNIT[m[2]];
    at = part.lastIndex;
  }
  return Number.isFinite(total) ? Math.round(sign * total) : null;
}
