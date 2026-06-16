import type { Point } from './types';

/**
 * A geometry with indefinite (Lorentzian) signature: at each point the tangent
 * metric has a light cone. A point is no longer just a dot — its glyph is the
 * infinitesimal light cone, drawn from the two null tangent directions.
 */
export interface Lorentzian<P = Point> {
  /**
   * The two null tangent directions at `p` (future-pointing), in canonical
   * coordinates. A render backend pushes these through the chart to draw the
   * light-cone "x"; moving a small step along them stays on the manifold
   * (null geodesics are straight lines on the quadric).
   */
  nullBasis(p: P): [P, P];
}

export function isLorentzian<P>(g: unknown): g is Lorentzian<P> {
  return typeof (g as any)?.nullBasis === 'function';
}
