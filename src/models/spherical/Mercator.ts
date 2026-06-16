import { Vector3, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import type { Point } from '../../geometry/types';
import { Spherical2 } from '../../geometry/Spherical2';

/**
 * The Mercator map of S²(k): longitude/latitude about the z-axis unrolled to a
 * conformal strip. X = ρ·lon, Y = ρ·ln(tan(π/4 + lat/2)). Conformal with factor
 * sec(lat) = cosh(Y/ρ): shapes near the poles render larger ("Greenland
 * effect"). Singular at the poles and seamed at longitude ±π — keep authored
 * scenes away from both.
 */
export class Mercator implements Model<Vector3> {
  readonly name = 'Mercator';
  readonly renderDim = 2;
  readonly domain: Domain = { kind: 'plane' };
  readonly geometry: Spherical2;

  constructor(geometry: Spherical2) {
    this.geometry = geometry;
  }

  project(p: Point): Vector3 {
    const rho = this.geometry.rho;
    const lon = Math.atan2(p.y, p.x);
    const lat = Math.asin(Math.min(1, Math.max(-1, p.z / rho)));
    const y = rho * Math.log(Math.tan(Math.PI / 4 + lat / 2));
    return new Vector3(rho * lon, y, 0);
  }

  unproject(x: Vector3): Point {
    const rho = this.geometry.rho;
    const lon = x.x / rho;
    const lat = 2 * Math.atan(Math.exp(x.y / rho)) - Math.PI / 2; // Gudermannian
    const cl = Math.cos(lat);
    return new Vector3(rho * cl * Math.cos(lon), rho * cl * Math.sin(lon), rho * Math.sin(lat));
  }

  scaleAt(p: Point): number {
    const y = this.project(p).y;
    return Math.cosh(y / this.geometry.rho);
  }

  jacobianAt(p: Point): Matrix3 {
    return new Matrix3().multiplyScalar(this.scaleAt(p));
  }
}
