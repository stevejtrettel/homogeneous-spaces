import { Vector4, Matrix4 } from 'three';
import { mink4 } from '../math/minkowski4';
import { nullFrameFromMetric } from './frames';
import { givens4 } from '../math/rotation';
import type { Symmetric, RevolutionMetric, Cylindrical } from './capabilities';
import type { Geometry } from './types';
import type { Lorentzian } from './lorentzian';

/**
 * Minkowski space R^{2,1}: flat 3D spacetime, the Lorentzian analogue of E³. A
 * point is homogeneous (t, x, y, 1) with t the time coordinate; the tangent
 * metric is −dt² + dx² + dy². Geodesics are straight lines. A point's light cone
 * is a genuine double cone (a circle of null directions).
 */
export class Minkowski3
  implements Geometry<Vector4, Matrix4>, Lorentzian<Vector4>, Symmetric<Vector4, Matrix4>, RevolutionMetric<Vector4, Matrix4>
{
  readonly dim = 3;
  readonly kind = 'minkowski';
  readonly curvature = 0;

  origin(): Vector4 {
    return new Vector4(0, 0, 0, 1);
  }

  normalize(p: Vector4): Vector4 {
    return new Vector4(p.x, p.y, p.z, 1);
  }

  distance(p: Vector4, q: Vector4): number {
    const dt = q.x - p.x;
    const dx = q.y - p.y;
    const dy = q.z - p.z;
    return Math.sqrt(Math.abs(-dt * dt + dx * dx + dy * dy));
  }

  metric(_p: Vector4, u: Vector4, v: Vector4): number {
    return mink4(u, v);
  }

  frameBasis(_p: Vector4): Vector4[] {
    return [new Vector4(1, 0, 0, 0), new Vector4(0, 1, 0, 0), new Vector4(0, 0, 1, 0)];
  }

  exp(p: Vector4, v: Vector4, t = 1): Vector4 {
    return new Vector4(p.x + t * v.x, p.y + t * v.y, p.z + t * v.z, 1);
  }

  log(p: Vector4, q: Vector4): Vector4 {
    return new Vector4(q.x - p.x, q.y - p.y, q.z - p.z, 0);
  }

  geodesic(p: Vector4, q: Vector4): (t: number) => Vector4 {
    const v = this.log(p, q);
    return (t: number) => this.exp(p, v, t);
  }

  /** Orthonormal tangent frame: timelike t, spacelike x, y. */
  nullFrame(p: Vector4): { timelike: Vector4; spacelike: Vector4[] } {
    return nullFrameFromMetric(this, p);
  }

  identity(): Matrix4 {
    return new Matrix4();
  }

  transvection(_p: Vector4, v: Vector4, t = 1): Matrix4 {
    return new Matrix4().makeTranslation(t * v.x, t * v.y, t * v.z);
  }

  originMap(p: Vector4): Matrix4 {
    return new Matrix4().makeTranslation(p.x, p.y, p.z);
  }

  apply(g: Matrix4, p: Vector4): Vector4 {
    return p.clone().applyMatrix4(g);
  }

  compose(g: Matrix4, h: Matrix4): Matrix4 {
    return g.clone().multiply(h);
  }

  inverse(g: Matrix4): Matrix4 {
    return g.clone().invert();
  }

  // Revolution about the TIMELIKE axis (the t-axis): spatial circles of radius r,
  // proper time h vertical. ds²_cyl = dr² + r²dθ² − dh²  (axisSign inferred −1).
  cylindrical(): Cylindrical<Vector4> {
    const O = new Vector4(0, 0, 0, 1);
    const T = new Vector4(1, 0, 0, 0); // time
    const N1 = new Vector4(0, 1, 0, 0);
    const N2 = new Vector4(0, 0, 1, 0);
    return {
      point: (r, theta, h) => {
        const F = this.exp(O, T, h);
        const N = N1.clone().multiplyScalar(Math.cos(theta)).addScaledVector(N2, Math.sin(theta));
        return this.exp(F, N, r);
      },
    };
  }

  axisRotation(angle: number): Matrix4 {
    return givens4(1, 2, angle); // spatial rotation in (x, y)
  }

  toCylindrical(p: Vector4): { r: number; theta: number; h: number } {
    return { r: Math.hypot(p.y, p.z), theta: Math.atan2(p.z, p.y), h: p.x };
  }

  circumRadius(r: number): number {
    return r;
  }

  axialStretch(_r: number): number {
    return 1;
  }

  radiusForCircum(b: number): number {
    return b;
  }
}
