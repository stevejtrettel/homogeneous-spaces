import { Vector3, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import { DeSitter2 } from '../../geometry/DeSitter2';

/**
 * Painlevé–Gullstrand ("river") coordinates on dS₂: the horizon-penetrating
 * chart where light cones actually TILT. Unlike the static patch, the metric has
 * an off-diagonal cross-term,
 *   ds² = −(1 − r²/ρ²)dt_p² + 2(r/ρ)dr·dt_p + dr²,
 * so the cones lean — upright at r = 0, one null ray going vertical AT the
 * cosmological horizon r = ρ, and tipped past vertical for r > ρ. It is regular
 * across r = ρ (the chart extends through the horizon). Embedding:
 *   x0 = ½(e^{t_p/ρ}(ρ²−r²)/ρ − e^{−t_p/ρ}ρ),
 *   x1 = ½(e^{t_p/ρ}(ρ²−r²)/ρ + e^{−t_p/ρ}ρ),  x2 = r.
 */
export class DeSitterPainleve implements Model<Vector3> {
  readonly name = 'de Sitter (Painlevé / river)';
  readonly renderDim = 2;
  readonly domain: Domain = { kind: 'plane' };
  readonly geometry: DeSitter2;

  constructor(geometry: DeSitter2) {
    this.geometry = geometry;
  }

  project(p: Vector3): Vector3 {
    const rho = this.geometry.rho;
    const r = p.z;
    // e^{−t_p/ρ} = (x1 − x0)/ρ
    const tp = -rho * Math.log(Math.max(1e-9, (p.y - p.x) / rho));
    return new Vector3(r, tp, 0); // X = r, Y = t_p
  }

  unproject(c: Vector3): Vector3 {
    const rho = this.geometry.rho;
    const r = c.x;
    const ep = Math.exp(c.y / rho);
    const en = Math.exp(-c.y / rho);
    const a = (ep * (rho * rho - r * r)) / rho;
    return new Vector3((a - en * rho) / 2, (a + en * rho) / 2, r);
  }

  scaleAt(): number {
    return 1 / this.geometry.rho; // |det g| = 1: constant; the tilt carries the geometry
  }

  jacobianAt(): Matrix3 {
    return new Matrix3().multiplyScalar(1 / this.geometry.rho);
  }
}
