import { Vector3, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import { AntiDeSitter2 } from '../../geometry/AntiDeSitter2';

/**
 * Global conformal coordinates on AdS₂ — the famous AdS "strip". Space
 * σ ∈ (−π/2, π/2) is horizontal with two timelike conformal boundaries; time t
 * is vertical (the universal cover; a fundamental domain (−π, π] is shown here).
 *
 *   x = (ρ sec σ cos t,  ρ sec σ sin t,  ρ tan σ),   ds² = ρ² sec²σ (−dt² + dσ²).
 *
 * Conformal: upright ±45° cones, glyphs shrinking toward the boundaries σ = ±π/2.
 * Timelike geodesics oscillate between the boundaries (they refocus).
 */
export class AntiDeSitterConformal implements Model<Vector3> {
  readonly name = 'anti-de Sitter (conformal)';
  readonly renderDim = 2;
  readonly domain: Domain = { kind: 'plane' };
  readonly geometry: AntiDeSitter2;

  constructor(geometry: AntiDeSitter2) {
    this.geometry = geometry;
  }

  project(p: Vector3): Vector3 {
    const sigma = Math.atan2(p.z, this.geometry.rho); // σ from x2 = ρ tan σ
    const t = Math.atan2(p.y, p.x);
    return new Vector3(sigma, t, 0); // X = σ (space), Y = t (time)
  }

  unproject(r: Vector3): Vector3 {
    const rho = this.geometry.rho;
    const sigma = r.x;
    const t = r.y;
    const sec = 1 / Math.cos(sigma);
    return new Vector3(rho * sec * Math.cos(t), rho * sec * Math.sin(t), rho * Math.tan(sigma));
  }

  scaleAt(p: Vector3): number {
    // cos σ / ρ = 1 / √(ρ² + x2²)
    return 1 / Math.sqrt(this.geometry.rho * this.geometry.rho + p.z * p.z);
  }

  jacobianAt(p: Vector3): Matrix3 {
    return new Matrix3().multiplyScalar(this.scaleAt(p));
  }
}
