import { Vector3, Matrix3 } from 'three';
import type { Geometry, Point, Tangent, Isometry } from './types';

/**
 * The Euclidean plane E² (curvature k = 0).
 *
 * Canonical model: homogeneous coordinates (x, y, 1) so that the Euclidean
 * group acts by 3×3 affine matrices (translations and rotations), uniform with
 * the linear isometries of the curved geometries. Geodesics are straight lines.
 */
export class Euclidean2 implements Geometry {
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

  translation(_p: Point, v: Tangent, t = 1): Isometry {
    return new Matrix3().set(
      1, 0, t * v.x,
      0, 1, t * v.y,
      0, 0, 1,
    );
  }

  apply(g: Isometry, p: Point): Point {
    return p.clone().applyMatrix3(g);
  }

  compose(g: Isometry, h: Isometry): Isometry {
    return g.clone().multiply(h);
  }
}
