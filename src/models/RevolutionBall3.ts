import { Vector3, Vector4, Matrix3 } from 'three';
import type { Model, Domain } from './types';
import { SpaceForm3 } from '../geometry/SpaceForm3';

const K_POS = 1e-4; // below this, treat k ≤ 0 (use the ordinary conformal ball)

/**
 * A display chart for SURFACES OF REVOLUTION in `SpaceForm3(k)` — a special-purpose
 * sibling of the uniform conformal ball (`SpaceFormBall3`). It is the conformal ball
 * with ONE change for k > 0: it stereographically projects from the pole in the
 * REVOLUTION direction (+x₃, the point (0,0,0,1/√k)) instead of the origin-antipode.
 * The antipode sits ON the revolution-axis great circle, so a cusp wrapping the axis
 * drifts toward it and BALLOONS; the revolution-direction pole is off the axis, so the
 * wrapping cusp/rim stay small and coil cleanly. The core point (r = 0) maps to the
 * render origin. For k ≤ 0 the revolution direction is spacelike (no real pole), so it
 * falls back to the ordinary conformal ball `y = 2p⃗/(1+p₀)`; the regimes agree at k = 0.
 *
 * Both regimes are conformal (stereographic always is), so `scaleAt` is a true isotropic
 * scale. It lives outside `src/models`' uniform charts on purpose: it is openly
 * regime-split and tuned for revolved figures. Cross-k framing (an overall on-screen
 * scale) is the CALLER's job — see `revolutionBallFrameScale`.
 */
export class RevolutionBall3 implements Model<Vector4> {
  readonly name = 'revolution ball';
  readonly renderDim = 3;
  readonly domain: Domain;
  readonly geometry: SpaceForm3;
  private readonly k: number;

  constructor(geometry: SpaceForm3) {
    this.geometry = geometry;
    this.k = geometry.curvature;
    this.domain = this.k < 0 ? { kind: 'sphere', radius: 2 / Math.sqrt(-this.k) } : { kind: 'plane' };
  }

  project(p: Vector4): Vector3 {
    if (this.k > K_POS) {
      const R = 1 / Math.sqrt(this.k);
      const d = R - p.w; // stereographic from the revolution-direction pole (0,0,0,R)
      return new Vector3((R * p.y) / d, (R * p.z) / d, (R * R * p.x) / d - R); // core at origin
    }
    const s = 1 + p.x; // 1 + p₀ — ordinary conformal ball
    return new Vector3((2 * p.y) / s, (2 * p.z) / s, (2 * p.w) / s);
  }

  unproject(y: Vector3): Vector4 {
    if (this.k > K_POS) {
      const R = 1 / Math.sqrt(this.k);
      // Inverse of the pole-(0,0,0,R) stereographic map onto the quadric
      // R²p₀² + p₁² + p₂² + p₃² = R² (i.e. p₀² + k|p⃗|² = 1). With q = R − p₃:
      const zr = y.z + R;
      const q = (2 * R) / ((zr * zr + y.x * y.x + y.y * y.y) / (R * R) + 1);
      return new Vector4((zr * q) / (R * R), (y.x * q) / R, (y.y * q) / R, R - q);
    }
    const rho2 = y.x * y.x + y.y * y.y + y.z * y.z;
    const denom = 4 + this.k * rho2;
    return new Vector4((4 - this.k * rho2) / denom, (4 * y.x) / denom, (4 * y.y) / denom, (4 * y.z) / denom);
  }

  scaleAt(p: Vector4): number {
    if (this.k > K_POS) { const R = 1 / Math.sqrt(this.k); return R / (R - p.w); }
    const y = this.project(p);
    return 1 + (this.k / 4) * (y.x * y.x + y.y * y.y + y.z * y.z);
  }

  jacobianAt(p: Vector4): Matrix3 {
    return new Matrix3().multiplyScalar(this.scaleAt(p)); // conformal → isotropic
  }
}

/**
 * The overall scale to apply to `RevolutionBall3.project` output so a revolved figure
 * keeps a roughly constant on-screen size as `k` sweeps (the chart's size is
 * k-dependent: k>0 figures shrink like 1/√(1+k), k≤0 ones grow). Cross-k FRAMING that
 * accompanies the projection but is not part of the chart itself — apply it in the
 * caller: `ball.project(p).multiplyScalar(revolutionBallFrameScale(k))`.
 */
export function revolutionBallFrameScale(k: number): number {
  return k > K_POS ? 1 / Math.sqrt(1 + k) : 1.5 - 0.5 * Math.exp(k);
}
