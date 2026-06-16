import { Vector3, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import type { Point } from '../../geometry/types';
import { Hyperbolic2 } from '../../geometry/Hyperbolic2';

/**
 * The Beltrami–Klein disk model of H²(k).
 *
 * Central (gnomonic) projection of the hyperboloid onto the open unit disk:
 * geodesics become straight chords. It is NON-conformal, so a round intrinsic
 * disk renders as an ellipse — `jacobianAt` returns the full anisotropic map
 * g^(-1/2), while `scaleAt` exposes only the (tangential) isotropic proxy used
 * for tube widths.
 *
 * Beltrami–Klein metric (curvature -1): g = I/(1-s) + u·uᵀ/(1-s)², with s = |u|².
 * Eigenvalues along/across the radius are 1/(1-s)² and 1/(1-s), so the render-
 * per-intrinsic scales are (1-s) radially and √(1-s) tangentially (times 1/ρ
 * for curvature k = -1/ρ²).
 */
export class KleinDisk implements Model<Vector3> {
  readonly name = 'Klein disk';
  readonly renderDim = 2;
  readonly domain: Domain = { kind: 'disk', radius: 1 };
  readonly geometry: Hyperbolic2;

  constructor(geometry: Hyperbolic2) {
    this.geometry = geometry;
  }

  project(p: Point): Vector3 {
    // p = (t, x, y); central projection divides spatial coords by the timelike t.
    return new Vector3(p.y / p.x, p.z / p.x, 0);
  }

  unproject(x: Vector3): Point {
    const rho = this.geometry.rho;
    const s = x.x * x.x + x.y * x.y;
    const lambda = rho / Math.sqrt(1 - s);
    return new Vector3(lambda, lambda * x.x, lambda * x.y);
  }

  scaleAt(p: Point): number {
    const d = this.project(p);
    const s = d.x * d.x + d.y * d.y;
    return Math.sqrt(Math.max(0, 1 - s)) / this.geometry.rho; // tangential proxy
  }

  jacobianAt(p: Point): Matrix3 {
    const rho = this.geometry.rho;
    const d = this.project(p);
    const s = d.x * d.x + d.y * d.y;
    const tang = Math.sqrt(Math.max(0, 1 - s)) / rho;

    if (s < 1e-9) return new Matrix3().multiplyScalar(1 / rho); // isotropic at center

    const rad = (1 - s) / rho;
    const ux = d.x / Math.sqrt(s);
    const uy = d.y / Math.sqrt(s);
    // rad·(u uᵀ) + tang·(I - u uᵀ) on the 2D block; z uses the tangential scale.
    const m00 = rad * ux * ux + tang * (1 - ux * ux);
    const m11 = rad * uy * uy + tang * (1 - uy * uy);
    const m01 = (rad - tang) * ux * uy;
    return new Matrix3().set(
      m00, m01, 0,
      m01, m11, 0,
      0, 0, tang,
    );
  }
}
