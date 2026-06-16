import { Vector3, Matrix3 } from 'three';
import type { Geometry, Point, Tangent, Isometry } from './types';

/** In-plane rotation by `theta` in the orthonormal Euclidean plane (e0, e1). */
function planeRotation(e0: Vector3, e1: Vector3, theta: number): Matrix3 {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const map = (w: Vector3): Vector3 => {
    const a = e0.dot(w);
    const b = e1.dot(w);
    const rest = w.clone().addScaledVector(e0, -a).addScaledVector(e1, -b);
    return rest.addScaledVector(e0, a * c - b * s).addScaledVector(e1, a * s + b * c);
  };
  const c0 = map(new Vector3(1, 0, 0));
  const c1 = map(new Vector3(0, 1, 0));
  const c2 = map(new Vector3(0, 0, 1));
  return new Matrix3().set(
    c0.x, c1.x, c2.x,
    c0.y, c1.y, c2.y,
    c0.z, c1.z, c2.z,
  );
}

/**
 * The round 2-sphere S²(k) of constant curvature k > 0.
 *
 * Canonical model: the sphere of radius ρ = 1/√k in Euclidean R³ (a point is a
 * Vector3 with |p| = ρ). This is the same "vector on a quadric" representation
 * as Hyperbolic2 with the Euclidean form instead of the Minkowski one — the
 * formulas are identical with cosh/sinh replaced by cos/sin. Isometries are
 * rotations SO(3).
 */
export class Spherical2 implements Geometry {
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

  exp(p: Point, v: Tangent, t = 1): Point {
    const s2 = v.lengthSq();
    if (s2 <= 1e-18) return p.clone();
    const s = Math.sqrt(s2) * t;
    const u = v.clone().multiplyScalar(1 / Math.sqrt(s2));
    return p.clone().multiplyScalar(Math.cos(s / this.rho)).addScaledVector(u, this.rho * Math.sin(s / this.rho));
  }

  log(p: Point, q: Point): Tangent {
    const d = this.distance(p, q);
    if (d < 1e-12) return new Vector3();
    const sn = this.rho * Math.sin(d / this.rho);
    const u = q.clone().addScaledVector(p, -Math.cos(d / this.rho)).multiplyScalar(1 / sn);
    return u.multiplyScalar(d);
  }

  geodesic(p: Point, q: Point): (t: number) => Point {
    const v = this.log(p, q);
    return (t: number) => this.exp(p, v, t);
  }

  identity(): Isometry {
    return new Matrix3();
  }

  translation(p: Point, v: Tangent, t = 1): Isometry {
    const s2 = v.lengthSq();
    if (s2 <= 1e-18) return new Matrix3();
    const u = v.clone().multiplyScalar(1 / Math.sqrt(s2));
    const theta = (Math.sqrt(s2) * t) / this.rho;
    const e0 = p.clone().multiplyScalar(1 / this.rho);
    return planeRotation(e0, u, theta);
  }

  apply(g: Isometry, p: Point): Point {
    return p.clone().applyMatrix3(g);
  }

  compose(g: Isometry, h: Isometry): Isometry {
    return g.clone().multiply(h);
  }
}
