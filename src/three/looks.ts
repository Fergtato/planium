import { ACESFilmicToneMapping, AmbientLight, BackSide, Color, DirectionalLight, DoubleSide, FrontSide, HemisphereLight, LineBasicMaterial, Mesh, MeshBasicMaterial, MeshLambertMaterial, NoToneMapping, PMREMGenerator, ShaderMaterial, SphereGeometry, type Material, type Plane, type Scene, type Texture, type WebGLRenderer } from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import type { Palette } from "./geo.ts";
import type { Look } from "./model.ts";
import { realMaterial } from "./real.ts";
import { softFat, softThin } from "./soft.ts";

/** Everything that decides how the 3D view looks: materials, lights and the sky. */
export interface Mats { face: Material; glass: Material; line: Material; thick: LineMaterial; pick: LineMaterial; hover: LineMaterial; soft: Material; unseen: Material; over: Material; ghost: LineMaterial }

export function materials(look: Look, p: Palette): Mats {
  const behind = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }, fat = (color: Color, linewidth: number) => new LineMaterial({ color: color.getHex(), linewidth, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, toneMapped: false });
  return {
    face: look === "real" ? realMaterial() : look === "shaded" ? new MeshLambertMaterial({ vertexColors: true, ...behind }) : new MeshBasicMaterial({ vertexColors: true, ...behind }),
    glass: look === "real" ? realMaterial(true) : new MeshBasicMaterial({ color: p.glass, transparent: true, opacity: 0.07, depthWrite: false, side: DoubleSide }), line: softThin(new LineBasicMaterial({ vertexColors: true, toneMapped: false })),
    thick: fat(p.wallLine, look === "flat" ? 2.2 : 1.4), pick: softFat(fat(p.accent, look === "flat" ? 2.2 : 1.5)), hover: softFat(fat(look === "real" ? new Color(0xffffff) : p.ink, look === "flat" ? 1.6 : 1.1)), soft: new MeshBasicMaterial({ color: p.accent, transparent: true, opacity: 0.14, depthWrite: false, side: DoubleSide, toneMapped: false }),
    // What's selected shows faintly through a wall in front of it.
    over: new LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, toneMapped: false }),
    ghost: softFat(new LineMaterial({ color: p.accent, linewidth: 1, depthTest: false, transparent: true, opacity: 0.35, toneMapped: false })),
    // Leaves only cast a shadow and can be clicked; what's drawn is the branches.
    unseen: new MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
  };
}

/** Where the building is cut open, what's inside a wall shows as one solid colour. */
export function cutFaces(m: Mats, on: boolean, fill: Color): void {
  const f = m.face as MeshBasicMaterial;
  f.side = on ? DoubleSide : FrontSide;
  // The shadow is still cast by the near side of things.
  f.shadowSide = on ? BackSide : null;
  const before = (f.userData.before ??= f.onBeforeCompile) as Material["onBeforeCompile"], key = (f.userData.key ??= f.customProgramCacheKey()) as string, c = fill.clone();
  f.onBeforeCompile = (s, gl) => {
    before.call(f, s, gl);
    if (!on) return;
    s.uniforms.cutFill = { value: c };
    s.fragmentShader = `uniform vec3 cutFill;\n${s.fragmentShader}`.replace("#include <dithering_fragment>", "#include <dithering_fragment>\nif (!gl_FrontFacing) gl_FragColor = vec4(cutFill, 1.0);");
  };
  f.customProgramCacheKey = () => `${key}-${on}`;
  f.needsUpdate = true;
}

/** Everything of the building and in it is cut; the land it stands on stays whole. */
export function cutBy(m: Mats, planes: Plane[] | null): void { for (const x of Object.values(m)) (x as Material).clippingPlanes = planes; }

/** The sky, its light on everything, and the sun. */
export class Lights {
  readonly sun = new DirectionalLight(0xffffff, 2.6);
  private fill = new HemisphereLight(0xffffff, 0x777777, 1.5);
  private all = new AmbientLight(0xffffff, 0.35);
  private sky: Mesh;
  private env: Texture | null = null;
  constructor(scene: Scene) {
    const s = this.sun.shadow;
    this.sun.castShadow = true;
    s.mapSize.set(4096, 4096); s.radius = 4; s.bias = -0.0004; s.normalBias = 0.02;
    this.sky = new Mesh(new SphereGeometry(1, 32, 24), new ShaderMaterial({
      side: BackSide, depthWrite: false, depthTest: false, toneMapped: false,
      uniforms: { high: { value: new Color(0x7fa9d3) }, low: { value: new Color(0xe3ebf0) }, floor: { value: new Color(0xc9cec2) } },
      vertexShader: "varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }",
      fragmentShader: "varying vec3 d; uniform vec3 high, low, floor; void main() { float y = normalize(d).y; gl_FragColor = vec4(y > 0.0 ? mix(low, high, pow(min(1.0, y * 1.6), 0.6)) : mix(low, floor, min(1.0, -y * 9.0)), 1.0); \n#include <colorspace_fragment>\n }",
    }));
    this.sky.frustumCulled = false; this.sky.renderOrder = -10;
    this.sky.raycast = () => undefined;
    scene.add(this.sun, this.sun.target, this.fill, this.all, this.sky);
  }
  set(look: Look, gl: WebGLRenderer, scene: Scene, light: boolean): void {
    const real = look === "real";
    gl.toneMapping = real ? ACESFilmicToneMapping : NoToneMapping;
    gl.toneMappingExposure = 1.05;
    gl.shadowMap.enabled = look !== "flat";
    if (real && !this.env) { const g = new PMREMGenerator(gl); this.env = g.fromScene(new RoomEnvironment(), 0.03).texture; g.dispose(); }
    scene.environment = real ? this.env : null;
    scene.environmentIntensity = 0.5;
    this.sky.visible = real;
    // Indoors the light comes off every wall, so nothing is ever as dark as the sky alone would leave it.
    this.fill.intensity = real ? 0.55 : 1.5; this.fill.groundColor.set(real ? 0xb5aa9a : 0x777777);
    this.all.visible = !real;
    this.sun.color.set(real ? 0xfff1de : 0xffffff);
    this.sun.intensity = real ? 3 : 2.6;
    // Black shadows suit a dark page. On a light one they'd be the loudest thing there.
    this.sun.shadow.intensity = real ? 1 : light ? 0.4 : 1;
  }
  dispose(): void { this.env?.dispose(); this.sky.geometry.dispose(); (this.sky.material as Material).dispose(); }
}
