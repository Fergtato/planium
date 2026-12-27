import { grey, type Sheet } from "./sheet.ts";

const n = (v: number) => String(+v.toFixed(3)), esc = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The sheet as a drawing whose units are real millimetres. */
export function sheetToSvg(s: Sheet): string {
  const c = (ink: number) => { const v = Math.round(grey(ink, s.look) * 255); return `rgb(${v},${v},${v})`; }, anchor = { left: "start", middle: "middle", right: "end" };
  const body = s.ops.map((o) => o.k === "text"
    ? `<text x="${n(o.at[0])}" y="${n(o.at[1])}" font-size="${n(o.size)}" text-anchor="${anchor[o.align ?? "left"]}" fill="${c(o.ink)}"${o.rot ? ` transform="rotate(${n(o.rot)} ${n(o.at[0])} ${n(o.at[1])})"` : ""}>${esc(o.text)}</text>`
    : `<path d="M${o.pts.map((p) => `${n(p[0])} ${n(p[1])}`).join("L")}${o.close ? "Z" : ""}" fill="${o.fill === undefined ? "none" : c(o.fill)}"${o.line === undefined ? "" : ` stroke="${c(o.line)}" stroke-width="${o.w ?? 0.18}"${o.dash ? ` stroke-dasharray="${o.dash.join(" ")}"` : ""}`}/>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${s.w}mm" height="${s.h}mm" viewBox="0 0 ${s.w} ${s.h}" font-family="Helvetica, Arial, sans-serif" stroke-linejoin="round" stroke-linecap="round">\n<title>${esc(s.title)}</title>\n<rect width="${s.w}" height="${s.h}" fill="${c(0)}"/>\n${body.join("\n")}\n</svg>\n`;
}
