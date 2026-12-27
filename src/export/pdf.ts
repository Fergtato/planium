import { grey, textWidth, type Sheet } from "./sheet.ts";

/*
 * A one-page PDF of lines and text, written out directly. Helvetica is built
 * into every reader, so no font travels with the file; letters outside
 * Western European are written as a question mark.
 */
const PT = 72 / 25.4, HIGH: Record<string, number> = { "€": 0x80, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97, "…": 0x85, "™": 0x99, "Š": 0x8a, "š": 0x9a, "Ž": 0x8e, "ž": 0x9e, "Œ": 0x8c, "œ": 0x9c };
const code = (c: string) => { const n = c.codePointAt(0)!; return HIGH[c] ?? (n >= 32 && n < 127 ? n : n >= 160 && n < 256 ? n : 63); };
const hex = (t: string) => `<${[...t.normalize("NFC")].map((c) => code(c).toString(16).padStart(2, "0")).join("")}>`;

export function sheetToPdf(s: Sheet): Uint8Array<ArrayBuffer> {
  const n = (v: number) => String(+v.toFixed(3)), g = (ink: number) => n(grey(ink, s.look)), H = s.h * PT, X = (v: number) => n(v * PT), Y = (v: number) => n(H - v * PT);
  const out = [`1 j 1 J ${g(0)} g 0 0 ${n(s.w * PT)} ${n(H)} re f`];
  for (const o of s.ops) {
    if (o.k === "text") {
      const a = (-(o.rot ?? 0) * Math.PI) / 180, w = textWidth(o.text, o.size) * (o.align === "middle" ? 0.5 : o.align === "right" ? 1 : 0), x = o.at[0] - w * Math.cos(a), y = o.at[1] + w * Math.sin(a), c = n(Math.cos(a)), q = Math.sin(a);
      out.push(`BT ${g(o.ink)} g /F1 ${n(o.size * PT)} Tf ${c} ${n(q)} ${n(-q)} ${c} ${X(x)} ${Y(y)} Tm ${hex(o.text)} Tj ET`);
      continue;
    }
    const d = o.pts.map((p, i) => `${X(p[0])} ${Y(p[1])} ${i ? "l" : "m"}`).join(" "), fill = o.fill !== undefined, line = o.line !== undefined;
    if (!fill && !line) continue;
    out.push(`${fill ? `${g(o.fill!)} g ` : ""}${line ? `${g(o.line!)} G ${n((o.w ?? 0.18) * PT)} w [${(o.dash ?? []).map((v) => n(v * PT)).join(" ")}] 0 d ` : ""}${d}${o.close ? " h" : ""} ${fill && line ? "B" : fill ? "f" : "S"}`);
  }
  const body = out.join("\n"), title = `<feff${[...s.title].flatMap((c) => c.split("").map((u) => u.charCodeAt(0).toString(16).padStart(4, "0"))).join("")}>`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(+(s.w * PT).toFixed(2))} ${n(+H.toFixed(2))}] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>`,
    `<< /Length ${body.length} >>\nstream\n${body}\nendstream`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>", `<< /Title ${title} /Producer (Planium) >>`,
  ];
  let file = "%PDF-1.4\n";
  const at = objects.map((o, i) => { const p = file.length; file += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; }), xref = file.length;
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  // Everything above is plain ASCII, so a character is a byte and the offsets hold.
  return new TextEncoder().encode(file) as Uint8Array<ArrayBuffer>;
}
