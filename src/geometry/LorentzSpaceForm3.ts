import { Vector4, Matrix4 } from 'three';
import { snk, csk, asnk } from '../math/curvatureTrig';
import { tangentSpanFromQuadric } from './tangents';
import { nullFrameFromMetric } from './frames';
import { givens4 } from '../math/rotation';
import type { Symmetric, RevolutionMetric, Cylindrical } from './capabilities';
import type { Geometry } from './types';
import type { Lorentzian, LorentzFrame } from './lorentzian';

/**
 * The simply-connected 3D Lorentzian spacetime of constant curvature `k`, for ANY
 * real `k` — the 3D twin of `LorentzSpaceForm2` and the Lorentzian twin of
 * `SpaceForm3`. `LorentzSpaceForm3(1)` is de Sitter dS₃, `(0)` is 2+1 Minkowski,
 * `(−1)` is anti–de Sitter AdS₃.
 *
 * Representation. A point is a `Vector4` `p = (p₀,p₁,p₂,p₃)` on the quadric
 * `B_k(p,p)=1` of `B_k(a,b) = a₀b₀ + k(−a₁b₁ + a₂b₂ + a₃b₃)` (a LORENTZIAN spatial
 * part: `p₁` timelike, `p₂,p₃` spacelike), so the tangent metric `B_k/k` has
 * signature (−,+,+). `k=+1` is the one-sheeted hyperboloid `−p₁²+p₀²+p₂²+p₃²=1`
 * (dS₃); `k=−1` is `p₀²+p₁²−p₂²−p₃²=1` (AdS₃, signature −,−,+,+). The isometry group
 * is `O(2,1)` / `O(2,2)` and contracts to the Poincaré group as `k→0`.
 *
 * As in 2D, geodesics come in three causal types: with the curvature-trig `sn_k,cs_k`,
 * a SPACELIKE geodesic uses `±k`, a TIMELIKE one uses `∓k`, a NULL one is a line.
 *
 * Implements `RevolutionMetric` about the TIMELIKE axis (the central observer's
 * worldline): `W = sn_k`, `V = cs_k`, `axisSign = −1`. For dS₃ the lapse `V=cos`
 * vanishes at the cosmological horizon (the coordinate edge of the static chart);
 * for AdS₃/Mink `V=cosh`/`1` has no zero.
 */
const NEAR_ZERO = 1e-9;

/** B_k-isometry from the origin a distance σ along the spatial direction ω̂=(ω₁,ω₂,ω₃),
 *  Minkowski-unit with `−ω₁²+ω₂²+ω₃² = ε`. Acts as the `cs_{εk}/sn_{εk}` block in the
 *  {o, ω̂} plane, fixing the B_k-orthogonal complement; the Poincaré transvection at k=0. */
