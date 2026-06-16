import { Vector3, Vector4, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import { Euclidean3 } from '../../geometry/Euclidean3';

/**
 * The standard model of E³: space is its own picture. The embedding is
 * isometric, so the conformal factor is 1 everywhere.
 */
export class EuclideanSpace implements Model<Vector4> {
  readonly name = 'Euclidean space';
  readonly renderDim = 3;
  readonly domain: Domain = { kind: 'plane' };
  readonly geometry: Euclidean3;

  constructor(geometry: Euclidean3) {
    this.geometry = geometry;
  }

  project(p: Vector4): Vector3 {
    return new Vector3(p.x, p.y, p.z);
  }

  unproject(x: Vector3): Vector4 {
    return new Vector4(x.x, x.y, x.z, 1);
  }

  scaleAt(): number {
    return 1;
  }

  jacobianAt(): Matrix3 {
    return new Matrix3();
  }
}
