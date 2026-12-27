import { PerspectiveCamera, Vector3 } from "three";
import { clamp } from "../geometry/vec.ts";

/**
 * Where the camera is: a point it looks at, and how it stands off from it.
 * A long way off with a narrow lens is an isometric drawing; straight down
 * with one is the 2D plan; no distance at all is standing there. So every
 * view is the same few numbers, and moving between them is one sweep.
 */
export interface Pose { x: number; y: number; z: number; /** Degrees round, and up from level. */ az: number; el: number; fov: number; dist: number }
const D = Math.PI / 180;
export const NARROW = 6;
/** How many metres the view is high, at the point it looks at. */
export const sizeOf = (p: Pose) => 2 * p.dist * Math.tan((p.fov * D) / 2);
export const distFor = (size: number, fov: number) => size / (2 * Math.tan((fov * D) / 2));
/** The way back to the camera. */
export const back = (p: Pose) => new Vector3(Math.sin(p.az * D) * Math.cos(p.el * D), Math.sin(p.el * D), Math.cos(p.az * D) * Math.cos(p.el * D));

export function aim(cam: PerspectiveCamera, p: Pose, aspect: number): void {
  cam.fov = p.fov;
  cam.aspect = aspect;
  cam.rotation.set(-p.el * D, p.az * D, 0, "YXZ");
  cam.position.set(p.x, p.y, p.z).addScaledVector(back(p), p.dist);
  cam.near = Math.max(0.04, p.dist * 0.02, p.dist - 200);
  cam.far = p.dist + 400;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
}
/** Part of the way from one pose to another. The size of things on screen changes evenly, whatever the lens does. */
export function between(a: Pose, b: Pose, k: number): Pose {
  const l = (p: number, q: number) => p + (q - p) * k, turn = ((((b.az - a.az) % 360) + 540) % 360) - 180, fov = l(a.fov, b.fov);
  return { x: l(a.x, b.x), y: l(a.y, b.y), z: l(a.z, b.z), az: a.az + turn * k, el: l(a.el, b.el), fov, dist: a.dist > 0.01 && b.dist > 0.01 ? distFor(sizeOf(a) * (sizeOf(b) / sizeOf(a)) ** k, fov) : l(a.dist, b.dist) };
}
export const tidy = (p: Pose, walking: boolean): Pose => ({ ...p, el: walking ? clamp(p.el, -80, 80) : clamp(p.el, 4, 90), dist: walking ? 0 : clamp(p.dist, distFor(0.4, p.fov), distFor(600, p.fov)) });
