import assert from "node:assert/strict";
import test from "node:test";
import { CATALOGUE, lookUp, search } from "../src/catalogue/index.ts";
import { box, cyl, slab, ball } from "../src/catalogue/kit.ts";
import { lockAxis } from "../src/geometry/vec.ts";
import { solid } from "../src/geometry/solid.ts";
import { itemSchema } from "../shared/plan.ts";
import { pngSize } from "../src/export/size.ts";

test("round things know the edges that can become their outline", () => {
  const c = solid(cyl(0, 0, 0, 400, 300));
  assert.ok(c.soft.length >= 24, "every upright can be the silhouette");
  for (const [a, b, l, r] of c.soft) { assert.ok(Math.abs(a[0] - b[0]) < 1e-6); assert.notDeepEqual(l, r); }
  assert.ok(solid(slab(0, 0, 0, 800, 600, 200, 100)).soft.length >= 12, "rounded corners too");
  assert.ok(solid(ball(0, 0, 0, 300)).soft.length > 100);
  assert.equal(solid(box(0, 0, 0, 10, 10, 10)).soft.length, 0);
  assert.equal(solid(box(0, 0, 0, 10, 10, 10)).edges.length, 12);
});

test("holding Shift keeps the longer direction and drops the other", () => {
  assert.deepEqual(lockAxis([100, 30]), [100, 0]);
  assert.deepEqual(lockAxis([-20, 30]), [0, 30]);
});

test("rack modules left the library but old plans still know them", () => {
  for (const id of ["server-1u", "udm-pro", "patch-24", "rack-42u", "shelf-1u"]) {
    assert.ok(lookUp(null, id), id);
    assert.ok(!CATALOGUE.some((d) => d.id === id), `${id} is still offered`);
  }
  assert.ok(!CATALOGUE.some((d) => d.units), "nothing offered needs a rack");
  assert.ok(search(CATALOGUE, "server rack").length >= 4, "full racks are offered instead");
});

test("an item can be marked with the accent, and old items have no mark", () => {
  const i = { id: "a", def: "b", x: 0, y: 0, rot: 0, w: 1, d: 1, h: 1 };
  assert.equal(itemSchema.parse({ ...i, accent: true }).accent, true);
  assert.equal(itemSchema.parse(i).accent, undefined);
});

test("pictures are sharp: 300 dots an inch, more when asked, within what a canvas holds", () => {
  assert.deepEqual(pngSize(297, 210, 300), [3508, 2480]);
  assert.deepEqual(pngSize(297, 210, 600), [7016, 4961]);
  const [w, h] = pngSize(1189, 841, 600);
  assert.ok(w <= 16000 && w * h <= 200e6 && Math.abs(w / h - 1189 / 841) < 0.01);
});
