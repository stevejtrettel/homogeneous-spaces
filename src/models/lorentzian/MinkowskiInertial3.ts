import { Vector3, Vector4, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import { Minkowski3 } from '../../geometry/Minkowski3';

/**
 * The inertial chart of Minkowski R^{2,1}, drawn directly in R³: time vertical
 * (Y), space (x, y) in the horizontal plane (X, Z). Isometric (scaleAt = 1); the
 * light cones are round ±45° double cones pointing along time.
 */
export class MinkowskiInertial3 implements Model<Vector4> {
  readonly name = 'Minkowski (inertial)';
  readonly renderDim = 3;
  readonly domain: Domain = { kind: 'plane' };
  readonly geometry: Minkowski3;

  constructor(geometry: Minkowski3) {
    this.geometry = geometry;
  }

  project(p: Vector4): Vector3 {
    // p = (t, x, y, 1) → render (X = x, Y = t, Z = y)
    return new Vector3(p.y, p.x, p.z);
  }

  unproject(r: Vector3): Vector4 {
    return new Vector4(r.y, r.x, r.z, 1);
  }

  scaleAt(): number {
    return 1;
  }

  jacobianAt(): Matrix3 {
    return new Matrix3();
  }
}
