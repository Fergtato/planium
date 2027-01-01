import assert from "node:assert/strict";
import { test } from "node:test";
import { itemDefSchema } from "../shared/plan.ts";
import { CATALOGUE, defOf, search } from "../src/catalogue/index.ts";
import { symbol } from "../src/catalogue/symbol.ts";
import { solid } from "../src/geometry/solid.ts";

test("the library is big, and every id is its own", () => {
  assert.ok(CATALOGUE.length >= 140, String(CATALOGUE.length));
  assert.equal(new Set(CATALOGUE.map((d) => d.id)).size, CATALOGUE.length);
  assert.equal(new Set(CATALOGUE.map((d) => d.name)).size, CATALOGUE.length);
});
test("every item passes the format, matches its stated size and stands on the floor", () => {
  const wrong: string[] = [];
  for (const d of CATALOGUE) {
    const ok = itemDefSchema.safeParse(d);
    if (!ok.success) { wrong.push(`${d.id}: ${ok.error.issues[0].path.join(".")} ${ok.error.issues[0].message}`); continue; }
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const p of d.parts) for (const f of solid(p).faces) for (const v of f) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], v[i]); hi[i] = Math.max(hi[i], v[i]); }
    const want = [[-d.w / 2, d.w / 2], [-d.d / 2, d.d / 2], [0, d.h]];
    want.forEach(([a, b], i) => { if (Math.abs(lo[i] - a) > 2 || Math.abs(hi[i] - b) > 2) wrong.push(`${d.id} ${"wdh"[i]}: ${lo[i].toFixed(0)}..${hi[i].toFixed(0)} should be ${a}..${b}`); });
    if (!symbol(d).length) wrong.push(`${d.id}: no symbol`);
  }
  assert.deepEqual(wrong, []);
});
test("faces point outwards", () => {
  for (const d of CATALOGUE) for (const p of d.parts) {
    let v = 0;
    for (const f of solid(p).faces) for (let i = 1; i < f.length - 1; i++) { const [a, b, c] = [f[0], f[i], f[i + 1]]; v += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]); }
    assert.ok(v > 0, `${d.id} ${p.s} ${p.plane ?? p.axis ?? ""}`);
  }
});
test("an item that no longer exists becomes a box of its saved size", () => {
  const d = defOf({ custom: {} }, { def: "gone", w: 700, d: 300, h: 900 });
  assert.deepEqual([d.w, d.d, d.h, d.parts.length], [700, 300, 900, 1]);
});
test("search finds things by the words people use", () => {
  assert.equal(search(CATALOGUE, "bambu p1s")[0].id, "bambu-p1s");
  assert.ok(search(CATALOGUE, "4x4").length >= 3);
  assert.ok(search(CATALOGUE, "rack 42u")[0].id === "full-rack-42u");
  assert.equal(search(CATALOGUE, "zzzz").length, 0);
});
