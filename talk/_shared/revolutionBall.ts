import { Vector3, Vector4 } from 'three';

// Display projection for SURFACES OF REVOLUTION in SpaceForm3(k) — a special-purpose
// sibling of the uniform conformal ball (SpaceFormBall3). It lives here, NOT in
// src/models, so the general chart stays uniform (no sign-casing); this one is openly
// regime-split and tuned for revolved figures.
//
// It is the conformal ball with ONE change: for k>0 it stereographically projects from
// the pole in the REVOLUTION direction (+x₃, the point (0,0,0,1/√k)) instead of from
// the origin-antipode. The antipode sits ON the revolution-axis great circle, so a cusp
// that wraps around the axis drifts toward it and BALLOONS; the revolution-direction
// pole is off the axis, so the wrapping cusp/rim stay small and coil cleanly. The core
// point (r=0) at the origin maps to the render origin. For k≤0 the revolution direction
// is spacelike (no real pole), so it falls back to the ordinary conformal ball; the two
// regimes agree at k=0.
//
// Components: a SpaceForm3 point is (p₀,p₁,p₂,p₃) = (x,y,z,w); the revolution direction
// (in cylindrical coords) is the w-axis. Both regimes are conformal (stereographic
// always is), so `revolutionBallScale` reports a true isotropic scale. Cross-k framing
// (overall scale, anchoring, stage transform) is the CALLER's job — this is just the
// raw chart at a single k.

const K_POS = 1e-4; // below this, treat as k≤0 (use the plain conformal ball)

/** Project a SpaceForm3(k) point into the revolution-adapted conformal ball. */
export function projectRevolutionBall(p: Vector4, k: number): Vector3 {
  if (k > K_POS) {
    const R = 1 / Math.sqrt(k);
    const d = R - p.w; // stereographic from the pole (0,0,0,R) in the revolution direction
    return new Vector3((R * p.y) / d, (R * p.z) / d, (R * R * p.x) / d - R); // core at origin
  }
  const s = 1 + p.x; // 1 + p₀ — ordinary conformal ball
  return new Vector3((2 * p.y) / s, (2 * p.z) / s, (2 * p.w) / s);
}

/** Isotropic conformal scale of `projectRevolutionBall` (render length / geodesic length). */
export function revolutionBallScale(p: Vector4, k: number): number {
  if (k > K_POS) { const R = 1 / Math.sqrt(k); return R / (R - p.w); }
  const s = 1 + p.x;
  const y2 = ((2 * p.y) / s) ** 2 + ((2 * p.z) / s) ** 2 + ((2 * p.w) / s) ** 2;
  return 1 + (k / 4) * y2;
}
