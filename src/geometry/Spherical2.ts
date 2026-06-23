import { Vector3, Matrix3 } from 'three';
import { expQuadric, logQuadric, transvection } from '../math/quadric';
import { tangentSpanFromQuadric } from './tangents';
import { givens3 } from '../math/rotation';
import type { Symmetric, PolarBase } from './capabilities';
import type { Geometry, Point, Tangent, Isometry } from './types';

/** The Euclidean ambient form: S²(k) is the quadric ⟨x,x⟩ = +ρ² in R³ (ε = +1). */
const dot = (a: Vector3, b: Vector3): number => a.dot(b);

/**
 * The round 2-sphere S²(k) of constant curvature k > 0.
 *
 * Canonical model: the sphere of radius ρ = 1/√k in Euclidean R³ (a point is a
 * Vector3 with |p| = ρ). This is the same "vector on a quadric" representation
 * as Hyperbolic2 with the Euclidean form instead of the Minkowski one — the
 * formulas are identical with cosh/sinh replaced by cos/sin. Isometries are
 * rotations SO(3).
 */
export class Spherical2 implements Geometry, Symmetric<Point, Isometry>, PolarBase<Point, Isometry> {
  readonly dim = 2;
  readonly kind = 'spherical';
  readonly curvature: number;
  /** ρ = 1/√k: the sphere radius. */
  readonly rho: number;

  constructor(k = 1) {
    if (k <= 0) throw new Error(`Spherical2 requires k > 0 (got ${k})`);
    this.curvature = k;
    this.rho = 1 / Math.sqrt(k);
  }

  origin(): Point {
    return new Vector3(0, 0, this.rho); // the north pole
  }

  normalize(p: Point): Point {
    return p.clone().setLength(this.rho);
  }

  distance(p: Point, q: Point): number {
    const c = p.dot(q) / (this.rho * this.rho);
    return this.rho * Math.acos(Math.min(1, Math.max(-1, c)));
  }

  metric(_p: Point, u: Tangent, v: Tangent): number {
    return u.dot(v);
  }

  frameBasis(p: Point): Tangent[] {
    return tangentSpanFromQuadric(dot, p);
  }

  exp(p: Point, v: Tangent, t = 1): Point {
    return expQuadric(dot, 1, this.rho, p, v, t);
  }

  log(p: Point, q: Point): Tangent {
    return logQuadric(dot, 1, this.rho, p, q);
  }

  geodesic(p: Point, q: Point): (t: number) => Point {
    const v = this.log(p, q);
    return (t: number) => this.exp(p, v, t);
  }

  identity(): Isometry {
    return new Matrix3();
  }

  transvection(p: Point, v: Tangent, t = 1): Isometry {
    return transvection(dot, this.rho, p, v, t);
  }

  originMap(p: Point): Isometry {
    const o = this.origin();
    return this.transvection(o, this.log(o, p), 1);
  }

  // PolarBase: revolution about the origin (used when this is a product base).
  polar(r: number, theta: number): Point {
    const dir = new Vector3(Math.cos(theta), Math.sin(theta), 0);
    return this.exp(this.origin(), dir, r);
  }

  rotateAboutOrigin(angle: number): Isometry {
    return givens3(0, 1, angle);
  }

  // Circumradius of the base polar metric dr² + (ρ sin(r/ρ))² dθ².
  circumRadius(r: number): number {
    return this.rho * Math.sin(r / this.rho);
  }

  radiusForCircum(b: number): number {
    return this.rho * Math.asin(b / this.rho); // NaN if |b| > ρ — not representable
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
