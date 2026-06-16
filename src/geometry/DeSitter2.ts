import { Vector3, Matrix3 } from 'three';
import { mink } from '../math/minkowski';
import { expQuadric, logQuadric, nullBasisQuadric, transvection } from '../math/lorentzQuadric';
import type { Geometry } from './types';
import type { Lorentzian } from './lorentzian';

/**
 * de Sitter space dS₂: the Lorentzian space of constant positive curvature
 * k = 1/ρ². It is the one-sheeted hyperboloid ⟨x,x⟩ = +ρ² in Minkowski R^{2,1}
 * (the same ambient form as hyperbolic space, but the other sign of the
 * quadric). Spacelike geodesics are closed (trig); timelike ones are open
 * (hyperbolic); null ones are straight lines. Isometries are O(2,1).
 */
export class DeSitter2 implements Geometry<Vector3, Matrix3>, Lorentzian<Vector3> {
  readonly dim = 2;
  readonly kind = 'desitter';
  readonly curvature: number;
  readonly rho: number;

  constructor(k = 1) {
    if (k <= 0) throw new Error(`DeSitter2 requires k > 0 (got ${k})`);
    this.curvature = k;
    this.rho = 1 / Math.sqrt(k);
  }

  origin(): Vector3 {
    return new Vector3(0, this.rho, 0); // conformal τ = 0, θ = 0
  }

  normalize(p: Vector3): Vector3 {
    const n = mink(p, p);
    return n > 0 ? p.clone().multiplyScalar(this.rho / Math.sqrt(n)) : p.clone();
  }

  /** Proper separation magnitude. */
  distance(p: Vector3, q: Vector3): number {
    const a = mink(p, q) / (this.rho * this.rho);
    return Math.abs(a) <= 1 ? this.rho * Math.acos(a) : this.rho * Math.acosh(Math.abs(a));
  }

  exp(p: Vector3, v: Vector3, t = 1): Vector3 {
    return expQuadric(mink, 1, this.rho, p, v, t);
  }

  log(p: Vector3, q: Vector3): Vector3 {
    return logQuadric(mink, 1, this.rho, p, q);
  }

  geodesic(p: Vector3, q: Vector3): (t: number) => Vector3 {
    const v = this.log(p, q);
    return (t: number) => this.exp(p, v, t);
  }

  nullBasis(p: Vector3): [Vector3, Vector3] {
    return nullBasisQuadric(mink, p);
  }

  identity(): Matrix3 {
    return new Matrix3();
  }

  translation(p: Vector3, v: Vector3, t = 1): Matrix3 {
    return transvection(mink, this.rho, p, v, t);
  }

  apply(g: Matrix3, p: Vector3): Vector3 {
    return p.clone().applyMatrix3(g);
  }

  compose(g: Matrix3, h: Matrix3): Matrix3 {
    return g.clone().multiply(h);
  }
}
