import { Vector3, Vector4, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import { DeSitter3 } from '../../geometry/DeSitter3';

/**
 * Flat (inflationary) slicing of dS₃: flat spatial planes expanding
 * exponentially. In conformal time, ds² = ρ²/η²(−dη² + dx² + dy²), η < 0 — so it
 * is CONFORMAL (round ±45° double cones), drawn in R³ with the flat (x, y) plane
 * horizontal and conformal time η vertical. Covers the expanding half of dS₃;
 * cones shrink toward future infinity η → 0⁻.
 */
export class DeSitterFlat3 implements Model<Vector4> {
  readonly name = 'de Sitter (flat / inflation)';
  readonly renderDim = 3;
  readonly domain: Domain = { kind: 'plane' };
  readonly geometry: DeSitter3;

  constructor(geometry: DeSitter3) {
    this.geometry = geometry;
  }

  project(p: Vector4): Vector3 {
    const rho = this.geometry.rho;
    const s = p.x + p.y; // x0 + x1 = ρ e^{t/ρ}
    return new Vector3((rho * p.z) / s, (-rho * rho) / s, (rho * p.w) / s); // (x, η, y)
  }

  unproject(r: Vector3): Vector4 {
    const rho = this.geometry.rho;
    const e = -rho / r.y; // e^{t/ρ}
    const sinh = (e - 1 / e) / 2;
    const cosh = (e + 1 / e) / 2;
    const x = r.x;
    const y = r.z;
    const r2 = x * x + y * y;
    return new Vector4(
      rho * sinh + (r2 / (2 * rho)) * e,
      rho * cosh - (r2 / (2 * rho)) * e,
      e * x,
      e * y,
    );
  }

  scaleAt(p: Vector4): number {
    return this.geometry.rho / (p.x + p.y);
  }

  jacobianAt(p: Vector4): Matrix3 {
    return new Matrix3().multiplyScalar(this.scaleAt(p));
  }
}
