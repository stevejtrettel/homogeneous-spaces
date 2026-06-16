import { Vector3, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import type { Point } from '../../geometry/types';
import { Hyperbolic2 } from '../../geometry/Hyperbolic2';

/**
 * The upper-half-plane model of H²(k): { (X, Y) : Y > 0 }.
 *
 * Implemented as the Cayley transform of the Poincaré disk, so it stays
 * conformal. Geodesics are vertical rays and semicircles centered on the real
 * axis. The metric is ds² = ρ²(dX² + dY²)/Y², hence render-per-intrinsic length
 * is Y/ρ — points high up are large, points near the real axis are tiny.
 */
export class UpperHalfPlane implements Model<Vector3> {
  readonly name = 'Upper half-plane';
  readonly renderDim = 2;
  readonly domain: Domain = { kind: 'halfplane' };
  readonly geometry: Hyperbolic2;

  constructor(geometry: Hyperbolic2) {
    this.geometry = geometry;
  }

  /** Canonical point → Poincaré disk coords (u, v). */
  private toDisk(p: Point): { u: number; v: number } {
    const d = this.geometry.rho + p.x;
    return { u: p.y / d, v: p.z / d };
  }

  project(p: Point): Vector3 {
    const { u, v } = this.toDisk(p);
    // Cayley transform ζ = i(1 - w)/(1 + w), w = u + iv (disk → upper half-plane).
    const denom = (1 + u) * (1 + u) + v * v;
    const X = (2 * v) / denom;
    const Y = (1 - u * u - v * v) / denom;
    return new Vector3(X, Y, 0);
  }

  unproject(x: Vector3): Point {
    const X = x.x;
    const Y = x.y;
    // Inverse Cayley w = (i - ζ)/(i + ζ), ζ = X + iY.
    const e = X * X + (1 + Y) * (1 + Y);
    const u = (1 - X * X - Y * Y) / e;
    const v = (2 * X) / e;
    // disk (u, v) → canonical hyperboloid point.
    const rho = this.geometry.rho;
    const s = u * u + v * v;
    const denom = 1 - s;
    const t = (1 + s) / denom;
    return new Vector3(t * rho, (2 * u * rho) / denom, (2 * v * rho) / denom);
  }

  scaleAt(p: Point): number {
    return this.project(p).y / this.geometry.rho;
  }

  jacobianAt(p: Point): Matrix3 {
    return new Matrix3().multiplyScalar(this.scaleAt(p)); // conformal: isotropic
  }
}