function originBoost(k: number, w1: number, w2: number, w3: number, eps: number, sigma: number): Matrix4 {
  const cs = csk(eps * k, sigma);
  const sn = snk(eps * k, sigma);
  const map = (w: Vector4): Vector4 => {
    const mdot = -w1 * w.y + w2 * w.z + w3 * w.w; // ⟨ω̂, w⃗⟩ in the spatial Minkowski space
    const x = cs * w.x - k * sn * mdot;
    const coef = sn * w.x + eps * (cs - 1) * mdot;
    return new Vector4(x, w.y + coef * w1, w.z + coef * w2, w.w + coef * w3);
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

/** Inverse of `cs_K(d)` for d ≥ 0: acos for K>0 (closed), acosh for K<0 (open). */
function arccsk(K: number, C: number): number {
  if (K > NEAR_ZERO) return Math.acos(Math.min(1, Math.max(-1, C))) / Math.sqrt(K);
  if (K < -NEAR_ZERO) return Math.acosh(Math.max(1, Math.abs(C))) / Math.sqrt(-K);
  return 0;
}

export class LorentzSpaceForm3
  implements Geometry<Vector4, Matrix4>, Lorentzian<Vector4>, Symmetric<Vector4, Matrix4>, RevolutionMetric<Vector4, Matrix4>
{
  readonly dim = 3;
  readonly kind = 'lorentzspaceform';
  readonly curvature: number;
  private readonly k: number;

  constructor(k = 0) {
    this.curvature = k;
    this.k = k;
  }

  private bk(a: Vector4, b: Vector4): number {
    return a.x * b.x + this.k * (-a.y * b.y + a.z * b.z + a.w * b.w);
  }

  origin(): Vector4 {
    return new Vector4(1, 0, 0, 0);
  }

  normalize(p: Vector4): Vector4 {
    if (Math.abs(this.k) < NEAR_ZERO) return new Vector4(1, p.y, p.z, p.w);
    const n = this.bk(p, p);
    return n > 0 ? p.clone().multiplyScalar(1 / Math.sqrt(n)) : p.clone();
  }

  // Induced metric B_k/k (signature −,+,+), analytic through k=0 (tangents have x=O(k)).
  metric(_p: Vector4, u: Vector4, v: Vector4): number {
    const spatial = -u.y * v.y + u.z * v.z + u.w * v.w;
    if (Math.abs(this.k) < NEAR_ZERO) return spatial;
    return (u.x * v.x) / this.k + spatial;
  }

  frameBasis(p: Vector4): Vector4[] {
    return tangentSpanFromQuadric((a: Vector4, b: Vector4) => this.bk(a, b), p);
  }

  distance(p: Vector4, q: Vector4): number {
    if (Math.abs(this.k) < NEAR_ZERO) {
      const dy = q.y - p.y, dz = q.z - p.z, dw = q.w - p.w;
      return Math.sqrt(Math.abs(-dy * dy + dz * dz + dw * dw));
    }
    const C = this.bk(p, q);
    const spacelike = (1 - C * C) / this.k >= 0;
    return spacelike ? arccsk(this.k, C) : arccsk(-this.k, C);
  }

  /** Signed squared interval ⟨log,log⟩ (>0 spacelike, <0 timelike, 0 null). */
  intervalSq(p: Vector4, q: Vector4): number {
    const v = this.log(p, q);
    return this.metric(p, v, v);
  }

  exp(p: Vector4, v: Vector4, t = 1): Vector4 {
    const g = this.metric(p, v, v);
    if (Math.abs(g) < 1e-18) {
      return v.lengthSq() < 1e-24 ? p.clone() : p.clone().addScaledVector(v, t); // null geodesic = straight line
    }
    const gn = Math.sqrt(Math.abs(g));
    const K = g > 0 ? this.k : -this.k;
    const out = p.clone().multiplyScalar(csk(K, gn * t)).addScaledVector(v, snk(K, gn * t) / gn);
    return this.normalize(out);
  }

  log(p: Vector4, q: Vector4): Vector4 {
    if (Math.abs(this.k) < NEAR_ZERO) return new Vector4(0, q.y - p.y, q.z - p.z, q.w - p.w);
    const C = this.bk(p, q);
    const d = this.distance(p, q);
    if (d < 1e-12) return new Vector4();
    const spacelike = (1 - C * C) / this.k >= 0;
    const S = snk(spacelike ? this.k : -this.k, d);
    return q.clone().addScaledVector(p, -C).multiplyScalar(d / S);
  }

  geodesic(p: Vector4, q: Vector4): (t: number) => Vector4 {
    const v = this.log(p, q);
    return (t: number) => this.exp(p, v, t);
  }

  nullFrame(p: Vector4): LorentzFrame<Vector4> {
    return nullFrameFromMetric(this, p);
  }

  identity(): Matrix4 {
    return new Matrix4();
  }

  originMap(p: Vector4): Matrix4 {
    const mn = -p.y * p.y + p.z * p.z + p.w * p.w; // Minkowski norm of the spatial direction
    if (Math.abs(mn) < 1e-14) return new Matrix4();
    const eps = mn > 0 ? 1 : -1;
    const m = Math.sqrt(Math.abs(mn));
    return originBoost(this.k, p.y / m, p.z / m, p.w / m, eps, this.distance(this.origin(), p));
  }

  transvection(p: Vector4, v: Vector4, t = 1): Matrix4 {
    const Mp = this.originMap(p);
    const Minv = Mp.clone().invert();
    const vo = v.clone().applyMatrix4(Minv); // carried back to the origin (vo.x ≈ 0)
    const mn = -vo.y * vo.y + vo.z * vo.z + vo.w * vo.w;
    if (Math.abs(mn) < 1e-14) return new Matrix4();
    const eps = mn > 0 ? 1 : -1;
    const len = Math.sqrt(Math.abs(mn));
    const B = originBoost(this.k, vo.y / len, vo.z / len, vo.w / len, eps, len * t);
    return Mp.clone().multiply(B).multiply(Minv);
  }

  apply(g: Matrix4, p: Vector4): Vector4 {
    return p.clone().applyMatrix4(g);
  }

  compose(g: Matrix4, h: Matrix4): Matrix4 {
    return g.clone().multiply(h);
  }

  inverse(g: Matrix4): Matrix4 {
    return g.clone().invert();
  }

  // Revolution about the TIMELIKE axis (the worldline p₂=p₃=0). Spatial sections are
  // circles of circumference radius W=sn_k(r); the axial (proper-time) stretch is
  // V=cs_k(r) — cos for dS (→0 at the cosmological horizon), cosh for AdS, 1 for Mink.
  cylindrical(): Cylindrical<Vector4> {
    const k = this.k;
    return {
      point: (r, theta, h) => new Vector4(
        csk(k, r) * csk(-k, h), // p₀  (timelike axis ⇒ −k branch in h)
        csk(k, r) * snk(-k, h), // p₁
        snk(k, r) * Math.cos(theta), // p₂
        snk(k, r) * Math.sin(theta), // p₃
      ),
    };
  }

  axisRotation(angle: number): Matrix4 {
    return givens4(2, 3, angle); // spatial rotation in the (p₂,p₃) plane
  }

  toCylindrical(p: Vector4): { r: number; theta: number; h: number } {
    const s = Math.hypot(p.z, p.w); // = sn_k(r)
    const r = asnk(this.k, s);
    const theta = Math.atan2(p.w, p.z);
    // h is the proper time along the timelike axis: p₁ at k=0, else from cs_{−k}(h)=p₀/cs_k(r).
    const h = Math.abs(this.k) < NEAR_ZERO ? p.y : arccsk(-this.k, p.x / csk(this.k, r)) * Math.sign(p.y || 1);
    return { r, theta, h };
  }

  circumRadius(r: number): number {
    return snk(this.k, r);
  }

  axialStretch(r: number): number {
    return csk(this.k, r);
  }

  radiusForCircum(b: number): number {
    return asnk(this.k, b);
  }

  axisSign(): number {
    return -1; // the revolution axis is timelike
  }
}
