import type { Geometry } from '../geometry/types';
import { axisRotation } from '../geometry/surfaces';
import type { AnimateCallback } from '../core/types';

/**
 * Animation tracks and geometry-aware motion builders.
 *
 * A "track" is just an `AnimateCallback` (time, delta) → void; register it with
 * `app.addAnimateCallback(track)`. The builders below produce the time-varying
 * isometries ("poses") and values that the tracks write.
 */

/** Anything with a pose channel (every mesh renderable). */
export interface Poseable {
  setPose(pose: any): void;
}

/** Drive an object's pose from a time → isometry function. */
export function animatePose(obj: Poseable, isoFn: (time: number) => any): AnimateCallback {
  return (time) => obj.setPose(isoFn(time));
}

/** Drive any (reactive) property from a time → value function. */
export function animateProp(obj: any, prop: string, valueFn: (time: number) => any): AnimateCallback {
  return (time) => {
    obj[prop] = valueFn(time);
  };
}

// --- geometry-aware pose builders -------------------------------------------

/**
 * Geodesic flow: the isometry translating along the geodesic through `p` with
 * tangent `v`, by parameter `t`. Applied as a pose it slides an object along
 * that geodesic (distance per unit time = |v|). Compose with an easing/pingpong
 * on the time argument for back-and-forth motion.
 */
export function flowAlong<P, I>(geom: Geometry<P, I>, p: P, v: P): (t: number) => I {
  return (t) => geom.translation(p, v, t);
}

/**
 * Spin: rotation about the geometry's canonical axis at `rate` radians/second.
 * `rate` may be a live getter (e.g. `() => ui.rate`) for a tunable control.
 */
export function spin<P>(geom: Geometry<P, any>, rate: number | (() => number)): (time: number) => any {
  const r = typeof rate === 'function' ? rate : () => rate;
  return (time) => axisRotation(geom, r() * time);
}
