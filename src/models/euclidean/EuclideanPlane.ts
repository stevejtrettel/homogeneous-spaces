import { Vector3, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import type { Point } from '../../geometry/types';
import { Euclidean2 } from '../../geometry/Euclidean2';

/**
 * The standard model of E²: the plane is its own picture. The embedding is
 * isometric, so the conformal factor is 1 everywhere.
 */
export class EuclideanPlane implements Model<Vector3> {
  readonly name = 'Euclidean plane';
  readonly renderDim = 2;
  readonly domain: Domain = { kind: 'plane' };
  readonly geometry: Euclidean2;

  constructor(geometry: Euclidean2) {
    this.geometry = geometry;
  }

  project(p: Point): Vector3 {
    return new Vector3(p.x, p.y, 0);
  }

  unproject(x: Vector3): Point {
    return new Vector3(x.x, x.y, 1);
  }

  scaleAt(): number {
    return 1;
  }

  jacobianAt(): Matrix3 {
    return new Matrix3();
  }
}
