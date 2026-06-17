import { Vector4, Matrix4 } from 'three';
import { tangentSpanFromQuadric } from './tangents';
import { givens4 } from '../math/rotation';
import type { Symmetric, RevolutionMetric, Cylindrical } from './capabilities';
import type { Geometry } from './types';

/** In-plane rotation by `theta` in the orthonormal Euclidean plane (e0, e1) of R^4. */
function planeRotation4(e0: Vector4, e1: Vector4, theta: number): Matrix4 {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const map = (w: Vector4): Vector4 => {
    const a = e0.dot(w);
    const b = e1.dot(w);
    const rest = w.clone().addScaledVector(e0, -a).addScaledVector(e1, -b);
    return rest.addScaledVector(e0, a * c - b * s).addScaledVector(e1, a * s + b * c);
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

/**
 * The round 3-sphere S³(k), k > 0: the sphere of radius ρ = 1/√k in Euclidean
 * R^4 (a point is a Vector4 with |p| = ρ). The 3D analogue of Spherical2;
 * isometries are rotations SO(4). The chart pole is along the .w axis.
 */
export class Spherical3 implements Geometry<Vector4, Matrix4>, Symmetric<Vector4, Matrix4>, RevolutionMetric<Vector4, Matrix4> {
  readonly dim = 3;
  readonly kind = 'spherical';
  readonly curvature: number;
  readonly rho: number;

  constructor(k = 1) {
    if (k <= 0) throw new Error(`Spherical3 requires k > 0 (got ${k})`);
    this.curvature = k;
    this.rho = 1 / Math.sqrt(k);
  }

  origin(): Vector4 {
    return new Vector4(0, 0, 0, this.rho); // the north pole (along w)
  }

  normalize(p: Vector4): Vector4 {
    return p.clone().setLength(this.rho);
  }

  distance(p: Vector4, q: Vector4): number {
    const c = p.dot(q) / (this.rho * this.rho);
    return this.rho * Math.acos(Math.min(1, Math.max(-1, c)));
  }

  metric(_p: Vector4, u: Vector4, v: Vector4): number {
    return u.dot(v);
  }

  frameBasis(p: Vector4): Vector4[] {
    return tangentSpanFromQuadric((a: Vector4, b: Vector4) => a.dot(b), p);
  }

  exp(p: Vector4, v: Vector4, t = 1): Vector4 {
    const s2 = v.lengthSq();
    if (s2 <= 1e-18) return p.clone();
    const s = Math.sqrt(s2) * t;
    const u = v.clone().multiplyScalar(1 / Math.sqrt(s2));
    return p.clone().multiplyScalar(Math.cos(s / this.rho)).addScaledVector(u, this.rho * Math.sin(s / this.rho));
  }

  log(p: Vector4, q: Vector4): Vector4 {
    const d = this.distance(p, q);
    if (d < 1e-12) return new Vector4();
    const sn = this.rho * Math.sin(d / this.rho);
    const u = q.clone().addScaledVector(p, -Math.cos(d / this.rho)).multiplyScalar(1 / sn);
    return u.multiplyScalar(d);
  }

  geodesic(p: Vector4, q: Vector4): (t: number) => Vector4 {
    const v = this.log(p, q);
    return (t: number) => this.exp(p, v, t);
  }

  identity(): Matrix4 {
    return new Matrix4();
  }

  transvection(p: Vector4, v: Vector4, t = 1): Matrix4 {
    const s2 = v.lengthSq();
    if (s2 <= 1e-18) return new Matrix4();
    const u = v.clone().multiplyScalar(1 / Math.sqrt(s2));
    const theta = (Math.sqrt(s2) * t) / this.rho;
    const e0 = p.clone().multiplyScalar(1 / this.rho);
    return planeRotation4(e0, u, theta);
  }

  originMap(p: Vector4): Matrix4 {
    const o = this.origin();
    return this.transvection(o, this.log(o, p), 1);
  }

  // Revolvable: revolve about the great circle in the (x,y) plane (w = 0). Under
  // stereographic projection from the south pole that circle is bounded (the
  // circle of radius ρ), so the axis stays in view — unlike a great circle
  // through the pole, which would project to a line through infinity.
  cylindrical(): Cylindrical<Vector4> {
    const O = new Vector4(this.rho, 0, 0, 0);
    const T = new Vector4(0, 1, 0, 0);
    const N1 = new Vector4(0, 0, 1, 0);
    const N2 = new Vector4(0, 0, 0, 1);
    return {
      point: (r, theta, h) => {
        const F = this.exp(O, T, h);
        const N = N1.clone().multiplyScalar(Math.cos(theta)).addScaledVector(N2, Math.sin(theta));
        return this.exp(F, N, r);
      },
    };
  }

  axisRotation(angle: number): Matrix4 {
    return givens4(2, 3, angle);
  }

  // RevolutionMetric: ds²_cyl = dr² + (ρ sin(r/ρ))² dθ² + (cos(r/ρ))² dh².
  circumRadius(r: number): number {
    return this.rho * Math.sin(r / this.rho);
  }

  axialStretch(r: number): number {
    return Math.cos(r / this.rho);
  }

  radiusForCircum(b: number): number {
    return this.rho * Math.asin(b / this.rho); // NaN if |b| > ρ — not representable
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
