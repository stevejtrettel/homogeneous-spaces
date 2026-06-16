import { Vector3, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import type { Point } from '../../geometry/types';
import { Spherical2 } from '../../geometry/Spherical2';

/**
 * Stereographic projection of S²(k) from the SOUTH pole onto the plane z = 0,
 * so the north pole (the chart "origin") maps to the plane origin and the south
 * pole is the point at infinity. Conformal: a single conformal factor
 * (ρ² + R²)/(2ρ²) with R the render radius. Author scenes in the northern
 * hemisphere to stay away from the south-pole singularity.
 */
export class Stereographic implements Model<Vector3> {
  readonly name = 'Stereographic';
  readonly renderDim = 2;
  readonly domain: Domain = { kind: 'plane' };
  readonly geometry: Spherical2;

  constructor(geometry: Spherical2) {
    this.geometry = geometry;
  }

  project(p: Point): Vector3 {
    const rho = this.geometry.rho;
    const d = rho + p.z; // distance factor from south pole (0, 0, -ρ)
    return new Vector3((p.x * rho) / d, (p.y * rho) / d, 0);
  }

  unproject(x: Vector3): Point {
    const rho = this.geometry.rho;
    const r2 = x.x * x.x + x.y * x.y;
    const k = r2 + rho * rho;
    return new Vector3(
      (2 * rho * rho * x.x) / k,
      (2 * rho * rho * x.y) / k,
      (rho * (rho * rho - r2)) / k,
    );
  }

  scaleAt(p: Point): number {
    const d = this.project(p);
    const r2 = d.x * d.x + d.y * d.y;
    const rho2 = this.geometry.rho * this.geometry.rho;
    return (rho2 + r2) / (2 * rho2);
  }

  jacobianAt(p: Point): Matrix3 {
    return new Matrix3().multiplyScalar(this.scaleAt(p));
  }
}
