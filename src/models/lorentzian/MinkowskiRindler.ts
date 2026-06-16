import { Vector3, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import { Minkowski2 } from '../../geometry/Minkowski2';

/**
 * Rindler coordinates on the right wedge (x > |t|): the chart of a uniformly
 * accelerated family of observers. x = ξ·cosh η, t = ξ·sinh η, with ξ > 0 the
 * distance from the horizon and η the rapidity. The metric ds² = −ξ²dη² + dξ²
 * is NON-conformal, so light cones TILT — they tip over toward the horizon
 * ξ → 0. Only events in the right wedge are representable.
 */
export class MinkowskiRindler implements Model<Vector3> {
  readonly name = 'Rindler wedge';
  readonly renderDim = 2;
  readonly domain: Domain = { kind: 'plane' };
  readonly geometry: Minkowski2;

  constructor(geometry: Minkowski2) {
    this.geometry = geometry;
  }

  project(p: Vector3): Vector3 {
    const t = p.x;
    const x = p.y;
    const xi = Math.sqrt(Math.max(1e-9, x * x - t * t));
    const eta = Math.atanh(Math.max(-0.999, Math.min(0.999, t / x)));
    // render (X = ξ, Y = η): space horizontal, rapidity vertical; horizon at X = 0.
    return new Vector3(xi, eta, 0);
  }

  unproject(r: Vector3): Vector3 {
    const xi = r.x;
    const eta = r.y;
    return new Vector3(xi * Math.sinh(eta), xi * Math.cosh(eta), 1);
  }

  scaleAt(): number {
    return 1; // uniform glyph size; the chart's tilt carries the geometry
  }

  jacobianAt(): Matrix3 {
    return new Matrix3();
  }
}
