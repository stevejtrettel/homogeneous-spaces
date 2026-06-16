import { Vector4, Matrix4 } from 'three';
import type { Geometry } from './types';

/**
 * Euclidean 3-space E³ (curvature 0), in homogeneous coordinates (x, y, z, 1)
 * so the isometry group acts by 4×4 affine matrices — uniform with the curved
 * 3D geometries. Geodesics are straight lines.
 */
export class Euclidean3 implements Geometry<Vector4, Matrix4> {
  readonly dim = 3;
  readonly kind = 'euclidean';
  readonly curvature = 0;

  origin(): Vector4 {
    return new Vector4(0, 0, 0, 1);
  }

  normalize(p: Vector4): Vector4 {
    return new Vector4(p.x, p.y, p.z, 1);
  }

  distance(p: Vector4, q: Vector4): number {
    return Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z);
  }

  exp(p: Vector4, v: Vector4, t = 1): Vector4 {
    return new Vector4(p.x + t * v.x, p.y + t * v.y, p.z + t * v.z, 1);
  }

  log(p: Vector4, q: Vector4): Vector4 {
    return new Vector4(q.x - p.x, q.y - p.y, q.z - p.z, 0);
  }

  geodesic(p: Vector4, q: Vector4): (t: number) => Vector4 {
    const v = this.log(p, q);
    return (t: number) => this.exp(p, v, t);
  }

  identity(): Matrix4 {
    return new Matrix4();
  }

  translation(_p: Vector4, v: Vector4, t = 1): Matrix4 {
    return new Matrix4().makeTranslation(t * v.x, t * v.y, t * v.z);
  }

  apply(g: Matrix4, p: Vector4): Vector4 {
    return p.clone().applyMatrix4(g);
  }

  compose(g: Matrix4, h: Matrix4): Matrix4 {
    return g.clone().multiply(h);
  }
}
