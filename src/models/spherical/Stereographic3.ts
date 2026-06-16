import { Vector3, Vector4, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import { Spherical3 } from '../../geometry/Spherical3';

/**
 * Stereographic projection of S³(k) from the south pole (0,0,0,-ρ) into R³ (the
 * w = 0 hyperplane). The north pole (the chart origin) maps to the origin and
 * the south pole to infinity. Conformal, with factor (ρ² + r²)/(2ρ²); great-
 * circle geodesics map to circles/lines in R³. Author scenes with w > 0 to
 * stay clear of the south-pole singularity.
 */
export class Stereographic3 implements Model<Vector4> {
  readonly name = 'Stereographic (R³)';
  readonly renderDim = 3;
  readonly domain: Domain = { kind: 'plane' };
  readonly geometry: Spherical3;

  constructor(geometry: Spherical3) {
    this.geometry = geometry;
  }

  project(p: Vector4): Vector3 {
    const rho = this.geometry.rho;
    const d = rho + p.w; // distance factor from south pole
    return new Vector3((p.x * rho) / d, (p.y * rho) / d, (p.z * rho) / d);
  }

  unproject(x: Vector3): Vector4 {
    const rho = this.geometry.rho;
    const r2 = x.lengthSq();
    const k = r2 + rho * rho;
    return new Vector4(
      (2 * rho * rho * x.x) / k,
      (2 * rho * rho * x.y) / k,
      (2 * rho * rho * x.z) / k,
      (rho * (rho * rho - r2)) / k,
    );
  }

  scaleAt(p: Vector4): number {
    const r2 = this.project(p).lengthSq();
    const rho2 = this.geometry.rho * this.geometry.rho;
    return (rho2 + r2) / (2 * rho2);
  }

  jacobianAt(p: Vector4): Matrix3 {
    return new Matrix3().multiplyScalar(this.scaleAt(p));
  }
}
