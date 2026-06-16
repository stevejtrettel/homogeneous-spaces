import { Vector3, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import { DeSitter2 } from '../../geometry/DeSitter2';

/**
 * Flat (inflationary / Poincaré) slicing of dS₂ — the cosmology of inflation:
 * flat spatial slices that expand exponentially. In conformal time
 * ds² = ρ²/η²(−dη² + dx²), η ∈ (−∞, 0), so it is CONFORMAL (±45° cones). Covers
 * the expanding half of dS (x0 + x1 > 0); η → 0⁻ is future infinity, η → −∞ the
 * past horizon. Embedding uses t = ρ ln(−ρ/η), e = e^{t/ρ} = −ρ/η.
 */
export class DeSitterFlat implements Model<Vector3> {
  readonly name = 'de Sitter (flat / inflation)';
  readonly renderDim = 2;
  readonly domain: Domain = { kind: 'plane' };
  readonly geometry: DeSitter2;

  constructor(geometry: DeSitter2) {
    this.geometry = geometry;
  }

  project(p: Vector3): Vector3 {
    const rho = this.geometry.rho;
    const s = p.x + p.y; // x0 + x1 = ρ e^{t/ρ} > 0 in the patch
    const eta = (-rho * rho) / s;
    const x = (rho * p.z) / s;
    return new Vector3(x, eta, 0); // X = x (flat space), Y = η (conformal time < 0)
  }

  unproject(c: Vector3): Vector3 {
    const rho = this.geometry.rho;
    const eta = c.y;
    const e = -rho / eta; // e^{t/ρ}
    const sinh = (e - 1 / e) / 2;
    const cosh = (e + 1 / e) / 2;
    const x = c.x;
    return new Vector3(
      rho * sinh + ((x * x) / (2 * rho)) * e,
      rho * cosh - ((x * x) / (2 * rho)) * e,
      e * x,
    );
  }

  scaleAt(p: Vector3): number {
    // conformal factor: render-per-proper = |η|/ρ = ρ/(x0 + x1)
    return this.geometry.rho / (p.x + p.y);
  }

  jacobianAt(p: Vector3): Matrix3 {
    return new Matrix3().multiplyScalar(this.scaleAt(p));
  }
}
