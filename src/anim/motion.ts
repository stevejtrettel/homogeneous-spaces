import type { Geometry } from '../geometry/types';
import { axisRotation } from '../geometry/capabilities';
import { isSymmetric } from '../geometry/capabilities';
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
 * Geodesic flow: the transvection along the geodesic through `p` with tangent
 * `v`, by parameter `t`. Applied as a pose it slides an object along that
 * geodesic (distance per unit time = |v|). Compose with an easing/pingpong on
 * the time argument for back-and-forth motion.
 *
 * This is an isometry only in SYMMETRIC spaces, so it throws for spaces that are
 * homogeneous but not symmetric (e.g. the BCV geometries with τ≠0). Use `spin`
 * (rotation about the axis) or `glideTo` (group translation) there instead.
 */
export function flowAlong<P, I>(geom: Geometry<P, I>, p: P, v: P): (t: number) => I {
  if (!isSymmetric<P, I>(geom)) {
    throw new Error(
      `flowAlong: "${geom.kind}" is not a symmetric space, so transvection along a geodesic is not an isometry. Use spin() or glideTo() instead.`,
    );
  }
  return (t) => geom.transvection(p, v, t);
}

/**
 * Group glide: the isometry sending `p` to `exp(p, v, t)`, built from the group
 * law (`originMap` + composition). Unlike `flowAlong` this is an isometry for
 * EVERY homogeneous space — the right tool for translating objects in
 * non-symmetric geometries. (In a symmetric space it agrees with `flowAlong`
 * only up to the holonomy of parallel transport, but it always moves `p`
 * correctly.)
 */
export function glideTo<P, I>(geom: Geometry<P, I>, p: P, v: P): (t: number) => I {
  const fromP = geom.inverse(geom.originMap(p));
  return (t) => geom.compose(geom.originMap(geom.exp(p, v, t)), fromP);
}

/**
 * Spin: rotation about the geometry's canonical axis at `rate` radians/second.
 * `rate` may be a live getter (e.g. `() => ui.rate`) for a tunable control.
 */
export function spin<P>(geom: Geometry<P, any>, rate: number | (() => number)): (time: number) => any {
  const r = typeof rate === 'function' ? rate : () => rate;
  return (time) => axisRotation(geom, r() * time);
}
