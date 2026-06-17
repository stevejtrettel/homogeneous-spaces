import { Vector3, Vector4, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import { AntiDeSitter3 } from '../../geometry/AntiDeSitter3';

/**
 * The Poincaré patch of AdS₃ — the holographic (AdS₃/CFT₂) chart, the Lorentzian
 * upper-half-space: ds² = ρ²/z²(−dt² + dx² + dz²), z > 0. CONFORMAL (round ±45°
 * double cones), drawn in R³ with boundary space x and time t, and depth z (the
 * conformal boundary at z = 0, where the CFT lives). Cones shrink toward z = 0.
 */
export class AntiDeSitterPoincare3 implements Model<Vector4> {
  readonly name = 'anti-de Sitter (Poincaré patch)';
  readonly renderDim = 3;
  readonly domain: Domain = { kind: 'plane' };
  readonly geometry: AntiDeSitter3;

  constructor(geometry: AntiDeSitter3) {
    this.geometry = geometry;
  }

  project(p: Vector4): Vector3 {
    const rho = this.geometry.rho;
    const z = (rho * rho) / (p.x - p.w); // x0 − x3 = ρ²/z
    const t = (p.y * z) / rho;
    const x = (p.z * z) / rho;
    return new Vector3(x, t, z); // (X = x boundary-space, Y = t time, Z = z depth)
  }

  unproject(r: Vector3): Vector4 {
    const rho = this.geometry.rho;
    const x = r.x;
    const t = r.y;
    const z = r.z;
    return new Vector4(
      (z * z + rho * rho + x * x - t * t) / (2 * z),
      (rho * t) / z,
      (rho * x) / z,
      (z * z - rho * rho + x * x - t * t) / (2 * z),
    );
  }

  scaleAt(p: Vector4): number {
    return this.geometry.rho / (p.x - p.w);
  }

  jacobianAt(p: Vector4): Matrix3 {
    return new Matrix3().multiplyScalar(this.scaleAt(p));
  }
}
