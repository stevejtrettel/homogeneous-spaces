import type { Point } from './types';

/** An orthonormal tangent frame at a point: one timelike vector + (dim−1) spacelike. */
export interface LorentzFrame<P> {
  timelike: P;
  spacelike: P[];
}

/**
 * A geometry with indefinite (Lorentzian) signature. A point's glyph is its
 * infinitesimal light cone, built from this orthonormal tangent frame: the null
 * directions are `timelike ± spacelike[0]` in 2D (the "x") and the circle
 * `timelike + cosφ·spacelike[0] + sinφ·spacelike[1]` in 3D (a double cone). The
 * render backend pushes those directions through the chart.
 */
export interface Lorentzian<P = Point> {
  nullFrame(p: P): LorentzFrame<P>;
}

export function isLorentzian<P>(g: unknown): g is Lorentzian<P> {
  return typeof (g as any)?.nullFrame === 'function';
}
