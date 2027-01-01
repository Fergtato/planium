import { BufferAttribute, Color, MeshStandardMaterial, type BufferGeometry } from "three";
import { LAYERS, MATERIALS } from "./materials.ts";
import { SCALE, textures } from "./textures.ts";

/*
 * One material for everything in Realistic. What a surface is made of travels
 * with its points (colour, and `surf`: roughness, shine, texture, glow), so a
 * whole item is still one thing to draw.
 */
export function realMaterial(clear = false): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ vertexColors: true, transparent: clear, depthWrite: !clear, envMapIntensity: clear ? 1.3 : 0.85, polygonOffset: !clear, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  m.onBeforeCompile = (s) => {
    s.uniforms.detail = { value: textures() };
    s.uniforms.scales = { value: LAYERS.flatMap((l) => [1 / SCALE[l][0], SCALE[l][1]]) };
    s.vertexShader = `attribute vec4 surf; varying vec4 vSurf; varying vec3 vHere; varying vec3 vFace;\n${s.vertexShader}`.replace("#include <begin_vertex>", `#include <begin_vertex>
      vSurf = surf; vHere = position * vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz)); vFace = normal;`);
    s.fragmentShader = `precision highp sampler2DArray; uniform sampler2DArray detail; uniform float scales[${LAYERS.length * 2}]; varying vec4 vSurf; varying vec3 vHere; varying vec3 vFace;
      vec3 look(vec2 at, float layer) { return texture(detail, vec3(at, layer)).rgb; }
      ${s.fragmentShader}`
      .replace("#include <color_fragment>", `#include <color_fragment>
        int layer = int(vSurf.z * 255.0 + 0.5); vec3 grainy = vec3(0.5); float relief = 0.0;
        if (layer > 0) {
          float k = scales[layer * 2]; relief = scales[layer * 2 + 1];
          vec3 n = abs(normalize(vFace)); vec3 p = vHere * k;
          // Seen along whichever side it faces most, with the grain running the long way.
          grainy = n.y > n.x && n.y > n.z ? look(p.xz, float(layer)) : n.x > n.z ? look(p.zy, float(layer)) : look(p.xy, float(layer));
          diffuseColor.rgb *= grainy.r * 2.0;
        }`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(vSurf.x + (grainy.g - 0.5) * 0.4, 0.03, 1.0);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vSurf.y;")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        if (relief > 0.0) {
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
          float far = clamp(1.0 - length(vViewPosition) / 14.0, 0.0, 1.0);
          vec3 slope = sign(det) * (dFdx(grainy.b) * r1 + dFdy(grainy.b) * r2) * relief * 0.004 * far;
          normal = normalize(abs(det) * normal - slope);
        }`)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * vSurf.w * 2.2;");
  };
  m.customProgramCacheKey = () => `real-${clear}`;
  return m;
}

const c = new Color();
/** Writes what these points are made of. `part` says which points; all of them if left out. */
export function madeOf(col: Float32Array, surf: Uint8Array, name: string, from: number, to: number, own?: number): void {
  const m = MATERIALS[name] ?? MATERIALS.grey;
  c.setHex(own ?? m.colour);
  for (let i = from; i < to; i++) {
    col[i * 4] = c.r; col[i * 4 + 1] = c.g; col[i * 4 + 2] = c.b; col[i * 4 + 3] = m.clear ?? 1;
    surf[i * 4] = m.rough * 255; surf[i * 4 + 1] = m.metal * 255; surf[i * 4 + 2] = LAYERS.indexOf(m.layer); surf[i * 4 + 3] = (m.glow ?? 0) * 255;
  }
}
/** A whole geometry of one material. `tinted` keeps the colours it already has. */
export function cover(g: BufferGeometry, name: string, tinted = false): BufferGeometry {
  const n = g.getAttribute("position").count, col = new Float32Array(n * 4), surf = new Uint8Array(n * 4), own = tinted ? g.getAttribute("color") : null;
  madeOf(col, surf, name, 0, n);
  if (own) for (let i = 0; i < n; i++) { col[i * 4] = own.getX(i); col[i * 4 + 1] = own.getY(i); col[i * 4 + 2] = own.getZ(i); }
  g.setAttribute("color", new BufferAttribute(col, 4));
  g.setAttribute("surf", new BufferAttribute(surf, 4, true));
  return g;
}
