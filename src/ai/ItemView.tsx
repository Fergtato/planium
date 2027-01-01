import { useEffect, useRef, useState } from "react";
import { AmbientLight, DirectionalLight, DoubleSide, Group, HemisphereLight, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshLambertMaterial, PerspectiveCamera, Scene, WebGLRenderer } from "three";
import type { ItemDef } from "../../shared/plan.ts";
import { itemGeometry, M } from "../three/geo.ts";
import { readPalette } from "../three/palette.ts";

/** One item in 3D, turning slowly until it's touched. */
export function ItemView({ def }: { def: ItemDef }) {
  const canvas = useRef<HTMLCanvasElement>(null), [none, setNone] = useState(false), turn = useRef({ az: -0.6, el: 0.45, free: true });
  useEffect(() => {
    const el = canvas.current!, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let gl: WebGLRenderer;
    try { gl = new WebGLRenderer({ canvas: el, antialias: true, alpha: true }); } catch { setNone(true); return; }
    const p = readPalette(el.parentElement!, "shaded"), g = itemGeometry(def, p, true, true), scene = new Scene(), cam = new PerspectiveCamera(28, 1, 0.01, 500), body = new Group(), at = turn.current;
    const back = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }, mats = [new MeshLambertMaterial({ vertexColors: true, ...back }), new MeshBasicMaterial({ color: p.glass, transparent: true, opacity: 0.08, depthWrite: false, side: DoubleSide }), new LineBasicMaterial({ vertexColors: true })] as const;
    if (g.body) body.add(new Mesh(g.body, mats[0]));
    if (g.glass) body.add(new Mesh(g.glass, mats[1]));
    body.add(new LineSegments(g.lines, mats[2]));
    body.position.y = (-def.h * M) / 2;
    const sun = new DirectionalLight(0xffffff, 2.6);
    sun.position.set(-2, 4, 3);
    scene.add(body, sun, new HemisphereLight(0xffffff, 0x777777, 1.5), new AmbientLight(0xffffff, 0.35));
    const r = (Math.hypot(def.w, def.d, def.h) * M) / 2;
    let raf = 0, last = 0, grab: { x: number; y: number } | null = null;
    const draw = (t: number) => {
      raf = 0;
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      const spin = at.free && !calm && !document.hidden;
      if (spin) at.az += dt * 0.35;
      const far = (r / Math.sin((cam.fov * Math.PI) / 360) / Math.min(1, cam.aspect)) * 1.02;
      cam.position.set(Math.sin(at.az) * Math.cos(at.el) * far, Math.sin(at.el) * far, Math.cos(at.az) * Math.cos(at.el) * far);
      cam.near = far / 50; cam.far = far * 4;
      cam.lookAt(0, 0, 0);
      cam.updateProjectionMatrix();
      gl.render(scene, cam);
      if (spin) wake();
    };
    const wake = () => { raf ||= requestAnimationFrame(draw); };
    const size = new ResizeObserver(() => { const b = el.parentElement!.getBoundingClientRect(); if (!b.width || !b.height) return; gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(b.width, b.height, false); cam.aspect = b.width / b.height; wake(); });
    size.observe(el.parentElement!);
    const down = (e: PointerEvent) => { grab = { x: e.clientX, y: e.clientY }; at.free = false; el.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => { if (!grab) return; at.az -= (e.clientX - grab.x) * 0.01; at.el = Math.max(-0.2, Math.min(1.5, at.el + (e.clientY - grab.y) * 0.01)); grab = { x: e.clientX, y: e.clientY }; wake(); };
    const up = () => { grab = null; };
    const key = (e: KeyboardEvent) => { const k = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key]; if (!k) return; e.preventDefault(); at.free = false; at.az += k[0]; at.el = Math.max(-0.2, Math.min(1.5, at.el + k[1])); wake(); };
    el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("keydown", key); document.addEventListener("visibilitychange", wake);
    return () => {
      cancelAnimationFrame(raf); size.disconnect();
      el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); el.removeEventListener("keydown", key); document.removeEventListener("visibilitychange", wake);
      g.body?.dispose(); g.glass?.dispose(); g.lines.dispose(); mats.forEach((m) => m.dispose()); gl.dispose();
    };
  }, [def]);
  if (none) return <p className="pl-muted">This browser can't show 3D, but the item will work in your plan.</p>;
  return <canvas ref={canvas} tabIndex={0} role="img" aria-label={`${def.name} in 3D. Arrow keys turn it.`} data-own-swipe data-own-pinch />;
}
