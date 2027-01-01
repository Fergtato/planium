/** Pixels for a sheet at so many dots an inch, or as near as a browser's canvas can hold. */
export function pngSize(w: number, h: number, dpi: number): [number, number] {
  const k = Math.min(dpi / 25.4, 16000 / Math.max(w, h), Math.sqrt(200e6 / (w * h)));
  return [Math.floor(w * k + 0.5 - 1e-9), Math.floor(h * k + 0.5 - 1e-9)];
}
