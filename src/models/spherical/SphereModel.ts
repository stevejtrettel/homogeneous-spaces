import { Vector3, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import type { Point } from '../../geometry/types';
import { Spherical2 } from '../../geometry/Spherical2';

/**
 * The "globe" model: the canonical sphere drawn directly in R³ (renderDim 3).
 * The embedding is isometric (scaleAt = 1), so points and great-circle
 * geodesics render at true intrinsic size on the surface of the sphere.
 */
export class SphereModel implements Model<Vector3> {
  readonly name = 'Sphere (3D)';
  readonly renderDim = 3;
  readonly domain: Domain;
  readonly geometry: Spherical2;

  constructor(geometry: Spherical2) {
    this.geometry = geometry;
    this.domain = { kind: 'sphere', radius: geometry.rho };
  }

  project(p: Point): Vector3 {
    return p.clone();
  }

  unproject(x: Vector3): Point {
    return x.clone().setLength(this.geometry.rho);
  }

  scaleAt(): number {
    return 1;
  }

  jacobianAt(): Matrix3 {
    return new Matrix3();
  }
}
