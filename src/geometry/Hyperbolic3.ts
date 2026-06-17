import { Vector4, Matrix4 } from 'three';
import { mink4, boost4 } from '../math/minkowski4';
import { tangentSpanFromQuadric } from './tangents';
import { givens4 } from '../math/rotation';
import type { Symmetric, RevolutionMetric, Cylindrical } from './capabilities';
import type { Geometry } from './types';

/**
 * Hyperbolic 3-space H³(k), k < 0. The 3D analogue of Hyperbolic2: the upper
 * sheet of the hyperboloid ⟨x, x⟩ = 1/k in Minkowski R^4 (signature -,+,+,+),
 * a point being a Vector4 (t, x, y, z) with t timelike. Isometries are Lorentz
 * boosts in O(3,1). Identical formulas to Hyperbolic2 over the 4D form.
 */
export class Hyperbolic3 implements Geometry<Vector4, Matrix4>, Symmetric<Vector4, Matrix4>, RevolutionMetric<Vector4, Matrix4> {
  readonly dim = 3;
  readonly kind = 'hyperbolic';
  readonly curvature: number;
  readonly rho: number;

  constructor(k = -1) {
    if (k >= 0) throw new Error(`Hyperbolic3 requires k < 0 (got ${k})`);
    this.curvature = k;
    this.rho = 1 / Math.sqrt(-k);
  }

  origin(): Vector4 {
    return new Vector4(this.rho, 0, 0, 0);
  }

  normalize(p: Vector4): Vector4 {
    const q = p.clone();
    const n = -mink4(q, q);
    if (n > 0) q.multiplyScalar(this.rho / Math.sqrt(n));
    if (q.x < 0) q.multiplyScalar(-1);
    return q;
  }

  distance(p: Vector4, q: Vector4): number {
    const c = -mink4(p, q) / (this.rho * this.rho);
    return this.rho * Math.acosh(Math.max(1, c));
  }

  metric(_p: Vector4, u: Vector4, v: Vector4): number {
    return mink4(u, v);
  }

  frameBasis(p: Vector4): Vector4[] {
    return tangentSpanFromQuadric(mink4, p);
  }

  exp(p: Vector4, v: Vector4, t = 1): Vector4 {
    const s2 = mink4(v, v);
    if (s2 <= 1e-18) return p.clone();
    const s = Math.sqrt(s2) * t;
    const u = v.clone().multiplyScalar(1 / Math.sqrt(s2));
    return p.clone().multiplyScalar(Math.cosh(s / this.rho)).addScaledVector(u, this.rho * Math.sinh(s / this.rho));
  }

  log(p: Vector4, q: Vector4): Vector4 {
    const d = this.distance(p, q);
    if (d < 1e-12) return new Vector4();
    const sh = this.rho * Math.sinh(d / this.rho);
    const ch = Math.cosh(d / this.rho);
    const u = q.clone().addScaledVector(p, -ch).multiplyScalar(1 / sh);
    return u.multiplyScalar(d);
  }

  geodesic(p: Vector4, q: Vector4): (t: number) => Vector4 {
    const v = this.log(p, q);
    return (t: number) => this.exp(p, v, t);
  }

  identity(): Matrix4 {
    return new Matrix4();
  }

  transvection(p: Vector4, v: Vector4, t = 1): Matrix4 {
    const s2 = mink4(v, v);
    if (s2 <= 1e-18) return new Matrix4();
    const u = v.clone().multiplyScalar(1 / Math.sqrt(s2));
    const phi = (Math.sqrt(s2) * t) / this.rho;
    const e0 = p.clone().multiplyScalar(1 / this.rho);
    return boost4(e0, u, phi);
  }

  originMap(p: Vector4): Matrix4 {
    const o = this.origin();
    return this.transvection(o, this.log(o, p), 1);
  }

  // Revolvable: revolve about the geodesic axis (t-axis through the origin).
  cylindrical(): Cylindrical<Vector4> {
    const O = new Vector4(this.rho, 0, 0, 0);
    const T = new Vector4(0, 1, 0, 0);
    const N1 = new Vector4(0, 0, 1, 0);
    const N2 = new Vector4(0, 0, 0, 1);
    return {
      point: (r, theta, h) => {
        const F = this.exp(O, T, h);
        const N = N1.clone().multiplyScalar(Math.cos(theta)).addScaledVector(N2, Math.sin(theta));
        return this.exp(F, N, r);
      },
    };
  }

  axisRotation(angle: number): Matrix4 {
    return givens4(2, 3, angle);
  }

  // RevolutionMetric: ds²_cyl = dr² + (ρ sinh(r/ρ))² dθ² + (cosh(r/ρ))² dh².
  circumRadius(r: number): number {
    return this.rho * Math.sinh(r / this.rho);
  }

  axialStretch(r: number): number {
    return Math.cosh(r / this.rho);
  }

  radiusForCircum(b: number): number {
    return this.rho * Math.asinh(b / this.rho);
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
}
