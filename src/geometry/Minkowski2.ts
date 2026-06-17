import { Vector3, Matrix3 } from 'three';
import { mink } from '../math/minkowski';
import { nullFrameFromMetric } from './frames';
import type { Symmetric } from './capabilities';
import type { Geometry } from './types';
import type { Lorentzian } from './lorentzian';

/**
 * Minkowski space R^{1,1}: flat 2D spacetime, the Lorentzian analogue of the
 * Euclidean plane. A point is homogeneous (t, x, 1) with t the time coordinate;
 * the tangent metric is ds² = −dt² + dx², so tangents have a causal character
 * (timelike −, spacelike +, null 0). Geodesics are straight lines; isometries
 * are the Poincaré group (translations + boosts).
 */
export class Minkowski2 implements Geometry<Vector3, Matrix3>, Lorentzian<Vector3>, Symmetric<Vector3, Matrix3> {
  readonly dim = 2;
  readonly kind = 'minkowski';
  readonly curvature = 0;

  origin(): Vector3 {
    return new Vector3(0, 0, 1);
  }

  normalize(p: Vector3): Vector3 {
    return new Vector3(p.x, p.y, 1);
  }

  /** Proper separation magnitude √|−Δt² + Δx²|. */
  distance(p: Vector3, q: Vector3): number {
    return Math.sqrt(Math.abs(this.intervalSq(p, q)));
  }

  /** Signed squared interval −Δt² + Δx² (>0 spacelike, <0 timelike, 0 null). */
  intervalSq(p: Vector3, q: Vector3): number {
    const dt = q.x - p.x;
    const dx = q.y - p.y;
    return -dt * dt + dx * dx;
  }

  metric(_p: Vector3, u: Vector3, v: Vector3): number {
    return mink(u, v);
  }

  frameBasis(_p: Vector3): Vector3[] {
    return [new Vector3(1, 0, 0), new Vector3(0, 1, 0)];
  }

  exp(p: Vector3, v: Vector3, t = 1): Vector3 {
    return new Vector3(p.x + t * v.x, p.y + t * v.y, 1);
  }

  log(p: Vector3, q: Vector3): Vector3 {
    return new Vector3(q.x - p.x, q.y - p.y, 0);
  }

  geodesic(p: Vector3, q: Vector3): (t: number) => Vector3 {
    const v = this.log(p, q);
    return (t: number) => this.exp(p, v, t);
  }

  /** Orthonormal tangent frame: timelike t, spacelike x (null cone = t ± x). */
  nullFrame(p: Vector3): { timelike: Vector3; spacelike: Vector3[] } {
    return nullFrameFromMetric(this, p);
  }

  identity(): Matrix3 {
    return new Matrix3();
  }

  transvection(_p: Vector3, v: Vector3, t = 1): Matrix3 {
    return new Matrix3().set(
      1, 0, t * v.x,
      0, 1, t * v.y,
      0, 0, 1,
    );
  }

  /** Lorentz boost by rapidity φ (an isometry fixing the origin event). */
  boost(phi: number): Matrix3 {
    const ch = Math.cosh(phi);
    const sh = Math.sinh(phi);
    return new Matrix3().set(
      ch, sh, 0,
      sh, ch, 0,
      0, 0, 1,
    );
  }

  originMap(p: Vector3): Matrix3 {
    return new Matrix3().set(
      1, 0, p.x,
      0, 1, p.y,
      0, 0, 1,
    );
  }

  apply(g: Matrix3, p: Vector3): Vector3 {
    return p.clone().applyMatrix3(g);
  }

  compose(g: Matrix3, h: Matrix3): Matrix3 {
    return g.clone().multiply(h);
  }

  inverse(g: Matrix3): Matrix3 {
    return g.clone().invert();
  }
}
