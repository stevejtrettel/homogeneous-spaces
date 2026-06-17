import { Vector3, Matrix3 } from 'three';
import { mink2 } from '../math/minkowski';
import { expQuadric, logQuadric, transvection } from '../math/lorentzQuadric';
import { tangentSpanFromQuadric } from './tangents';
import { nullFrameFromMetric } from './frames';
import type { Symmetric } from './capabilities';
import type { Geometry } from './types';
import type { Lorentzian } from './lorentzian';

/**
 * anti-de Sitter space AdS₂: the Lorentzian space of constant negative curvature
 * k = −1/ρ². It is the quadric ⟨x,x⟩ = −ρ² in the form of signature (−,−,+)
 * (two timelike ambient directions). Timelike geodesics are closed (trig — the
 * closed timelike curves of global AdS, which one unwraps to the universal
 * cover); spacelike geodesics are open (hyperbolic); null ones are straight.
 */
export class AntiDeSitter2 implements Geometry<Vector3, Matrix3>, Lorentzian<Vector3>, Symmetric<Vector3, Matrix3> {
  readonly dim = 2;
  readonly kind = 'antidesitter';
  readonly curvature: number;
  readonly rho: number;

  constructor(k = -1) {
    if (k >= 0) throw new Error(`AntiDeSitter2 requires k < 0 (got ${k})`);
    this.curvature = k;
    this.rho = 1 / Math.sqrt(-k);
  }

  origin(): Vector3 {
    return new Vector3(this.rho, 0, 0); // conformal σ = 0, t = 0
  }

  normalize(p: Vector3): Vector3 {
    const n = -mink2(p, p);
    return n > 0 ? p.clone().multiplyScalar(this.rho / Math.sqrt(n)) : p.clone();
  }

  /** Proper separation magnitude. */
  distance(p: Vector3, q: Vector3): number {
    const a = mink2(p, q) / (-this.rho * this.rho);
    return Math.abs(a) <= 1 ? this.rho * Math.acos(a) : this.rho * Math.acosh(Math.abs(a));
  }

  /** Signed squared interval ⟨log,log⟩ (>0 spacelike, <0 timelike, 0 null). */
  intervalSq(p: Vector3, q: Vector3): number {
    const v = this.log(p, q);
    return mink2(v, v);
  }

  metric(_p: Vector3, u: Vector3, v: Vector3): number {
    return mink2(u, v);
  }

  frameBasis(p: Vector3): Vector3[] {
    return tangentSpanFromQuadric(mink2, p);
  }

  exp(p: Vector3, v: Vector3, t = 1): Vector3 {
    return expQuadric(mink2, -1, this.rho, p, v, t);
  }

  log(p: Vector3, q: Vector3): Vector3 {
    return logQuadric(mink2, -1, this.rho, p, q);
  }

  geodesic(p: Vector3, q: Vector3): (t: number) => Vector3 {
    const v = this.log(p, q);
    return (t: number) => this.exp(p, v, t);
  }

  nullFrame(p: Vector3): { timelike: Vector3; spacelike: Vector3[] } {
    return nullFrameFromMetric(this, p);
  }

  identity(): Matrix3 {
    return new Matrix3();
  }

  transvection(p: Vector3, v: Vector3, t = 1): Matrix3 {
    return transvection(mink2, this.rho, p, v, t);
  }

  originMap(p: Vector3): Matrix3 {
    const o = this.origin();
    return this.transvection(o, this.log(o, p), 1);
  }

  apply(g: Matrix3, p: Vector3): Vector3 {
    return p.clone().applyMatrix3(g);
  }

  compose(g: Matrix3, h: Matrix3): Matrix3 {
    return g.clone().multiply(h);
  }

  inverse(g: Matrix3): Matrix3 {
    return g.clone().invert();
  }
}
