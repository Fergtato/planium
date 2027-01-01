import type { LineBasicMaterial, ShaderMaterial } from "three";

/*
 * Outlines on rounded things. An edge between two gently turning faces is only
 * worth a line where the surface curves away from you, which depends on where
 * you stand, so the graphics card decides: when the faces either side of the
 * edge fall on the same side of it on screen, it's the outline. Lines without
 * the extra points (`sideA` and `sideB`) are always drawn.
 */
const SAME = `
  {
    mat4 toScreen = projectionMatrix * modelViewMatrix;
    // Both ends must do exactly the same sum. Measured each from itself, rounding could hide one end and not the other, and the line shot off the screen.
    vec3 m = END0, n = END1;
    if (m.x > n.x || (m.x == n.x && (m.y > n.y || (m.y == n.y && m.z > n.z)))) { vec3 t = m; m = n; n = t; }
    vec4 e0 = toScreen * vec4(m, 1.0), e1 = toScreen * vec4(n, 1.0), f0 = toScreen * vec4(sideA, 1.0), f1 = toScreen * vec4(sideB, 1.0);
    vec2 o = e0.xy / e0.w, along = e1.xy / e1.w - o, p = f0.xy / f0.w - o, q = f1.xy / f1.w - o;
    if ((along.x * p.y - along.y * p.x) * (along.x * q.y - along.y * q.x) < 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }`;

/** For lines one pixel wide. */
export function softThin<T extends LineBasicMaterial>(m: T): T {
  m.onBeforeCompile = (s) => {
    s.vertexShader = `attribute vec3 other; attribute vec3 sideA; attribute vec3 sideB;\n${s.vertexShader}`.replace("#include <project_vertex>", `#include <project_vertex>${SAME.replace("END0", "position").replace("END1", "other")}`);
  };
  m.customProgramCacheKey = () => "soft-thin";
  return m;
}
/** For thick ones. */
export function softFat<T extends ShaderMaterial>(m: T): T {
  m.onBeforeCompile = (s) => {
    s.vertexShader = `attribute vec3 sideA; attribute vec3 sideB;\n${s.vertexShader}`.replace(/gl_Position = clip;/, `gl_Position = clip;${SAME.replace("END0", "instanceStart").replace("END1", "instanceEnd")}`);
  };
  m.customProgramCacheKey = () => "soft-fat";
  return m;
}
