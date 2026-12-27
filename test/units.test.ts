import assert from "node:assert/strict";
import { test } from "node:test";
import { fmt, fmtArea, parseLength } from "../src/geometry/units.ts";

test("lengths read the way people write them", () => {
  const mm: [string, number | null][] = [["3000", 3000], ["3m", 3000], ["3.25 m", 3250], ["3,25m", 3250], ["300cm", 3000], ["10'", 3048], ["9' 10 1/2\"", 3010], ["9ft 6in", 2896], ["", null], ["abc", null], ["3 apples", null], ["1e9", null]];
  for (const [t, v] of mm) assert.equal(parseLength(t, "mm"), v, t);
  assert.equal(parseLength("3", "m"), 3000);
  assert.equal(parseLength("9' 10", "ft"), 2997);
});
test("lengths print and read back the same", () => {
  for (const u of ["mm", "cm", "m"] as const) for (const v of [1, 999, 3000, 12345]) assert.equal(parseLength(fmt(v, u), u), v);
  assert.equal(fmt(3048, "ft"), "10' 0\"");
  assert.equal(fmt(3000, "m"), "3.00 m");
  assert.equal(fmtArea(12_000_000, "mm"), "12.0 m²");
});
