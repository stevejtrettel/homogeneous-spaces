import { Vector3, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import type { Point } from '../../geometry/types';
import { Hyperbolic2 } from '../../geometry/Hyperbolic2';

/**
 * The Poincaré disk model of H²(k).
 *
 * Stereographic projection of the hyperboloid onto the open unit disk (radius 1
 * regardless of k). It is conformal, so `scaleAt` is a single scalar derived
 * from the disk metric ds² = (2ρ)²(dX² + dY²)/(1 - r²)²: render length per unit
 * intrinsic length is (1 - r²)/(2ρ). Points therefore shrink toward the
 * boundary, exactly as hyperbolic geometry demands.
 */
export class PoincareDisk implements Model<Vector3> {
  readonly name = 'Poincaré disk';
  readonly renderDim = 2;
  readonly domain: Domain = { kind: 'disk', radius: 1 };
  readonly geometry: Hyperbolic2;

  constructor(geometry: Hyperbolic2) {
    this.geometry = geometry;
  }

  project(p: Point): Vector3 {
    // p = (t, x, y) on the hyperboloid; project from (-ρ, 0, 0) onto z = 0.
    const d = this.geometry.rho + p.x;
    return new Vector3(p.y / d, p.z / d, 0);
  }

  unproject(x: Vector3): Point {
    const rho = this.geometry.rho;
    const s = x.x * x.x + x.y * x.y; // squared disk radius
    const denom = 1 - s;
    const t = (1 + s) / denom;
    const X = (2 * x.x) / denom;
    const Y = (2 * x.y) / denom;
    return new Vector3(t * rho, X * rho, Y * rho);
  }

  scaleAt(p: Point): number {
    const d = this.project(p);
    const r2 = d.x * d.x + d.y * d.y;
    return (1 - r2) / (2 * this.geometry.rho);
  }

  jacobianAt(p: Point): Matrix3 {
    return new Matrix3().multiplyScalar(this.scaleAt(p));
  }
}
