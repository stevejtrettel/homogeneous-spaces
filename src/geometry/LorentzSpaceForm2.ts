import { Vector3, Matrix3 } from 'three';
import { snk, csk } from '../math/curvatureTrig';
import { tangentSpanFromQuadric } from './tangents';
import { nullFrameFromMetric } from './frames';
import type { Symmetric } from './capabilities';
import type { Geometry, Point, Tangent, Isometry } from './types';
import type { Lorentzian, LorentzFrame } from './lorentzian';

/**
 * The simply-connected Lorentzian surface of constant curvature `k`, for ANY real
 * `k` — the Lorentzian twin of `SpaceForm2`. `LorentzSpaceForm2(1)` is de Sitter
 * dS₂, `(0)` is the Minkowski plane, `(−1)` is anti–de Sitter AdS₂, and everything
 * between is the same code.
 *
 * Representation (the Lorentzian Cayley–Klein model). A point is a `Vector3`
 * `p = (p₀, p₁, p₂)` on the quadric `B_k(p,p) = 1` of the bilinear form
 *
 *   B_k(a,b) = a₀b₀ + k·(−a₁b₁ + a₂b₂)            (note the LORENTZIAN spatial part),
 *
 * so the tangent metric `B_k/k` has signature (−,+): `p₁` is timelike, `p₂`
 * spacelike. `k=+1` is the one-sheeted hyperboloid `−p₁²+p₀²+p₂²=1` (dS₂), `k=−1` is
 * `p₀²+p₁²−p₂²=1` (AdS₂); the isometry group is `O(2,1)` for both signs and
 * contracts to the Poincaré group as `k→0` (Inönü–Wigner). The metric is written in
 * the k-free form below, analytic through `k=0`.
 *
 * The one thing that differs from `SpaceForm2`: geodesics come in three causal
 * types. With the same curvature-trig `sn_k, cs_k`, a SPACELIKE geodesic uses `±k`
 * exactly as before, a TIMELIKE one uses `∓k` (hyperbolic in dS, closed in AdS), and
 * a NULL one is a straight line. See math/curvatureTrig.ts.
 */
const NEAR_ZERO = 1e-9;

/**
 * The B_k-isometry flowing from the origin a distance σ along the spatial direction
 * ω̂ = (ωy, ωz), Minkowski-unit with `−ωy²+ωz² = ε` (ε=+1 spacelike, −1 timelike). It
 * acts as the curvature-trig block in the {o, ω̂} plane (`cs_{εk}/sn_{εk}`) and fixes
 * the B_k-orthogonal complement; at k=0 it is the Poincaré translation/boost by σ·ω̂.
 */
function originBoost(k: number, omegaY: number, omegaZ: number, eps: number, sigma: number): Matrix3 {
  const cs = csk(eps * k, sigma);
  const sn = snk(eps * k, sigma);
  const map = (w: Vector3): Vector3 => {
    const mdot = -omegaY * w.y + omegaZ * w.z; // ⟨ω̂, w⃗⟩ in the spatial Minkowski plane
    const x = cs * w.x - k * sn * mdot;
    const coef = sn * w.x + eps * (cs - 1) * mdot;
    return new Vector3(x, w.y + coef * omegaY, w.z + coef * omegaZ);
  };
  const c0 = map(new Vector3(1, 0, 0));
  const c1 = map(new Vector3(0, 1, 0));
  const c2 = map(new Vector3(0, 0, 1));
  return new Matrix3().set(c0.x, c1.x, c2.x, c0.y, c1.y, c2.y, c0.z, c1.z, c2.z);
}

/** Inverse of `cs_K(d)` for d ≥ 0: acos for K>0 (closed), acosh for K<0 (open). */
function arccsk(K: number, C: number): number {
  if (K > NEAR_ZERO) return Math.acos(Math.min(1, Math.max(-1, C))) / Math.sqrt(K);
  if (K < -NEAR_ZERO) return Math.acosh(Math.max(1, Math.abs(C))) / Math.sqrt(-K);
  return 0;
}

export class LorentzSpaceForm2 implements Geometry, Symmetric<Point, Isometry>, Lorentzian<Point> {
  readonly dim = 2;
  readonly kind = 'lorentzspaceform';
  readonly curvature: number;
  private readonly k: number;

  constructor(k = 0) {
    this.curvature = k;
    this.k = k;
  }

  /** The ambient bilinear form B_k(a,b) = a₀b₀ + k(−a₁b₁ + a₂b₂). */
  private bk(a: Vector3, b: Vector3): number {
    return a.x * b.x + this.k * (-a.y * b.y + a.z * b.z);
  }

  origin(): Point {
    return new Vector3(1, 0, 0);
  }

