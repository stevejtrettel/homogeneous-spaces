import { Vector3, Matrix3 } from 'three';

/**
 * Geodesics and isometries on a constant-curvature quadric ⟨x,x⟩ = ε·ρ² in an
 * ambient bilinear form `Q` of Lorentzian signature. This is the shared engine
 * for de Sitter (Q = mink, ε = +1) and anti-de Sitter (Q = mink₂, ε = −1) — the
 * Lorentzian cousins of the sphere and hyperboloid. The one new feature versus
 * the Riemannian case is that `exp` branches on the CAUSAL CHARACTER of the
 * tangent: trig for one sign of ⟨v,v⟩, hyperbolic for the other, linear (a
 * straight line) for null.
 */
export type Form = (a: Vector3, b: Vector3) => number;

/**
 * Exponential map. Geodesics satisfy γ'' = −(λ/ρ²)γ with λ = ε·⟨v,v⟩, giving
 * cos/sin when λ > 0, cosh/sinh when λ < 0, and a straight line when λ = 0.
 */
export function expQuadric(Q: Form, eps: number, rho: number, p: Vector3, v: Vector3, t = 1): Vector3 {
  const lambda = eps * Q(v, v);
  if (Math.abs(lambda) < 1e-14) return p.clone().addScaledVector(v, t); // null → straight line
  if (lambda > 0) {
    const w = Math.sqrt(lambda) / rho;
    return p.clone().multiplyScalar(Math.cos(w * t)).addScaledVector(v, Math.sin(w * t) / w);
  }
  const w = Math.sqrt(-lambda) / rho;
  return p.clone().multiplyScalar(Math.cosh(w * t)).addScaledVector(v, Math.sinh(w * t) / w);
}

/**
 * Inverse exponential (best-effort): the initial velocity of the geodesic from
 * `p` reaching `q` at t = 1. Assumes a connecting geodesic of the "direct" type
 * exists (true for nearby / causally sensible pairs).
 */
export function logQuadric(Q: Form, eps: number, rho: number, p: Vector3, q: Vector3): Vector3 {
  const a = Q(p, q) / (eps * rho * rho);
  const w = q.clone().addScaledVector(p, -a); // tangent component q − a·p
  const qw = Q(w, w);
  if (Math.abs(qw) < 1e-12) return w; // null separation: straight line
  const u = w.multiplyScalar(1 / Math.sqrt(Math.abs(qw))); // unit tangent
  const d = Math.abs(a) <= 1 ? rho * Math.acos(Math.max(-1, Math.min(1, a))) : rho * Math.acosh(Math.abs(a));
  return u.multiplyScalar(d);
}

/** The two null tangent directions at `p` (= e_t ± e_s for a Q-orthonormal frame). */
export function nullBasisQuadric(Q: Form, p: Vector3): [Vector3, Vector3] {
  const Qpp = Q(p, p);
  const basis = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
  const proj = (w: Vector3) => w.clone().addScaledVector(p, -Q(w, p) / Qpp); // onto T_pM

  let v0 = new Vector3();
  for (const b of basis) {
    const c = proj(b);
    if (Math.abs(Q(c, c)) > 1e-9) { v0 = c; break; }
  }
  let v1 = new Vector3();
  for (const b of basis) {
    const c = proj(b);
    c.addScaledVector(v0, -Q(c, v0) / Q(v0, v0)); // orthogonalize against v0
    if (Math.abs(Q(c, c)) > 1e-9) { v1 = c; break; }
  }
  v0.multiplyScalar(1 / Math.sqrt(Math.abs(Q(v0, v0))));
  v1.multiplyScalar(1 / Math.sqrt(Math.abs(Q(v1, v1))));
  const et = Q(v0, v0) < 0 ? v0 : v1; // timelike
  const es = Q(v0, v0) < 0 ? v1 : v0; // spacelike
  return [et.clone().add(es), et.clone().sub(es)];
}

/**
 * The transvection (geodesic-flow isometry) translating along the geodesic
 * through `p` with tangent `v` by parameter `t`. It acts in the span(p, v) plane
 * as a rotation (same-sign frame) or boost (mixed signature), fixing the
 * complement — the Lorentzian analogue of `boost`/`planeRotation`.
 */
export function transvection(Q: Form, rho: number, p: Vector3, v: Vector3, t = 1): Matrix3 {
  const kv = Q(v, v);
  if (Math.abs(kv) < 1e-14) return new Matrix3(); // null direction (parabolic) — skip for now
  const e0 = p.clone().multiplyScalar(1 / rho);
  const e1 = v.clone().multiplyScalar(1 / Math.sqrt(Math.abs(kv)));
  const e0n = Q(e0, e0);
  const e1n = Q(e1, e1);
  const sameSign = e0n * e1n > 0;
  const phi = (Math.sqrt(Math.abs(kv)) * t) / rho;
  const c = sameSign ? Math.cos(phi) : Math.cosh(phi);
  const s = sameSign ? Math.sin(phi) : Math.sinh(phi);

  const map = (w: Vector3): Vector3 => {
    const a = Q(w, e0) / e0n;
    const b = Q(w, e1) / e1n;
    const rest = w.clone().addScaledVector(e0, -a).addScaledVector(e1, -b);
    const a2 = sameSign ? a * c - b * s : a * c + b * s;
    const b2 = a * s + b * c;
    return rest.addScaledVector(e0, a2).addScaledVector(e1, b2);
  };

  const c0 = map(new Vector3(1, 0, 0));
  const c1 = map(new Vector3(0, 1, 0));
  const c2 = map(new Vector3(0, 0, 1));
  return new Matrix3().set(
    c0.x, c1.x, c2.x,
    c0.y, c1.y, c2.y,
    c0.z, c1.z, c2.z,
  );
}
