import type { Geometry, Point } from '../geometry/types';
import type { Drawable } from './types';

/**
 * The geodesic segment between two points, carrying an intrinsic (geometric)
 * width. Sampling defers to the geometry's geodesic parametrization, so the
 * primitive stays model-agnostic. Generic over the canonical point type `P`.
 */
export class Geodesic<P = Point> implements Drawable<P> {
  geometry: Geometry<P, any>;
  a: P;
  b: P;
  width: number;

  constructor(geometry: Geometry<P, any>, a: P, b: P, width = 0.04) {
    this.geometry = geometry;
    this.a = a;
    this.b = b;
    this.width = width;
  }

  /** A geodesic through `p` in tangent direction `v`, of the given length. */
  static through<P>(geometry: Geometry<P, any>, p: P, v: P, length = 1, width = 0.04): Geodesic<P> {
    return new Geodesic<P>(geometry, p, geometry.exp(p, v, length), width);
  }

  sample(segments = 64): P[] {
    const g = this.geometry.geodesic(this.a, this.b);
    const out: P[] = [];
    for (let i = 0; i <= segments; i++) out.push(g(i / segments));
    return out;
  }
}
