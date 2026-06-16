import { Vector3, Vector4, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import { Hyperbolic3 } from '../../geometry/Hyperbolic3';

const SOUTH = new Vector3(0, 0, -1);

/**
 * Sphere inversion centered at the ball's south pole (radius √2). It is an
 * involution that swaps the Poincaré ball with the upper half-space {Z > 0},
 * sending the south pole to infinity.
 */
function invert(v: Vector3): Vector3 {
  const d = v.clone().sub(SOUTH);
  const k = 2 / d.lengthSq();
  return SOUTH.clone().addScaledVector(d, k);
}

/**
 * The upper-half-space model of H³(k): { (X, Y, Z) : Z > 0 }, obtained as the
 * inversion of the Poincaré ball. Conformal; geodesics are vertical rays and
 * semicircles meeting the boundary plane Z = 0 orthogonally. Metric
 * ds² = ρ²|dX|²/Z², so the conformal factor is Z/ρ.
 */
export class UpperHalfSpace implements Model<Vector4> {
  readonly name = 'Upper half-space';
  readonly renderDim = 3;
  readonly domain: Domain = { kind: 'plane' };
  readonly geometry: Hyperbolic3;

  constructor(geometry: Hyperbolic3) {
    this.geometry = geometry;
  }

  /** Canonical hyperboloid point → Poincaré ball coordinates. */
  private toBall(p: Vector4): Vector3 {
    const d = this.geometry.rho + p.x;
    return new Vector3(p.y / d, p.z / d, p.w / d);
  }

  project(p: Vector4): Vector3 {
    return invert(this.toBall(p));
  }

  unproject(x: Vector3): Vector4 {
    const b = invert(x); // involution: half-space → ball
    const rho = this.geometry.rho;
    const s = b.lengthSq();
    const denom = 1 - s;
    const t = (1 + s) / denom;
    return new Vector4(t * rho, (2 * b.x * rho) / denom, (2 * b.y * rho) / denom, (2 * b.z * rho) / denom);
  }

  scaleAt(p: Vector4): number {
    return this.project(p).z / this.geometry.rho;
  }

  jacobianAt(p: Vector4): Matrix3 {
    return new Matrix3().multiplyScalar(this.scaleAt(p));
  }
}
