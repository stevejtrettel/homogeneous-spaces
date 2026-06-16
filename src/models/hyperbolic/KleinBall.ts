import { Vector3, Vector4, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import { Hyperbolic3 } from '../../geometry/Hyperbolic3';
import { radialAnisotropy } from '../../math/anisotropy';

/**
 * The Beltrami–Klein ball model of H³(k): central projection of the hyperboloid
 * onto the unit ball, so geodesics are straight chords. Non-conformal — a round
 * intrinsic ball renders as an ellipsoid flattened radially, captured by the
 * anisotropic `jacobianAt` (scales (1-s) radially, √(1-s) tangentially, /ρ).
 */
export class KleinBall implements Model<Vector4> {
  readonly name = 'Klein ball';
  readonly renderDim = 3;
  readonly domain: Domain = { kind: 'sphere', radius: 1 };
  readonly geometry: Hyperbolic3;

  constructor(geometry: Hyperbolic3) {
    this.geometry = geometry;
  }

  project(p: Vector4): Vector3 {
    return new Vector3(p.y / p.x, p.z / p.x, p.w / p.x);
  }

  unproject(x: Vector3): Vector4 {
    const rho = this.geometry.rho;
    const s = x.lengthSq();
    const lambda = rho / Math.sqrt(1 - s);
    return new Vector4(lambda, lambda * x.x, lambda * x.y, lambda * x.z);
  }

  scaleAt(p: Vector4): number {
    const s = this.project(p).lengthSq();
    return Math.sqrt(Math.max(0, 1 - s)) / this.geometry.rho; // tangential proxy
  }

  jacobianAt(p: Vector4): Matrix3 {
    const rho = this.geometry.rho;
    const d = this.project(p);
    const s = d.lengthSq();
    const rad = (1 - s) / rho;
    const tang = Math.sqrt(Math.max(0, 1 - s)) / rho;
    return radialAnisotropy(d, rad, tang);
  }
}
