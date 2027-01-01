import { Color, SRGBColorSpace } from "three";
import type { Palette } from "./geo.ts";
import type { Look } from "./model.ts";

/** The theme's colours, read from the page so 3D follows every theme. */
export function readPalette(el: HTMLElement, look: Look): Palette {
  const probe = document.createElement("span"), ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true })!;
  probe.hidden = true;
  el.append(probe);
  const get = (css: string): Color => {
    probe.style.color = css;
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = getComputedStyle(probe).color;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    return new Color().setRGB(r / 255, g / 255, b / 255, SRGBColorSpace);
  };
  const mix = (a: string, share: number, b: string) => get(`color-mix(in srgb, var(--${a}) ${share}%, var(--${b}))`);
  const grey = (v: number) => new Color().setRGB(v, v, v, SRGBColorSpace);
  const p: Palette = look !== "flat"
    ? {
        back: get("var(--bg-000)"), ground: get("var(--bg-000)"), grid: get("var(--bg-000)"), boards: mix("ink-100", 11, "bg-100"), wall: mix("ink-100", 5, "bg-100"), wallLine: get("var(--ink-100)"),
        area: mix("ink-100", 5, "bg-000"), areaLine: mix("ink-300", 45, "bg-000"), face: mix("ink-100", 17, "bg-200"), faceDim: mix("ink-100", 9, "bg-200"), paleTop: mix("ink-100", 30, "bg-200"), paleBottom: mix("ink-100", 10, "bg-200"),
        tealTop: mix("accent", 58, "bg-100"), tealBottom: mix("accent", 10, "bg-100"), line: mix("ink-300", 70, "bg-200"), lineDim: mix("ink-300", 40, "bg-200"), lineTeal: mix("accent", 60, "bg-200"), glass: get("var(--ink-100)"), ink: get("var(--ink-100)"), accent: get("var(--accent)"), cut: mix("ink-100", 35, "bg-200"),
      }
    : {
        back: get("var(--bg-000)"), ground: get("var(--bg-000)"), grid: get("var(--line-200)"), boards: mix("bg-100", 60, "bg-000"), wall: get("var(--bg-000)"), wallLine: get("var(--ink-100)"),
        area: get("var(--bg-000)"), areaLine: mix("ink-300", 70, "bg-000"), face: get("var(--bg-000)"), faceDim: get("var(--bg-000)"), paleTop: get("var(--bg-000)"), paleBottom: get("var(--bg-000)"),
        tealTop: get("var(--bg-000)"), tealBottom: get("var(--bg-000)"), line: get("var(--ink-200)"), lineDim: mix("ink-300", 80, "bg-000"), lineTeal: get("var(--accent)"), glass: get("var(--ink-100)"), ink: get("var(--ink-100)"), accent: get("var(--accent)"), cut: mix("ink-100", 25, "bg-000"),
      };
  probe.remove();
  // Real things keep their own colours in every theme. These are for items made of plain shapes.
  if (look === "real") Object.assign(p, { face: grey(0.72), faceDim: grey(0.42), paleTop: grey(0.9), paleBottom: grey(0.86), tealTop: p.accent, tealBottom: p.accent, cut: grey(0.25) });
  return p;
}
