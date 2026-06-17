import { Vector4, Matrix4 } from 'three';

/**
 * The 4D analogue of lorentzQuadric.ts: geodesics, frames and isometries on a
 * constant-curvature quadric ⟨x,x⟩ = ε·ρ² in a Lorentzian ambient form `Q` on
 * R^4 — the engine for de Sitter dS₃ (Q = mink4, ε = +1) and anti-de Sitter AdS₃
 * (Q = mink2_4, ε = −1). Identical math to the 3-vector version, over Vector4.
 */
export type Form4 = (a: Vector4, b: Vector4) => number;

export function expQuadric4(Q: Form4, eps: number, rho: number, p: Vector4, v: Vector4, t = 1): Vector4 {
  const lambda = eps * Q(v, v);
  if (Math.abs(lambda) < 1e-14) return p.clone().addScaledVector(v, t); // null → straight line
  if (lambda > 0) {
    const w = Math.sqrt(lambda) / rho;
    return p.clone().multiplyScalar(Math.cos(w * t)).addScaledVector(v, Math.sin(w * t) / w);
  }
  const w = Math.sqrt(-lambda) / rho;
  return p.clone().multiplyScalar(Math.cosh(w * t)).addScaledVector(v, Math.sinh(w * t) / w);
}

export function logQuadric4(Q: Form4, eps: number, rho: number, p: Vector4, q: Vector4): Vector4 {
  const a = Q(p, q) / (eps * rho * rho);
  const w = q.clone().addScaledVector(p, -a);
  const qw = Q(w, w);
  if (Math.abs(qw) < 1e-12) return w;
  const u = w.multiplyScalar(1 / Math.sqrt(Math.abs(qw)));
  const d = Math.abs(a) <= 1 ? rho * Math.acos(Math.max(-1, Math.min(1, a))) : rho * Math.acosh(Math.abs(a));
  return u.multiplyScalar(d);
}

/** The transvection (geodesic-flow isometry) along the geodesic through `p` with tangent `v`. */
export function transvection4(Q: Form4, rho: number, p: Vector4, v: Vector4, t = 1): Matrix4 {
  const kv = Q(v, v);
  if (Math.abs(kv) < 1e-14) return new Matrix4();
  const e0 = p.clone().multiplyScalar(1 / rho);
  const e1 = v.clone().multiplyScalar(1 / Math.sqrt(Math.abs(kv)));
  const e0n = Q(e0, e0);
  const e1n = Q(e1, e1);
  const sameSign = e0n * e1n > 0;
  const phi = (Math.sqrt(Math.abs(kv)) * t) / rho;
  const c = sameSign ? Math.cos(phi) : Math.cosh(phi);
  const s = sameSign ? Math.sin(phi) : Math.sinh(phi);

  const map = (w: Vector4): Vector4 => {
    const a = Q(w, e0) / e0n;
    const b = Q(w, e1) / e1n;
    const rest = w.clone().addScaledVector(e0, -a).addScaledVector(e1, -b);
    const a2 = sameSign ? a * c - b * s : a * c + b * s;
    const b2 = a * s + b * c;
    return rest.addScaledVector(e0, a2).addScaledVector(e1, b2);
  };

  const c0 = map(new Vector4(1, 0, 0, 0));
  const c1 = map(new Vector4(0, 1, 0, 0));
  const c2 = map(new Vector4(0, 0, 1, 0));
  const c3 = map(new Vector4(0, 0, 0, 1));
  return new Matrix4().set(
    c0.x, c1.x, c2.x, c3.x,
    c0.y, c1.y, c2.y, c3.y,
    c0.z, c1.z, c2.z, c3.z,
    c0.w, c1.w, c2.w, c3.w,
  );
}
