import { Vector4, Matrix4 } from 'three';
import { givens4 } from '../math/rotation';
import type { Symmetric, RevolutionMetric, Cylindrical } from './capabilities';
import type { Geometry } from './types';

/**
 * Euclidean 3-space E³ (curvature 0), in homogeneous coordinates (x, y, z, 1)
 * so the isometry group acts by 4×4 affine matrices — uniform with the curved
 * 3D geometries. Geodesics are straight lines.
 */
export class Euclidean3 implements Geometry<Vector4, Matrix4>, Symmetric<Vector4, Matrix4>, RevolutionMetric<Vector4, Matrix4> {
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

  metric(_p: Vector4, u: Vector4, v: Vector4): number {
    return u.x * v.x + u.y * v.y + u.z * v.z;
  }

  frameBasis(_p: Vector4): Vector4[] {
    return [new Vector4(1, 0, 0, 0), new Vector4(0, 1, 0, 0), new Vector4(0, 0, 1, 0)];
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

  transvection(_p: Vector4, v: Vector4, t = 1): Matrix4 {
    return new Matrix4().makeTranslation(t * v.x, t * v.y, t * v.z);
  }

  originMap(p: Vector4): Matrix4 {
    return new Matrix4().makeTranslation(p.x, p.y, p.z);
  }

  // Revolvable: revolve about the geodesic axis (the z-axis).
  cylindrical(): Cylindrical<Vector4> {
    return {
      point: (r, theta, h) => new Vector4(r * Math.cos(theta), r * Math.sin(theta), h, 1),
    };
  }

  axisRotation(angle: number): Matrix4 {
    return givens4(0, 1, angle);
  }

  // RevolutionMetric: ds²_cyl = dr² + r² dθ² + dh².
  circumRadius(r: number): number {
    return r;
  }

  axialStretch(_r: number): number {
    return 1;
  }

  radiusForCircum(b: number): number {
    return b;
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
