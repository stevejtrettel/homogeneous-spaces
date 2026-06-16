import { Vector3, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import { AntiDeSitter2 } from '../../geometry/AntiDeSitter2';

/**
 * The Poincaré patch of AdS₂ — the holographic (AdS/CFT) chart. It is the
 * Lorentzian upper-half-plane: ds² = ρ²/z²(−dt² + dz²), z > 0, the same form as
 * the hyperbolic UpperHalfPlane with one space direction replaced by time. So it
 * is CONFORMAL (±45° cones). z → 0 is the conformal boundary (where the dual CFT
 * lives); z → ∞ is the Poincaré horizon. It covers only a WEDGE of global AdS.
 * Embedding: x = ((z²+ρ²−t²)/2z, ρt/z, (z²−ρ²−t²)/2z).
 */
export class AntiDeSitterPoincare implements Model<Vector3> {
  readonly name = 'anti-de Sitter (Poincaré patch)';
  readonly renderDim = 2;
  readonly domain: Domain = { kind: 'plane' };
  readonly geometry: AntiDeSitter2;

  constructor(geometry: AntiDeSitter2) {
    this.geometry = geometry;
  }

  project(p: Vector3): Vector3 {
    const rho = this.geometry.rho;
    const z = (rho * rho) / (p.x - p.z); // x0 − x2 = ρ²/z
    const t = (p.y * z) / rho;
    return new Vector3(z, t, 0); // X = z (depth; boundary at z = 0), Y = t (time)
  }

  unproject(c: Vector3): Vector3 {
    const rho = this.geometry.rho;
    const z = c.x;
    const t = c.y;
    return new Vector3(
      (z * z + rho * rho - t * t) / (2 * z),
      (rho * t) / z,
      (z * z - rho * rho - t * t) / (2 * z),
    );
  }

  scaleAt(p: Vector3): number {
    // conformal factor: render-per-proper = z/ρ = ρ/(x0 − x2) → 0 at the boundary
    return this.geometry.rho / (p.x - p.z);
  }

  jacobianAt(p: Vector3): Matrix3 {
    return new Matrix3().multiplyScalar(this.scaleAt(p));
  }
}
