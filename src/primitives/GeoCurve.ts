import type { Point } from '../geometry/types';
import type { Drawable } from './types';

/**
 * An arbitrary curve in canonical coordinates: a function t ↦ point over
 * [tMin, tMax], carrying an intrinsic width. Unlike Geodesic this can be any
 * path — e.g. the profile curve of a surface of revolution at θ = 0.
 */
export class GeoCurve<P = Point> implements Drawable<P> {
  f: (t: number) => P;
  tMin: number;
  tMax: number;
  width: number;

  constructor(f: (t: number) => P, tMin = 0, tMax = 1, width = 0.04) {
    this.f = f;
    this.tMin = tMin;
    this.tMax = tMax;
    this.width = width;
  }

  sample(segments = 96): P[] {
    const out: P[] = [];
    for (let i = 0; i <= segments; i++) {
      out.push(this.f(this.tMin + ((this.tMax - this.tMin) * i) / segments));
    }
    return out;
  }
}
