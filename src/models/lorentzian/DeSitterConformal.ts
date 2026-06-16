import { Vector3, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import { DeSitter2 } from '../../geometry/DeSitter2';

/**
 * Global conformal coordinates on dS₂ — the Penrose "cylinder". Space θ is
 * horizontal and periodic; conformal time τ ∈ (−π/2, π/2) is vertical, with the
 * past/future conformal infinities at τ = ±π/2.
 *
 *   x = (ρ tan τ,  ρ sec τ cos θ,  ρ sec τ sin θ),   ds² = ρ² sec²τ (−dτ² + dθ²).
 *
 * Conformal, so light cones are upright ±45°; the factor cos τ / ρ makes glyphs
 * shrink toward the conformal boundaries. Spatial sections are circles (dS
 * contracts then re-expands).
 */
export class DeSitterConformal implements Model<Vector3> {
  readonly name = 'de Sitter (conformal)';
  readonly renderDim = 2;
  readonly domain: Domain = { kind: 'plane' };
  readonly geometry: DeSitter2;

  constructor(geometry: DeSitter2) {
    this.geometry = geometry;
  }

  project(p: Vector3): Vector3 {
    const tau = Math.atan2(p.x, this.geometry.rho); // τ from x0 = ρ tan τ
    const theta = Math.atan2(p.z, p.y);
    return new Vector3(theta, tau, 0); // X = θ (space), Y = τ (time)
  }

  unproject(r: Vector3): Vector3 {
    const rho = this.geometry.rho;
    const theta = r.x;
    const tau = r.y;
    const sec = 1 / Math.cos(tau);
    return new Vector3(rho * Math.tan(tau), rho * sec * Math.cos(theta), rho * sec * Math.sin(theta));
  }

  scaleAt(p: Vector3): number {
    // cos τ / ρ = 1 / √(ρ² + x0²)
    return 1 / Math.sqrt(this.geometry.rho * this.geometry.rho + p.x * p.x);
  }

  jacobianAt(p: Vector3): Matrix3 {
    return new Matrix3().multiplyScalar(this.scaleAt(p));
  }
}
