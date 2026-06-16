import { Vector3, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import { DeSitter2 } from '../../geometry/DeSitter2';

/**
 * Closed (global cosmological) slicing of dS₂: proper time t vertical, the
 * spatial circle θ horizontal. ds² = −dt² + ρ²cosh²(t/ρ)dθ² — the literal
 * "bounce": the spatial circle contracts to radius ρ at t = 0, then re-expands.
 * Covers all of dS. Embedding x = (ρ sinh(t/ρ), ρ cosh(t/ρ) cos θ, ρ cosh(t/ρ) sin θ).
 * Non-conformal (anisotropic): cones reshape as the universe expands.
 */
export class DeSitterClosed implements Model<Vector3> {
  readonly name = 'de Sitter (closed slicing)';
  readonly renderDim = 2;
  readonly domain: Domain = { kind: 'plane' };
  readonly geometry: DeSitter2;

  constructor(geometry: DeSitter2) {
    this.geometry = geometry;
  }

  project(p: Vector3): Vector3 {
    const rho = this.geometry.rho;
    const t = rho * Math.asinh(p.x / rho);
    const theta = Math.atan2(p.z, p.y);
    return new Vector3(theta, t, 0); // X = θ (space), Y = t (proper time)
  }

  unproject(c: Vector3): Vector3 {
    const rho = this.geometry.rho;
    const R = rho * Math.cosh(c.y / rho);
    return new Vector3(rho * Math.sinh(c.y / rho), R * Math.cos(c.x), R * Math.sin(c.x));
  }

  scaleAt(p: Vector3): number {
    // spatial render-per-proper = 1/(ρ cosh) = 1/√(ρ² + x0²): glyphs shrink as space expands
    return 1 / Math.sqrt(this.geometry.rho * this.geometry.rho + p.x * p.x);
  }

  jacobianAt(p: Vector3): Matrix3 {
    return new Matrix3().multiplyScalar(this.scaleAt(p));
  }
}
