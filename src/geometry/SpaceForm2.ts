import { Vector3, Matrix3 } from 'three';
import { snk, csk, asnk } from '../math/curvatureTrig';
import { tangentSpanFromQuadric } from './tangents';
import type { Symmetric, PolarBase } from './capabilities';
import type { Geometry, Point, Tangent, Isometry } from './types';

/**
 * The simply-connected complete surface of constant curvature `k` — for ANY real
 * `k`, as one geometry with `k` a continuous parameter. `SpaceForm2(1)` is the
 * unit sphere, `SpaceForm2(0)` the Euclidean plane, `SpaceForm2(-1)` the
 * hyperbolic plane, and everything in between is the same code.
 *
 * Representation (the Cayley–Klein / homogeneous model). A point is a `Vector3`
 * `p = (p₀, p₁, p₂)` on the quadric `B_k(p,p) = 1` of the bilinear form
 *
 *   B_k(a,b) = a₀b₀ + k·(a₁b₁ + a₂b₂),
 *
 * which is an ellipsoid (k>0 → sphere), the affine plane p₀=1 (k=0 → ℝ²), or a
 * hyperboloid (k<0 → ℍ²). Isometries are `Matrix3`s preserving B_k; as k→0 the
 * group contracts (Inönü–Wigner) continuously to the Euclidean group — nothing
 * blows up. The metric is `B_k/k` restricted to the tangent space, written in the
 * k-free form below so it is analytic through k = 0. Geodesics and the transvection
 * use the curvature-trig pair sn_k / cs_k. See math/curvatureTrig.ts.
 */
const NEAR_ZERO = 1e-9;

/**
 * The B_k-isometry flowing from the origin a distance σ in the spatial direction
 * ω̂ (a Euclidean-unit 2-vector (ωy, ωz)). It acts as the block
 * `[[cs_k, −k·sn_k], [sn_k, cs_k]]` in the {o, ω̂} plane and the identity on the
 * complement; at k = 0 this is exactly the Euclidean translation by σ·ω̂. All
 * entries are analytic in k (no 1/k — the origin's ω̂ has zero time-component).
 */
function originBoost(k: number, omegaY: number, omegaZ: number, sigma: number): Matrix3 {
  const cs = csk(k, sigma);
  const sn = snk(k, sigma);
  const map = (w: Vector3): Vector3 => {
    const dot = omegaY * w.y + omegaZ * w.z; // ω̂ · w⃗
    const x = cs * w.x - k * sn * dot;
    const coef = sn * w.x + (cs - 1) * dot;
    return new Vector3(x, w.y + coef * omegaY, w.z + coef * omegaZ);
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

export class SpaceForm2 implements Geometry, Symmetric<Point, Isometry>, PolarBase<Point, Isometry> {
  readonly dim = 2;
  readonly kind = 'spaceform';
  readonly curvature: number;
  private readonly k: number;

  constructor(k = 0) {
    this.curvature = k;
    this.k = k;
  }

  /** The ambient bilinear form B_k(a,b) = a₀b₀ + k(a₁b₁ + a₂b₂). */
  private bk(a: Vector3, b: Vector3): number {
    return a.x * b.x + this.k * (a.y * b.y + a.z * b.z);
  }

  origin(): Point {
    return new Vector3(1, 0, 0);
  }

  normalize(p: Point): Point {
    if (Math.abs(this.k) < NEAR_ZERO) return new Vector3(1, p.y, p.z);
    return p.clone().multiplyScalar(1 / Math.sqrt(this.bk(p, p)));
  }

  // The induced metric B_k/k on the tangent space, written without dividing by k:
  // for tangents the time-components satisfy uₓ = O(k), so uₓvₓ/k is analytic and
  // → 0 as k → 0, leaving the Euclidean u⃗·v⃗.
  metric(_p: Point, u: Tangent, v: Tangent): number {
    const spatial = u.y * v.y + u.z * v.z;
    if (Math.abs(this.k) < NEAR_ZERO) return spatial;
    return (u.x * v.x) / this.k + spatial;
  }

  frameBasis(p: Point): Tangent[] {
    return tangentSpanFromQuadric((a: Vector3, b: Vector3) => this.bk(a, b), p);
  }

  distance(p: Point, q: Point): number {
    const k = this.k;
    const C = this.bk(p, q); // = cs_k(d)
    if (Math.abs(k) < NEAR_ZERO) return q.clone().sub(p).length(); // p₀=q₀ ⇒ |q⃗ − p⃗|
    if (k > 0) return Math.acos(Math.min(1, Math.max(-1, C))) / Math.sqrt(k);
    return Math.acosh(Math.max(1, C)) / Math.sqrt(-k);
  }

  exp(p: Point, v: Tangent, t = 1): Point {
    const g2 = this.metric(p, v, v);
    if (g2 <= 1e-20) return p.clone();
    const gn = Math.sqrt(g2);
    const sigma = gn * t;
    const out = p.clone().multiplyScalar(csk(this.k, sigma)).addScaledVector(v, snk(this.k, sigma) / gn);
    return this.normalize(out);
  }

  log(p: Point, q: Point): Tangent {
    const d = this.distance(p, q);
    if (d < 1e-12) return new Vector3();
    const C = this.bk(p, q);
    const S = snk(this.k, d);
    return q.clone().addScaledVector(p, -C).multiplyScalar(d / S);
  }

  geodesic(p: Point, q: Point): (t: number) => Point {
    const v = this.log(p, q);
    return (t: number) => this.exp(p, v, t);
  }

  identity(): Isometry {
    return new Matrix3();
  }

  originMap(p: Point): Isometry {
    const rho = Math.hypot(p.y, p.z);
    if (rho < 1e-14) return new Matrix3();
    const d = this.distance(this.origin(), p);
    return originBoost(this.k, p.y / rho, p.z / rho, d);
  }

  transvection(p: Point, v: Tangent, t = 1): Isometry {
    const Mp = this.originMap(p);
    const Minv = Mp.clone().invert();
    const vo = v.clone().applyMatrix3(Minv); // the tangent carried back to the origin
    const len = Math.hypot(vo.y, vo.z); // = |v|_g (Minv preserves the metric)
    if (len < 1e-14) return new Matrix3();
    const B = originBoost(this.k, vo.y / len, vo.z / len, len * t);
    return Mp.clone().multiply(B).multiply(Minv);
  }

  // PolarBase — revolution about the origin (e.g. when this is a product's base).
  polar(r: number, theta: number): Point {
    return this.exp(this.origin(), new Vector3(0, Math.cos(theta), Math.sin(theta)), r);
  }

  rotateAboutOrigin(angle: number): Isometry {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return new Matrix3().set(1, 0, 0, 0, c, -s, 0, s, c);
  }

  // Base polar metric dr² + sn_k(r)² dθ².
  circumRadius(r: number): number {
    return snk(this.k, r);
  }

  radiusForCircum(b: number): number {
    return asnk(this.k, b);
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
