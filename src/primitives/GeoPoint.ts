import type { Point } from '../geometry/types';
import type { Drawable } from './types';

/** A point of the geometry, carrying an intrinsic (geometric) radius. */
export class GeoPoint<P = Point> implements Drawable<P> {
  p: P;
  radius: number;

  constructor(p: P, radius = 0.12) {
    this.p = p;
    this.radius = radius;
  }

  sample(): P[] {
    return [this.p];
  }
}
