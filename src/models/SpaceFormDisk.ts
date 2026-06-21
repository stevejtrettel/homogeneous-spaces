import { Vector3, Matrix3 } from 'three';
import type { Model, Domain } from './types';
import type { Point } from '../geometry/types';
import { SpaceForm2 } from '../geometry/SpaceForm2';

/**
 * The unified conformal disk model of `SpaceForm2(k)`, for any real `k`.
 *
 * One projection, with no explicit `k` in it:
 *
 *   y = 2·p⃗ / (1 + p₀)        (stereographic from the antipode of the origin)
 *
 * gives the Poincaré disk for k < 0 (boundary radius 2/√|k|), the stereographic
 * sphere for k > 0 (all of ℝ², the antipode at infinity), and the identity-scale
 * Euclidean plane for k = 0 — a single chart that morphs continuously with the
 * curvature. It generalizes the existing PoincareDisk / stereographic models.
 *
 * It is conformal, so the metric distortion is the single scalar
 * `scaleAt = 1 + (k/4)|y|²` (render length per unit intrinsic length); the origin
 * always renders at natural scale (scaleAt = 1).
 */
export class SpaceFormDisk implements Model<Vector3> {
  readonly name = 'conformal disk';
  readonly renderDim = 2;
  readonly domain: Domain;
  readonly geometry: SpaceForm2;
  private readonly k: number;

  constructor(geometry: SpaceForm2) {
    this.geometry = geometry;
    this.k = geometry.curvature;
    this.domain = this.k < 0 ? { kind: 'disk', radius: 2 / Math.sqrt(-this.k) } : { kind: 'plane' };
  }

  project(p: Point): Vector3 {
    const d = 1 + p.x; // 1 + p₀
    return new Vector3((2 * p.y) / d, (2 * p.z) / d, 0);
  }

  unproject(y: Vector3): Point {
    const rho2 = y.x * y.x + y.y * y.y;
    const denom = 4 + this.k * rho2;
    return new Vector3((4 - this.k * rho2) / denom, (4 * y.x) / denom, (4 * y.y) / denom);
  }

  scaleAt(p: Point): number {
    const y = this.project(p);
    return 1 + (this.k / 4) * (y.x * y.x + y.y * y.y);
  }

  jacobianAt(p: Point): Matrix3 {
    return new Matrix3().multiplyScalar(this.scaleAt(p));
  }
}
