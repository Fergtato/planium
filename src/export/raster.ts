import { deflateSync } from "node:zlib";
import { bounds, type Pt } from "../geometry/vec.ts";
import { grey, type Sheet } from "./sheet.ts";

/*
 * A sheet as a PNG made without a browser, so an agent can look at the plan.
 * For looking, not printing: words are in a small block letter.
 */
const FONT = "0000000000|00005F0000|0007000700|147F147F14|242A7F2A12|2313086462|3649552250|0005030000|001C224100|0041221C00|14083E0814|08083E0808|0050300000|0808080808|0060600000|2010080402|3E5149453E|00427F4000|4261514946|2141454B31|1814127F10|2745454539|3C4A494930|0171090503|3649494936|064949291E|0036360000|0056360000|0814224100|1414141414|0041221408|0201510906|324979413E|7E1111117E|7F49494936|3E41414122|7F4141221C|7F49494941|7F09090901|3E4149497A|7F0808087F|00417F4100|2040413F01|7F08142241|7F40404040|7F020C027F|7F0408107F|3E4141413E|7F09090906|3E4151215E|7F09192946|4649494931|01017F0101|3F4040403F|1F2040201F|3F4038403F|6314081463|0708700807|6151494543".split("|").map((h) => h.match(/../g)!.map((b) => parseInt(b, 16)));

export function sheetToPng(s: Sheet, longest = 1400): Uint8Array {
  // Only the part with something drawn on it, at twice the size and then halved, so edges are smooth.
  const all = bounds(s.ops.flatMap((o) => (o.k === "path" ? o.pts : [o.at]))) ?? [0, 0, s.w, s.h], x0 = all[0] - 4, y0 = all[1] - 4, sw = all[2] + 8, sh = all[3] + 8, k = (longest * 2) / Math.max(sw, sh), W = 2 * Math.ceil((sw * k) / 2), H = 2 * Math.ceil((sh * k) / 2);
  const px = new Uint8Array(W * H).fill(Math.round(grey(0, s.look) * 255)), at = (p: Pt): Pt => [(p[0] - x0) * k, (p[1] - y0) * k];
  const fill = (poly: Pt[], v: number) => {
    let lo = Infinity, hi = -Infinity;
    for (const p of poly) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }
    for (let y = Math.max(0, Math.floor(lo)); y <= Math.min(H - 1, Math.ceil(hi)); y++) {
      const c = y + 0.5, xs: number[] = [];
      poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length]; if (a[1] <= c !== b[1] <= c) xs.push(a[0] + ((c - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); });
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) px.fill(v, y * W + Math.max(0, Math.min(W, Math.round(xs[i]))), y * W + Math.max(0, Math.min(W, Math.round(xs[i + 1]))));
    }
  };
  const line = (a: Pt, b: Pt, w: number, v: number) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!d) return; const u: Pt = [((b[0] - a[0]) / d) * w, ((b[1] - a[1]) / d) * w]; fill([[a[0] - u[1] - u[0], a[1] + u[0] - u[1]], [b[0] - u[1] + u[0], b[1] + u[0] + u[1]], [b[0] + u[1] + u[0], b[1] - u[0] + u[1]], [a[0] + u[1] - u[0], a[1] - u[0] - u[1]]], v); };
  for (const o of s.ops) {
    if (o.k === "path") {
      const pts = o.pts.map(at);
      if (o.fill !== undefined && pts.length > 2) fill(pts, Math.round(grey(o.fill, s.look) * 255));
      if (o.line !== undefined) for (let i = 0; i < pts.length - (o.close ? 0 : 1); i++) line(pts[i], pts[(i + 1) % pts.length], Math.max(1, ((o.w ?? 0.2) * k) / 2), Math.round(grey(o.line, s.look) * 255));
    } else {
      const dot = Math.max(2, Math.round((o.size * k) / 9)), t = o.text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace("²", "2").replace("×", "X").toUpperCase(), v = Math.round(grey(o.ink, s.look) * 255), long = t.length * 6 * dot, a = ((o.rot ?? 0) * Math.PI) / 180, c = at(o.at), from = o.align === "middle" ? -long / 2 : o.align === "right" ? -long : 0;
      [...t].forEach((ch, n) => (FONT[ch.charCodeAt(0) - 32] ?? FONT[0]).forEach((col, x) => { for (let y = 0; y < 7; y++) if (col & (1 << y)) { const q = (i: number, j: number): Pt => { const X = from + (n * 6 + x + i) * dot, Y = (y + j - 7) * dot; return [c[0] + X * Math.cos(a) - Y * Math.sin(a), c[1] + X * Math.sin(a) + Y * Math.cos(a)]; }; fill([q(0, 0), q(1, 0), q(1, 1), q(0, 1)], v); } }));
    }
  }
  const w = W / 2, h = H / 2, raw = new Uint8Array(h * (w + 1));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * 2 * W + x * 2; raw[y * (w + 1) + 1 + x] = (px[i] + px[i + 1] + px[i + W] + px[i + W + 1]) >> 2; }
  return png(w, h, raw);
}

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function png(w: number, h: number, raw: Uint8Array): Uint8Array {
  const chunk = (type: string, data: Uint8Array) => { const b = new Uint8Array(12 + data.length), v = new DataView(b.buffer); v.setUint32(0, data.length); b.set(new TextEncoder().encode(type), 4); b.set(data, 8); let c = 0xffffffff; for (let i = 4; i < 8 + data.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); v.setUint32(8 + data.length, (c ^ 0xffffffff) >>> 0); return b; };
  const head = new Uint8Array(13), v = new DataView(head.buffer);
  v.setUint32(0, w); v.setUint32(4, h); head[8] = 8; // 8 bits of grey
  return Buffer.concat([Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", new Uint8Array(0))]);
}
