import { Vector3, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import { Minkowski2 } from '../../geometry/Minkowski2';

/**
 * The conformal (inertial) chart of Minkowski space: time vertical, space
 * horizontal. It is isometric (scaleAt = 1) and null lines are at ±45°
 * everywhere — the upright light cone.
 */
export class MinkowskiPlane implements Model<Vector3> {
  readonly name = 'Minkowski plane';
  readonly renderDim = 2;
  readonly domain: Domain = { kind: 'plane' };
  readonly geometry: Minkowski2;

  constructor(geometry: Minkowski2) {
    this.geometry = geometry;
  }

  project(p: Vector3): Vector3 {
    // p = (t, x, 1) → render (X = x, Y = t).
    return new Vector3(p.y, p.x, 0);
  }

  unproject(r: Vector3): Vector3 {
    return new Vector3(r.y, r.x, 1);
  }

  scaleAt(): number {
    return 1;
  }

  jacobianAt(): Matrix3 {
    return new Matrix3();
  }
}
