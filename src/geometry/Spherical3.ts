import { Vector4, Matrix4 } from 'three';
import { expQuadric4, logQuadric4, transvection4 } from '../math/quadric4';
import { tangentSpanFromQuadric } from './tangents';
import { givens4 } from '../math/rotation';
import type { Symmetric, RevolutionMetric, Cylindrical } from './capabilities';
import type { Geometry } from './types';

/** The Euclidean ambient form: S³(k) is the quadric ⟨x,x⟩ = +ρ² in R⁴ (ε = +1). */
const dot4 = (a: Vector4, b: Vector4): number => a.dot(b);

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
    return tangentSpanFromQuadric(dot4, p);
  }

  exp(p: Vector4, v: Vector4, t = 1): Vector4 {
    return expQuadric4(dot4, 1, this.rho, p, v, t);
  }

  log(p: Vector4, q: Vector4): Vector4 {
    return logQuadric4(dot4, 1, this.rho, p, q);
  }

  geodesic(p: Vector4, q: Vector4): (t: number) => Vector4 {
    const v = this.log(p, q);
    return (t: number) => this.exp(p, v, t);
  }

  identity(): Matrix4 {
    return new Matrix4();
  }

  transvection(p: Vector4, v: Vector4, t = 1): Matrix4 {
    return transvection4(dot4, this.rho, p, v, t);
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
