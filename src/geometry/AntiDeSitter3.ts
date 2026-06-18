import { Vector4, Matrix4 } from 'three';
import { mink2_4 } from '../math/minkowski4';
import { expQuadric4, logQuadric4, transvection4 } from '../math/lorentzQuadric4';
import { tangentSpanFromQuadric } from './tangents';
import { nullFrameFromMetric } from './frames';
import { givens4 } from '../math/rotation';
import type { Symmetric, RevolutionMetric, Cylindrical } from './capabilities';
import type { Geometry } from './types';
import type { Lorentzian } from './lorentzian';

/**
 * anti-de Sitter space AdS₃: 3D Lorentzian spacetime of constant negative
 * curvature k = −1/ρ² — the quadric ⟨x,x⟩ = −ρ² in the form of signature
 * (−,−,+,+) (two timelike ambient directions). The 3D analogue of AdS₂; the
 * arena of AdS₃/CFT₂. A point's light cone is a double cone.
 */
export class AntiDeSitter3
  implements Geometry<Vector4, Matrix4>, Lorentzian<Vector4>, Symmetric<Vector4, Matrix4>, RevolutionMetric<Vector4, Matrix4>
{
  readonly dim = 3;
  readonly kind = 'antidesitter';
  readonly curvature: number;
  readonly rho: number;

  constructor(k = -1) {
    if (k >= 0) throw new Error(`AntiDeSitter3 requires k < 0 (got ${k})`);
    this.curvature = k;
    this.rho = 1 / Math.sqrt(-k);
  }

  origin(): Vector4 {
    return new Vector4(this.rho, 0, 0, 0);
  }

  normalize(p: Vector4): Vector4 {
    const n = -mink2_4(p, p);
    return n > 0 ? p.clone().multiplyScalar(this.rho / Math.sqrt(n)) : p.clone();
  }

  distance(p: Vector4, q: Vector4): number {
    const a = mink2_4(p, q) / (-this.rho * this.rho);
    return Math.abs(a) <= 1 ? this.rho * Math.acos(a) : this.rho * Math.acosh(Math.abs(a));
  }

  metric(_p: Vector4, u: Vector4, v: Vector4): number {
    return mink2_4(u, v);
  }

  frameBasis(p: Vector4): Vector4[] {
    return tangentSpanFromQuadric(mink2_4, p);
  }

  exp(p: Vector4, v: Vector4, t = 1): Vector4 {
    return expQuadric4(mink2_4, -1, this.rho, p, v, t);
  }

  log(p: Vector4, q: Vector4): Vector4 {
    return logQuadric4(mink2_4, -1, this.rho, p, q);
  }

  geodesic(p: Vector4, q: Vector4): (t: number) => Vector4 {
    const v = this.log(p, q);
    return (t: number) => this.exp(p, v, t);
  }

  nullFrame(p: Vector4): { timelike: Vector4; spacelike: Vector4[] } {
    return nullFrameFromMetric(this, p);
  }

  identity(): Matrix4 {
    return new Matrix4();
  }

  transvection(p: Vector4, v: Vector4, t = 1): Matrix4 {
    return transvection4(mink2_4, this.rho, p, v, t);
  }

  originMap(p: Vector4): Matrix4 {
    const o = this.origin();
    return this.transvection(o, this.log(o, p), 1);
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

  // Revolution about a TIMELIKE geodesic axis (x1): spatial sections are
  // hyperbolic, so W = ρ sinh(r/ρ) is unbounded. ds²_cyl = dr² + W²dθ² − V²dh²
  // with V = cosh(r/ρ) (axisSign inferred −1). A K=−1 surface fits only when AdS
  // is gentler than it (ρ > 1).
  cylindrical(): Cylindrical<Vector4> {
    const O = new Vector4(this.rho, 0, 0, 0);
    const T = new Vector4(0, 1, 0, 0); // timelike (x1)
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
    return givens4(2, 3, angle); // spatial rotation
  }

  toCylindrical(p: Vector4): { r: number; theta: number; h: number } {
    const rho = this.rho;
    // spatial part (x2,x3) = ρ sinh(r/ρ)(cosθ,sinθ); axis part (x0,x1) = cosh·ρ(cos(h/ρ),sin(h/ρ)).
    const sp = Math.hypot(p.z, p.w);
    return { r: rho * Math.asinh(sp / rho), theta: Math.atan2(p.w, p.z), h: rho * Math.atan2(p.y, p.x) };
  }

  circumRadius(r: number): number {
    return this.rho * Math.sinh(r / this.rho);
  }

  axialStretch(r: number): number {
    return Math.cosh(r / this.rho);
  }

  radiusForCircum(b: number): number {
    return this.rho * Math.asinh(b / this.rho);
  }
}
