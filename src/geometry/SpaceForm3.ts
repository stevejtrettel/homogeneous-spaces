import { Vector4, Matrix4 } from 'three';
import { snk, csk, asnk } from '../math/curvatureTrig';
import { tangentSpanFromQuadric } from './tangents';
import { givens4 } from '../math/rotation';
import type { Symmetric, RevolutionMetric, Cylindrical } from './capabilities';
import type { Geometry } from './types';

/**
 * The simply-connected complete 3-space of constant curvature `k`, for ANY real
 * `k`, as one geometry. `SpaceForm3(1)` is the unit 3-sphere, `(0)` Euclidean R³,
 * `(−1)` hyperbolic ℍ³ — the 3D twin of `SpaceForm2`.
 *
 * Cayley–Klein model: a point is a `Vector4` `p = (p₀, p⃗)` on `B_k(p,p)=1` of the
 * form `B_k(a,b) = a₀b₀ + k·(a⃗·b⃗)` (an ellipsoid for k>0 → sphere, the affine
 * hyperplane p₀=1 for k=0 → R³, a hyperboloid for k<0 → ℍ³). Isometries are
 * `Matrix4`s preserving B_k; the group contracts continuously to the Euclidean
 * group as k→0. The metric is `B_k/k` on the tangent space, written k-free, and
 * geodesics/transvections use sn_k/cs_k. See math/curvatureTrig.ts and SpaceForm2.
 *
 * It also implements `RevolutionMetric` with `W(r)=sn_k(r)`, `V(r)=cs_k(r)` about
 * the geodesic through the origin in the first spatial direction — so the surface-
 * of-revolution machinery (pseudosphere etc.) works at continuous k.
 */
const NEAR_ZERO = 1e-9;

/** The B_k-isometry flowing from the origin a distance σ in the spatial direction
 *  ω̂ (a Euclidean-unit 3-vector). Block `[[cs,−k·sn],[sn,cs]]` in the {o, ω̂}
 *  plane, identity elsewhere; at k=0 it is the Euclidean translation by σ·ω̂. */
function originBoost(k: number, omega: { y: number; z: number; w: number }, sigma: number): Matrix4 {
  const cs = csk(k, sigma);
  const sn = snk(k, sigma);
  const map = (p: Vector4): Vector4 => {
    const dot = omega.y * p.y + omega.z * p.z + omega.w * p.w; // ω̂ · p⃗
    const x = cs * p.x - k * sn * dot;
    const coef = sn * p.x + (cs - 1) * dot;
    return new Vector4(x, p.y + coef * omega.y, p.z + coef * omega.z, p.w + coef * omega.w);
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

export class SpaceForm3 implements Geometry<Vector4, Matrix4>, Symmetric<Vector4, Matrix4>, RevolutionMetric<Vector4, Matrix4> {
  readonly dim = 3;
  readonly kind = 'spaceform';
  readonly curvature: number;
  private readonly k: number;

  constructor(k = 0) {
    this.curvature = k;
    this.k = k;
  }

  private bk(a: Vector4, b: Vector4): number {
    return a.x * b.x + this.k * (a.y * b.y + a.z * b.z + a.w * b.w);
  }

  origin(): Vector4 {
    return new Vector4(1, 0, 0, 0);
  }

  normalize(p: Vector4): Vector4 {
    if (Math.abs(this.k) < NEAR_ZERO) return new Vector4(1, p.y, p.z, p.w);
    return p.clone().multiplyScalar(1 / Math.sqrt(this.bk(p, p)));
  }

  metric(_p: Vector4, u: Vector4, v: Vector4): number {
    const spatial = u.y * v.y + u.z * v.z + u.w * v.w;
    if (Math.abs(this.k) < NEAR_ZERO) return spatial;
    return (u.x * v.x) / this.k + spatial;
  }

  frameBasis(p: Vector4): Vector4[] {
    return tangentSpanFromQuadric((a: Vector4, b: Vector4) => this.bk(a, b), p);
  }

  distance(p: Vector4, q: Vector4): number {
    const k = this.k;
    const C = this.bk(p, q); // = cs_k(d)
    if (Math.abs(k) < NEAR_ZERO) return q.clone().sub(p).length();
    if (k > 0) return Math.acos(Math.min(1, Math.max(-1, C))) / Math.sqrt(k);
    return Math.acosh(Math.max(1, C)) / Math.sqrt(-k);
  }

  exp(p: Vector4, v: Vector4, t = 1): Vector4 {
    const g2 = this.metric(p, v, v);
    if (g2 <= 1e-20) return p.clone();
    const gn = Math.sqrt(g2);
    const sigma = gn * t;
    const out = p.clone().multiplyScalar(csk(this.k, sigma)).addScaledVector(v, snk(this.k, sigma) / gn);
    return this.normalize(out);
  }

  log(p: Vector4, q: Vector4): Vector4 {
    const d = this.distance(p, q);
    if (d < 1e-12) return new Vector4();
    const C = this.bk(p, q);
    const S = snk(this.k, d);
    return q.clone().addScaledVector(p, -C).multiplyScalar(d / S);
  }

  geodesic(p: Vector4, q: Vector4): (t: number) => Vector4 {
    const v = this.log(p, q);
    return (t: number) => this.exp(p, v, t);
  }

  identity(): Matrix4 {
    return new Matrix4();
  }

  originMap(p: Vector4): Matrix4 {
    const rho = Math.hypot(p.y, p.z, p.w);
    if (rho < 1e-14) return new Matrix4();
    const d = this.distance(this.origin(), p);
    return originBoost(this.k, { y: p.y / rho, z: p.z / rho, w: p.w / rho }, d);
  }

  transvection(p: Vector4, v: Vector4, t = 1): Matrix4 {
    const Mp = this.originMap(p);
    const Minv = Mp.clone().invert();
    const vo = v.clone().applyMatrix4(Minv); // the tangent carried back to the origin
    const len = Math.hypot(vo.y, vo.z, vo.w); // = |v|_g
    if (len < 1e-14) return new Matrix4();
    const B = originBoost(this.k, { y: vo.y / len, z: vo.z / len, w: vo.w / len }, len * t);
    return Mp.clone().multiply(B).multiply(Minv);
  }

  // Revolvable / RevolutionMetric: revolve about the geodesic through the origin in
  // the first spatial direction T=(0,1,0,0). In closed form the cylindrical point is
  //   (cs_k(h)cs_k(r), sn_k(h)cs_k(r), sn_k(r)cosθ, sn_k(r)sinθ),
  // whose metric is dr² + sn_k(r)² dθ² + cs_k(r)² dh².
  cylindrical(): Cylindrical<Vector4> {
    const k = this.k;
    return {
      point: (r, theta, h) => {
        const cr = csk(k, r), sr = snk(k, r), ch = csk(k, h), sh = snk(k, h);
        return new Vector4(ch * cr, sh * cr, sr * Math.cos(theta), sr * Math.sin(theta));
      },
    };
  }

  axisRotation(angle: number): Matrix4 {
    return givens4(2, 3, angle); // rotate the (z, w) spatial plane, fixing the axis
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

  apply(g: Matrix4, p: Vector4): Vector4 {
    return p.clone().applyMatrix4(g);
  }

  compose(g: Matrix4, h: Matrix4): Matrix4 {
    return g.clone().multiply(h);
  }

  inverse(g: Matrix4): Matrix4 {
    return g.clone().invert();
  }
}
