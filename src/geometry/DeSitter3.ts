import { Vector4, Matrix4 } from 'three';
import { mink4 } from '../math/minkowski4';
import { expQuadric4, logQuadric4, transvection4 } from '../math/lorentzQuadric4';
import { tangentSpanFromQuadric } from './tangents';
import { nullFrameFromMetric } from './frames';
import { givens4 } from '../math/rotation';
import type { Symmetric, RevolutionMetric, Cylindrical } from './capabilities';
import type { Geometry } from './types';
import type { Lorentzian } from './lorentzian';

/**
 * de Sitter space dS₃: 3D Lorentzian spacetime of constant positive curvature
 * k = 1/ρ² — the one-sheeted hyperboloid ⟨x,x⟩ = +ρ² in Minkowski R^{3,1}
 * (signature −,+,+,+). The 3D analogue of dS₂; isometries are O(3,1). A point's
 * light cone is a double cone.
 */
export class DeSitter3
  implements Geometry<Vector4, Matrix4>, Lorentzian<Vector4>, Symmetric<Vector4, Matrix4>, RevolutionMetric<Vector4, Matrix4>
{
  readonly dim = 3;
  readonly kind = 'desitter';
  readonly curvature: number;
  readonly rho: number;

  constructor(k = 1) {
    if (k <= 0) throw new Error(`DeSitter3 requires k > 0 (got ${k})`);
    this.curvature = k;
    this.rho = 1 / Math.sqrt(k);
  }

  origin(): Vector4 {
    return new Vector4(0, this.rho, 0, 0);
  }

  normalize(p: Vector4): Vector4 {
    const n = mink4(p, p);
    return n > 0 ? p.clone().multiplyScalar(this.rho / Math.sqrt(n)) : p.clone();
  }

  distance(p: Vector4, q: Vector4): number {
    const a = mink4(p, q) / (this.rho * this.rho);
    return Math.abs(a) <= 1 ? this.rho * Math.acos(a) : this.rho * Math.acosh(Math.abs(a));
  }

  metric(_p: Vector4, u: Vector4, v: Vector4): number {
    return mink4(u, v);
  }

  frameBasis(p: Vector4): Vector4[] {
    return tangentSpanFromQuadric(mink4, p);
  }

  exp(p: Vector4, v: Vector4, t = 1): Vector4 {
    return expQuadric4(mink4, 1, this.rho, p, v, t);
  }

  log(p: Vector4, q: Vector4): Vector4 {
    return logQuadric4(mink4, 1, this.rho, p, q);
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
    return transvection4(mink4, this.rho, p, v, t);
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

  // Revolution about a TIMELIKE geodesic axis: spatial sections are 2-spheres, so
  // W = ρ sin(r/ρ) caps at the equator (W_max = ρ). ds²_cyl = dr² + W²dθ² − V²dh²
  // with V = cos(r/ρ) → 0 at the cosmological horizon (axisSign inferred −1).
  cylindrical(): Cylindrical<Vector4> {
    const O = new Vector4(0, this.rho, 0, 0);
    const T = new Vector4(1, 0, 0, 0); // timelike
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
    // spatial part (x2,x3) = ρ sin(r/ρ) (cosθ, sinθ); axis part (x0,x1) with tanh(h/ρ)=x0/x1.
    const sp = Math.hypot(p.z, p.w);
    const theta = Math.atan2(p.w, p.z);
    const r = rho * Math.asin(Math.min(1, sp / rho));
    const ratio = Math.max(-1 + 1e-12, Math.min(1 - 1e-12, p.x / p.y));
    return { r, theta, h: rho * Math.atanh(ratio) };
  }

  /**
   * Global ("closed") slicing coordinates (τ, ψ, θ) → ambient ℝ^{1,3}. The τ=const
   * slices are round 2-spheres of radius ρ cosh τ (the de Sitter "bounce of spheres"),
   * so the induced metric is ds² = −ρ²dτ² + ρ²cosh²τ (dψ² + sin²ψ dθ²). This is the
   * horizon-regular chart the global-cylinder display (`DeSitterGlobalCylinder`)
   * renders as (orbit radius s = ρ cosh τ sin ψ, global time τ); the cosmological
   * horizon s=ρ is the polar cap ψ = arccos(tanh τ). See
   * desitter-pseudosphere-embedding.md §5.3.
   */
  closedSlicing(tau: number, psi: number, theta: number): Vector4 {
    const c = this.rho * Math.cosh(tau);
    return new Vector4(this.rho * Math.sinh(tau), c * Math.cos(psi), c * Math.sin(psi) * Math.cos(theta), c * Math.sin(psi) * Math.sin(theta));
  }

  /** Inverse of `closedSlicing` (ψ ∈ [0,π] is the polar angle from the +x₁ pole = the axis). */
  toClosedSlicing(p: Vector4): { tau: number; psi: number; theta: number } {
    const rs = Math.hypot(p.y, p.z, p.w); // = ρ cosh τ = √(x₁²+x₂²+x₃²)
    return {
      tau: Math.asinh(p.x / this.rho),
      psi: Math.acos(Math.max(-1, Math.min(1, p.y / rs))),
      theta: Math.atan2(p.w, p.z),
    };
  }

  circumRadius(r: number): number {
    return this.rho * Math.sin(r / this.rho);
  }

  axialStretch(r: number): number {
    return Math.cos(r / this.rho);
  }

  radiusForCircum(b: number): number {
    return this.rho * Math.asin(b / this.rho); // NaN if b > ρ (no room past the equator)
  }
}
