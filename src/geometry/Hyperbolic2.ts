import { Vector3, Matrix3 } from 'three';
import { mink, boost } from '../math/minkowski';
import { tangentSpanFromQuadric } from './tangents';
import { givens3 } from '../math/rotation';
import type { Symmetric, PolarBase } from './capabilities';
import type { Geometry, Point, Tangent, Isometry } from './types';

/**
 * The hyperbolic plane H²(k) of constant curvature k < 0.
 *
 * Canonical model: the upper sheet of the hyperboloid ⟨x, x⟩ = 1/k in Minkowski
 * R^3 (signature -,+,+), where a point is a Vector3 (t, x, y) with t timelike.
 * The "radius" is ρ = 1/√(-k); the origin is (ρ, 0, 0). Isometries are Lorentz
 * boosts (O(2,1)), so animation is just matrix application.
 *
 * Formulas are written with ρ explicit so the k < 0 family is a single code
 * path (and matches the future unified ConstantCurvature(k)).
 */
export class Hyperbolic2 implements Geometry, Symmetric<Point, Isometry>, PolarBase<Point, Isometry> {
  readonly dim = 2;
  readonly kind = 'hyperbolic';
  readonly curvature: number;
  /** ρ = 1/√(-k): the hyperboloid radius. */
  readonly rho: number;

  constructor(k = -1) {
    if (k >= 0) throw new Error(`Hyperbolic2 requires k < 0 (got ${k})`);
    this.curvature = k;
    this.rho = 1 / Math.sqrt(-k);
  }

  origin(): Point {
    return new Vector3(this.rho, 0, 0);
  }

  normalize(p: Point): Point {
    // Rescale onto ⟨q, q⟩ = -ρ² and force the upper sheet (t > 0).
    const q = p.clone();
    const n = -mink(q, q);
    if (n > 0) q.multiplyScalar(this.rho / Math.sqrt(n));
    if (q.x < 0) q.multiplyScalar(-1);
    return q;
  }

  distance(p: Point, q: Point): number {
    const c = -mink(p, q) / (this.rho * this.rho);
    return this.rho * Math.acosh(Math.max(1, c));
  }

  metric(_p: Point, u: Tangent, v: Tangent): number {
    return mink(u, v);
  }

  frameBasis(p: Point): Tangent[] {
    return tangentSpanFromQuadric(mink, p);
  }

  exp(p: Point, v: Tangent, t = 1): Point {
    const s2 = mink(v, v); // v is spacelike, s2 > 0
    if (s2 <= 1e-18) return p.clone();
    const s = Math.sqrt(s2) * t; // arc length travelled
    const u = v.clone().multiplyScalar(1 / Math.sqrt(s2)); // unit spacelike
    const a = Math.cosh(s / this.rho);
    const b = this.rho * Math.sinh(s / this.rho);
    return p.clone().multiplyScalar(a).addScaledVector(u, b);
  }

  log(p: Point, q: Point): Tangent {
    const d = this.distance(p, q);
    if (d < 1e-12) return new Vector3();
    const sh = this.rho * Math.sinh(d / this.rho);
    const ch = Math.cosh(d / this.rho);
    // unit spacelike direction u = (q - ch·p) / (ρ·sinh)
    const u = q.clone().addScaledVector(p, -ch).multiplyScalar(1 / sh);
    return u.multiplyScalar(d); // ‖v‖ = d
  }

  geodesic(p: Point, q: Point): (t: number) => Point {
    const v = this.log(p, q);
    return (t: number) => this.exp(p, v, t);
  }

  identity(): Isometry {
    return new Matrix3();
  }

  transvection(p: Point, v: Tangent, t = 1): Isometry {
    const s2 = mink(v, v);
    if (s2 <= 1e-18) return new Matrix3();
    const u = v.clone().multiplyScalar(1 / Math.sqrt(s2));
    const phi = (Math.sqrt(s2) * t) / this.rho; // rapidity
    const e0 = p.clone().multiplyScalar(1 / this.rho); // unit timelike
    return boost(e0, u, phi);
  }

  originMap(p: Point): Isometry {
    const o = this.origin();
    return this.transvection(o, this.log(o, p), 1);
  }

  // PolarBase: revolution about the origin (used when this is a product base).
  polar(r: number, theta: number): Point {
    const dir = new Vector3(0, Math.cos(theta), Math.sin(theta));
    return this.exp(this.origin(), dir, r);
  }

  rotateAboutOrigin(angle: number): Isometry {
    return givens3(1, 2, angle);
  }

  // Circumradius of the base polar metric dr² + (ρ sinh(r/ρ))² dθ².
  circumRadius(r: number): number {
    return this.rho * Math.sinh(r / this.rho);
  }

  radiusForCircum(b: number): number {
    return this.rho * Math.asinh(b / this.rho);
  }

  apply(g: Isometry, p: Point): Point {
    return p.clone().applyMatrix3(g);
  }

  compose(g: Isometry, h: Isometry): Isometry {
    return g.clone().multiply(h);
  }

  inverse(g: Isometry): Isometry {
    return g.clone().invert();
  }
}
