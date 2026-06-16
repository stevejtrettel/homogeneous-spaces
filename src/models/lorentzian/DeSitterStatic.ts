import { Vector3, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import { DeSitter2 } from '../../geometry/DeSitter2';

/**
 * The static patch of dS₂ — one observer's causal diamond, with a cosmological
 * horizon at r = ±ρ. ds² = −(1 − r²/ρ²)dt² + dr²/(1 − r²/ρ²), r ∈ (−ρ, ρ).
 * NON-conformal: light cones tilt and pinch toward the horizon (the de Sitter
 * "Rindler"). Embedding: x = (√(ρ²−r²) sinh(t/ρ), √(ρ²−r²) cosh(t/ρ), r).
 * Only events with x1 > |x0| and |x2| < ρ are representable.
 */
export class DeSitterStatic implements Model<Vector3> {
  readonly name = 'de Sitter (static patch)';
  readonly renderDim = 2;
  readonly domain: Domain = { kind: 'plane' };
  readonly geometry: DeSitter2;

  constructor(geometry: DeSitter2) {
    this.geometry = geometry;
  }

  project(p: Vector3): Vector3 {
    const rho = this.geometry.rho;
    const t = rho * Math.atanh(Math.max(-0.9999, Math.min(0.9999, p.x / p.y)));
    return new Vector3(p.z, t, 0); // X = r, Y = t
  }

  unproject(c: Vector3): Vector3 {
    const rho = this.geometry.rho;
    const r = c.x;
    const f = Math.sqrt(Math.max(0, rho * rho - r * r));
    return new Vector3(f * Math.sinh(c.y / rho), f * Math.cosh(c.y / rho), r);
  }

  scaleAt(): number {
    return 1 / this.geometry.rho; // constant: keep glyphs visible so the tilt reads
  }

  jacobianAt(): Matrix3 {
    return new Matrix3().multiplyScalar(1 / this.geometry.rho);
  }
}
