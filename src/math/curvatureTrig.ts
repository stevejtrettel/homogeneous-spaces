// Curvature-trigonometric functions: one analytic family interpolating circular
// (k > 0), linear (k = 0) and hyperbolic (k < 0) trigonometry. With r = √|k|,
//
//   sn_k(s) = sin(r s)/r,  s,  sinh(r s)/r      cs_k(s) = cos(r s),  1,  cosh(r s)
//
// They satisfy the single set of identities that makes constant-curvature geometry
// uniform in k:
//
//   cs_k² + k·sn_k² = 1,        sn_k' = cs_k,        cs_k' = −k·sn_k.
//
// Each is entire in k; the k = 0 branch only sidesteps a 0/0 at exactly zero (the
// k ≠ 0 formulas already tend smoothly to the linear case as k → 0, since
// sin(rs)/r → s and cos(rs) → 1 as r → 0).

/** sn_k(s): the "circumradius" function (circle of radius s has circumference 2π·sn_k(s)). */
export function snk(k: number, s: number): number {
  if (k > 0) { const r = Math.sqrt(k); return Math.sin(r * s) / r; }
  if (k < 0) { const r = Math.sqrt(-k); return Math.sinh(r * s) / r; }
  return s;
}

/** cs_k(s) = sn_k'(s). */
export function csk(k: number, s: number): number {
  if (k > 0) return Math.cos(Math.sqrt(k) * s);
  if (k < 0) return Math.cosh(Math.sqrt(-k) * s);
  return 1;
}

/** W⁻¹: the s ≥ 0 with sn_k(s) = b. NaN if b is out of range (k > 0 and b > 1/√k). */
export function asnk(k: number, b: number): number {
  if (k > 0) { const r = Math.sqrt(k); return Math.asin(r * b) / r; }
  if (k < 0) { const r = Math.sqrt(-k); return Math.asinh(r * b) / r; }
  return b;
}

/** The distance d ≥ 0 with sn_k(d) = S (S ≥ 0) and cs_k(d) = C. */
export function arck(k: number, S: number, C: number): number {
  if (k > 0) { const r = Math.sqrt(k); return Math.atan2(r * S, C) / r; }
  if (k < 0) { const r = Math.sqrt(-k); return Math.asinh(r * S) / r; }
  return S;
}
