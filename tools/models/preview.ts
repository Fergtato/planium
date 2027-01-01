// A sheet of models, for looking them over: run the app with `npm run dev`, then open
// /tools/models/preview.html?ids=sofa-3,bath&look=real&open=1&az=-35&el=22&cols=4&tile=360
import { ACESFilmicToneMapping, AmbientLight, Box3, Color, DirectionalLight, Group, HemisphereLight, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, ShadowMaterial, Vector3, WebGLRenderer } from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { CATALOGUE } from "../../src/catalogue/index.ts";
import { MODELS } from "../../src/catalogue/models.ts";
import { itemGeometry, type Palette } from "../../src/three/geo.ts";
import { dressModel, fetchModels, resized, type Look } from "../../src/three/model.ts";
import { moveMatrix } from "../../src/three/moving.ts";
import { realMaterial } from "../../src/three/real.ts";
import { softThin } from "../../src/three/soft.ts";

const q = new URLSearchParams(location.search), ids = (q.get("ids") ?? Object.keys(MODELS).join()).split(",").filter(Boolean), look = (q.get("look") ?? "real") as Look, open = Number(q.get("open") ?? 0), tile = Number(q.get("tile") ?? 360), cols = Number(q.get("cols") ?? 4), az = (Number(q.get("az") ?? -35) * Math.PI) / 180, el = (Number(q.get("el") ?? 22) * Math.PI) / 180, k = Number(q.get("stretch") ?? 1);
const canvas = document.querySelector("canvas")!, gl = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }), rows = Math.ceil(ids.length / cols);
gl.setSize(cols * tile, rows * tile); gl.setScissorTest(true); gl.shadowMap.enabled = look !== "flat"; gl.shadowMap.type = PCFShadowMap;
const g = (v: number) => new Color().setHSL(0, 0, v), P = { face: g(0.05), faceDim: g(0.07), paleTop: g(0.34), paleBottom: g(0.1), tealTop: new Color("#2b8c82"), tealBottom: g(0.1), line: g(look === "flat" ? 0.72 : 0.3), lineDim: g(0.4), lineTeal: new Color("#39d3b0"), glass: g(1) } as Palette;
if (look === "real") { gl.toneMapping = ACESFilmicToneMapping; gl.toneMappingExposure = 1; }
const env = new PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.03).texture;
const face = look === "real" ? realMaterial() : look === "shaded" ? new MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }) : new MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
const clear = look === "real" ? realMaterial(true) : new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.07, depthWrite: false }), line = softThin(new LineBasicMaterial({ vertexColors: true }));
const have = await fetchModels(ids);
ids.forEach((id, n) => {
  const def = CATALOGUE.find((d) => d.id === id), raw = have.get(id), scene = new Scene(), root = new Group(), m = raw && k !== 1 ? resized(raw, raw.size[0] * k, raw.size[1], raw.size[2]) : raw;
  scene.background = look === "flat" ? g(0.02) : look === "shaded" ? g(0.06) : new Color(0x8f9499);
  if (m) for (const x of dressModel(m, look, P, false).parts()) {
    const node = new Group();
    if (x.body) { const b = new Mesh(x.body, face); b.castShadow = b.receiveShadow = true; node.add(b); }
    if (x.glass) node.add(new Mesh(x.glass, clear));
    if (x.lines) node.add(new LineSegments(x.lines, line));
    if (x.move && open) { node.matrixAutoUpdate = false; node.matrix.copy(moveMatrix(x.move, open, new Matrix4())); }
    root.add(node);
  } else if (def) { const x = itemGeometry(def, P, false, look !== "flat"); if (x.body) root.add(new Mesh(x.body, look === "real" ? new MeshLambertMaterial({ color: 0x555555 }) : face)); root.add(new LineSegments(x.lines, line)); }
  scene.add(root);
  const b = new Box3().setFromObject(root), c = b.getCenter(new Vector3()), r = b.getSize(new Vector3()).length() / 2;
  if (look === "real") { scene.environment = env; scene.environmentIntensity = 0.55; }
  if (look !== "flat") {
    const sun = new DirectionalLight(0xfff3e2, look === "real" ? 2.6 : 2.6); sun.position.copy(c).add(new Vector3(0.7, 1.3, 0.9).multiplyScalar(r * 2)); sun.target.position.copy(c); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.01; sun.shadow.bias = -0.0005; Object.assign(sun.shadow.camera, { left: -r * 1.3, right: r * 1.3, top: r * 1.3, bottom: -r * 1.3, near: 0.01, far: r * 8 });
    scene.add(sun, sun.target); if (look === "shaded") scene.add(new HemisphereLight(0xffffff, 0x777777, 1.5), new AmbientLight(0xffffff, 0.35));
    const f = new Mesh(new PlaneGeometry(r * 30, r * 30).rotateX(-Math.PI / 2), new ShadowMaterial({ opacity: 0.35 })); f.position.y = -0.001; f.receiveShadow = true; scene.add(f);
  }
  const cam = new PerspectiveCamera(26, 1, r * 0.05, r * 40); cam.position.copy(c).add(new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(r / Math.sin((13 * Math.PI) / 180) * 0.95)); cam.lookAt(c);
  const x = (n % cols) * tile, y = Math.floor(n / cols) * tile; gl.setViewport(x, (rows - 1) * tile - y, tile, tile); gl.setScissor(x, (rows - 1) * tile - y, tile, tile); gl.render(scene, cam);
  const t = document.createElement("b"); t.textContent = `${id}${m ? ` ${Math.round(m.idx.length / 3)}t` : " (no model)"}`; t.style.left = `${x}px`; t.style.top = `${y}px`; document.querySelector("#n")!.append(t);
});
document.title = "ready";
