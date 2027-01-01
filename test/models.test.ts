import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { CATALOGUE } from "../src/catalogue/index.ts";
import { MODELS } from "../src/catalogue/models.ts";
import { MATERIALS } from "../src/three/materials.ts";
import { readModel, stretch } from "../src/three/model.ts";

const dir = new URL("../public/models/", import.meta.url);
const load = (id: string) => { const b = readFileSync(new URL(`${id}.bin`, dir)); return readModel(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); };

test("stretching keeps the ends their size and moves only the middle", () => {
  const f = stretch(1000, 2000, 60);
  assert.equal(f(-500), -1000);
  assert.equal(f(-440), -940);
  assert.equal(f(0), 0);
  assert.equal(f(470), 970);
  assert.equal(stretch(1000, 100, 60)(-500), -50, "too small to keep its ends: everything shrinks");
  assert.equal(stretch(1000, 1000, 60)(123), 123);
});

test("every model is the size the library says, uses known materials and stays light", () => {
  for (const [id] of Object.entries(MODELS)) {
    const d = CATALOGUE.find((x) => x.id === id);
    assert.ok(d, `${id} has a model but isn't in the library`);
    assert.ok(existsSync(new URL(`${id}.bin`, dir)), id);
    const m = load(id), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < m.pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], m.pos[i]); hi[i % 3] = Math.max(hi[i % 3], m.pos[i]); }
    [d.w, d.h, d.d].forEach((v, k) => assert.ok(Math.abs(hi[k] - lo[k] - v / 1000) < 0.003 + v * 2e-6, `${id} ${"whd"[k]} is ${hi[k] - lo[k]}, not ${v / 1000}`));
    assert.ok(Math.abs(lo[1]) < 0.002, `${id} doesn't stand on the floor`);
    for (const g of m.groups) for (const [name] of g.fill) assert.ok(MATERIALS[name], `${id}: no material called ${name}`);
    assert.ok(m.idx.length / 3 < 60000, `${id} has ${m.idx.length / 3} triangles`);
    for (const k of m.idx) assert.ok(k < m.pos.length / 3);
  }
});

test("there's no model file nothing uses", () => {
  assert.deepEqual(readdirSync(dir).filter((f) => !MODELS[f.replace(".bin", "")]), []);
});
