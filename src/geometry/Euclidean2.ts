import { Vector3, Matrix3 } from 'three';
import { givens3 } from '../math/rotation';
import type { Symmetric, PolarBase } from './capabilities';
import type { Geometry, Point, Tangent, Isometry } from './types';

/**
 * The Euclidean plane E² (curvature k = 0).
 *
 * Canonical model: homogeneous coordinates (x, y, 1) so that the Euclidean
 * group acts by 3×3 affine matrices (translations and rotations), uniform with
 * the linear isometries of the curved geometries. Geodesics are straight lines.
 */
export class Euclidean2 implements Geometry, Symmetric<Point, Isometry>, PolarBase<Point, Isometry> {
  readonly dim = 2;
  readonly kind = 'euclidean';
  readonly curvature = 0;

  origin(): Point {
    return new Vector3(0, 0, 1);
  }

  normalize(p: Point): Point {
    return new Vector3(p.x, p.y, 1);
  }

  distance(p: Point, q: Point): number {
    return Math.hypot(q.x - p.x, q.y - p.y);
  }

  metric(_p: Point, u: Tangent, v: Tangent): number {
    return u.x * v.x + u.y * v.y;
  }

  frameBasis(_p: Point): Tangent[] {
    return [new Vector3(1, 0, 0), new Vector3(0, 1, 0)];
  }

  exp(p: Point, v: Tangent, t = 1): Point {
    return new Vector3(p.x + t * v.x, p.y + t * v.y, 1);
  }

  log(p: Point, q: Point): Tangent {
    return new Vector3(q.x - p.x, q.y - p.y, 0);
  }

  geodesic(p: Point, q: Point): (t: number) => Point {
    const v = this.log(p, q);
    return (t: number) => this.exp(p, v, t);
  }

  identity(): Isometry {
    return new Matrix3();
  }

  transvection(_p: Point, v: Tangent, t = 1): Isometry {
    return new Matrix3().set(
      1, 0, t * v.x,
      0, 1, t * v.y,
      0, 0, 1,
    );
  }

  // PolarBase: revolution about the origin (used when this is a product base).
  polar(r: number, theta: number): Point {
    return new Vector3(r * Math.cos(theta), r * Math.sin(theta), 1);
  }

  rotateAboutOrigin(angle: number): Isometry {
    return givens3(0, 1, angle);
  }

  // Circumradius of the base polar metric dr² + r² dθ².
  circumRadius(r: number): number {
    return r;
  }

  radiusForCircum(b: number): number {
    return b;
  }

  originMap(p: Point): Isometry {
    return new Matrix3().set(
      1, 0, p.x,
      0, 1, p.y,
      0, 0, 1,
    );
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
