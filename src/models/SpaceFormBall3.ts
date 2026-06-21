import { Vector3, Vector4, Matrix3 } from 'three';
import type { Model, Domain } from './types';
import { SpaceForm3 } from '../geometry/SpaceForm3';

/**
 * The unified conformal ball model of `SpaceForm3(k)`, for any real `k` — the 3D
 * twin of `SpaceFormDisk`. One projection, no explicit `k`:
 *
 *   y = 2·p⃗ / (1 + p₀)
 *
 * gives the Poincaré ball for k < 0 (boundary radius 2/√|k|), the stereographic
 * 3-sphere for k > 0 (all of R³, the antipode at infinity), and identity-scale
 * Euclidean space for k = 0. Conformal, so `scaleAt = 1 + (k/4)|y|²`.
 */
export class SpaceFormBall3 implements Model<Vector4> {
  readonly name = 'conformal ball';
  readonly renderDim = 3;
  readonly domain: Domain;
  readonly geometry: SpaceForm3;
  private readonly k: number;

  constructor(geometry: SpaceForm3) {
    this.geometry = geometry;
    this.k = geometry.curvature;
    this.domain = this.k < 0 ? { kind: 'sphere', radius: 2 / Math.sqrt(-this.k) } : { kind: 'plane' };
  }

  project(p: Vector4): Vector3 {
    const d = 1 + p.x; // 1 + p₀
    return new Vector3((2 * p.y) / d, (2 * p.z) / d, (2 * p.w) / d);
  }

  unproject(y: Vector3): Vector4 {
    const rho2 = y.x * y.x + y.y * y.y + y.z * y.z;
    const denom = 4 + this.k * rho2;
    return new Vector4((4 - this.k * rho2) / denom, (4 * y.x) / denom, (4 * y.y) / denom, (4 * y.z) / denom);
  }

  scaleAt(p: Vector4): number {
    const y = this.project(p);
    return 1 + (this.k / 4) * (y.x * y.x + y.y * y.y + y.z * y.z);
  }

  jacobianAt(p: Vector4): Matrix3 {
    return new Matrix3().multiplyScalar(this.scaleAt(p));
  }
}