  normalize(p: Point): Point {
    if (Math.abs(this.k) < NEAR_ZERO) return new Vector3(1, p.y, p.z);
    const n = this.bk(p, p);
    return n > 0 ? p.clone().multiplyScalar(1 / Math.sqrt(n)) : p.clone();
  }

  // The induced metric B_k/k (signature −,+), written without dividing by k: a
  // tangent's time-component is O(k), so uₓvₓ/k is analytic and → 0 as k → 0,
  // leaving the flat Minkowski form −u₁v₁+u₂v₂.
  metric(_p: Point, u: Tangent, v: Tangent): number {
    const spatial = -u.y * v.y + u.z * v.z;
    if (Math.abs(this.k) < NEAR_ZERO) return spatial;
    return (u.x * v.x) / this.k + spatial;
  }

  frameBasis(p: Point): Tangent[] {
    return tangentSpanFromQuadric((a: Vector3, b: Vector3) => this.bk(a, b), p);
  }

  /** Proper separation magnitude √|⟨log,log⟩| (spacelike or timelike). */
  distance(p: Point, q: Point): number {
    if (Math.abs(this.k) < NEAR_ZERO) {
      const dy = q.y - p.y, dz = q.z - p.z;
      return Math.sqrt(Math.abs(-dy * dy + dz * dz));
    }
    const C = this.bk(p, q);
    const spacelike = (1 - C * C) / this.k >= 0; // sign of metric(w,w), w = q − C·p
    return spacelike ? arccsk(this.k, C) : arccsk(-this.k, C);
  }

  /** Signed squared interval ⟨log,log⟩ (>0 spacelike, <0 timelike, 0 null). */
  intervalSq(p: Point, q: Point): number {
    const v = this.log(p, q);
    return this.metric(p, v, v);
  }

  exp(p: Point, v: Tangent, t = 1): Point {
    const g = this.metric(p, v, v);
    if (Math.abs(g) < 1e-18) {
      return v.lengthSq() < 1e-24 ? p.clone() : p.clone().addScaledVector(v, t); // null geodesic = straight line
    }
    const gn = Math.sqrt(Math.abs(g));
    const sigma = gn * t;
    const K = g > 0 ? this.k : -this.k; // spacelike uses +k, timelike uses −k
    const out = p.clone().multiplyScalar(csk(K, sigma)).addScaledVector(v, snk(K, sigma) / gn);
    return this.normalize(out);
  }

  log(p: Point, q: Point): Tangent {
    if (Math.abs(this.k) < NEAR_ZERO) return new Vector3(0, q.y - p.y, q.z - p.z);
    const C = this.bk(p, q);
    const d = this.distance(p, q);
    if (d < 1e-12) return new Vector3();
    const spacelike = (1 - C * C) / this.k >= 0;
    const S = snk(spacelike ? this.k : -this.k, d);
    return q.clone().addScaledVector(p, -C).multiplyScalar(d / S);
  }

  geodesic(p: Point, q: Point): (t: number) => Point {
    const v = this.log(p, q);
    return (t: number) => this.exp(p, v, t);
  }

  /** Light-cone frame: one timelike + one spacelike tangent, by Gram–Schmidt under the metric. */
  nullFrame(p: Point): LorentzFrame<Point> {
    return nullFrameFromMetric(this, p);
  }

  identity(): Isometry {
    return new Matrix3();
  }

  originMap(p: Point): Isometry {
    const mn = -p.y * p.y + p.z * p.z; // Minkowski norm of the spatial direction to p
    if (Math.abs(mn) < 1e-14) return new Matrix3(); // p ≈ origin, or a null direction
    const eps = mn > 0 ? 1 : -1;
    const m = Math.sqrt(Math.abs(mn));
    return originBoost(this.k, p.y / m, p.z / m, eps, this.distance(this.origin(), p));
  }

  transvection(p: Point, v: Tangent, t = 1): Isometry {
    const Mp = this.originMap(p);
    const Minv = Mp.clone().invert();
    const vo = v.clone().applyMatrix3(Minv); // the tangent carried back to the origin (vo.x ≈ 0)
    const mn = -vo.y * vo.y + vo.z * vo.z; // = metric(vo, vo)
    if (Math.abs(mn) < 1e-14) return new Matrix3();
    const eps = mn > 0 ? 1 : -1;
    const len = Math.sqrt(Math.abs(mn)); // = |v|_metric
    const B = originBoost(this.k, vo.y / len, vo.z / len, eps, len * t);
    return Mp.clone().multiply(B).multiply(Minv);
  }

  apply(g: Isometry, p: Point): Point {
    return p.clone().applyMatrix3(g);
  }

  compose(g: Isometry, h: Isometry): Isometry {
    return g.clone().multiply(h);
  }

  inverse(g: Isometry): Isometry {
    return g.clone().invert();
  }
}
