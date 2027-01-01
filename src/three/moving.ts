import { Matrix4, Quaternion, Vector3 } from "three";
import type { Move } from "./model.ts";

const turn = new Matrix4(), there = new Matrix4(), back = new Matrix4(), q = new Quaternion(), v = new Vector3();
/** Where a moving part is when it's so far open, from 0 to 1. */
export function moveMatrix(m: Move, open: number, out: Matrix4): Matrix4 {
  const [x, y, z] = m.axis;
  if (m.kind === "slide") return out.makeTranslation((x * m.by * open) / 1000, (y * m.by * open) / 1000, (z * m.by * open) / 1000);
  const [a, b, c] = m.at.map((n) => n / 1000);
  turn.makeRotationFromQuaternion(q.setFromAxisAngle(v.set(x, y, z).normalize(), (m.by * open * Math.PI) / 180));
  return out.copy(there.makeTranslation(a, b, c)).multiply(turn).multiply(back.makeTranslation(-a, -b, -c));
}
