import { Vector3, Vector4, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import { Hyperbolic3 } from '../../geometry/Hyperbolic3';

/**
 * The Poincaré ball model of H³(k): stereographic projection of the hyperboloid
 * onto the open unit ball in R³ (the 3D analogue of the Poincaré disk).
 * Conformal, geodesics are circular arcs meeting the boundary sphere at right
 * angles; the conformal factor is (1 - r²)/(2ρ) with r the render radius.
 */
export class PoincareBall implements Model<Vector4> {
  readonly name = 'Poincaré ball';
  readonly renderDim = 3;
  readonly domain: Domain = { kind: 'sphere', radius: 1 };
  readonly geometry: Hyperbolic3;

  constructor(geometry: Hyperbolic3) {
    this.geometry = geometry;
  }

  project(p: Vector4): Vector3 {
    // p = (t, x, y, z); project the spatial part from (-ρ, 0, 0, 0).
    const d = this.geometry.rho + p.x;
    return new Vector3(p.y / d, p.z / d, p.w / d);
  }

  unproject(x: Vector3): Vector4 {
    const rho = this.geometry.rho;
    const s = x.lengthSq();
    const denom = 1 - s;
    const t = (1 + s) / denom;
    return new Vector4(t * rho, (2 * x.x * rho) / denom, (2 * x.y * rho) / denom, (2 * x.z * rho) / denom);
  }

  scaleAt(p: Vector4): number {
    const r2 = this.project(p).lengthSq();
    return (1 - r2) / (2 * this.geometry.rho);
  }

  jacobianAt(p: Vector4): Matrix3 {
    return new Matrix3().multiplyScalar(this.scaleAt(p));
  }
}
