import { Vector3, Vector4, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import { DeSitter3 } from '../../geometry/DeSitter3';

/**
 * A horizon-PENETRATING cylinder chart for dS₃, for drawing surfaces of
 * revolution about the timelike axis through the cosmological horizon.
 *
 * Unlike the static cylinder chart (`CylinderModel` via `DeSitter3.toCylindrical`,
 * whose static time `h→∞` and radial `r=arcsin s` saturate at the horizon
 * `s=ρ`), this lays out the ambient quantities that stay regular across it:
 *
 *   render = ( x₂,  vScale·asinh(x₀/ρ),  x₃ ).
 *
 * The horizontal radius is the orbit radius `s=√(x₂²+x₃²)` (the genuine
 * circumference radius, unbounded — it exceeds ρ past the horizon), and the
 * vertical is the global de Sitter time `τ` with `x₀=ρ sinh τ` (the closed/global
 * slicing `x₀=const` are round 2-spheres), which is finite and monotone across
 * the horizon. So a spacelike surface of revolution is drawn through the horizon
 * out toward de Sitter infinity, instead of necking off to it. Non-conformal
 * display chart (`scaleAt=1`).
 */
export class DeSitterGlobalCylinder implements Model<Vector4> {
  readonly name = 'de Sitter (global cylinder)';
  readonly renderDim = 3;
  readonly domain: Domain = { kind: 'plane' };
  readonly geometry: DeSitter3;
  /** Vertical (global-time) exaggeration. */
  vScale: number;

  constructor(geometry: DeSitter3, vScale = 1) {
    this.geometry = geometry;
    this.vScale = vScale;
  }

  project(p: Vector4): Vector3 {
    const rho = this.geometry.rho;
    return new Vector3(p.z, this.vScale * Math.asinh(p.x / rho), p.w);
  }

  unproject(r: Vector3): Vector4 {
    // Best-effort inverse on the x₁≥0 branch (the chart is 2-to-1 in x₁; the
    // demo does not rely on this).
    const rho = this.geometry.rho;
    const x0 = rho * Math.sinh(r.y / this.vScale);
    const x2 = r.x;
    const x3 = r.z;
    const x1sq = rho * rho + x0 * x0 - x2 * x2 - x3 * x3;
    const x1 = Math.sqrt(Math.max(0, x1sq));
    return new Vector4(x0, x1, x2, x3);
  }

  scaleAt(): number {
    return 1;
  }

  jacobianAt(): Matrix3 {
    return new Matrix3();
  }
}
