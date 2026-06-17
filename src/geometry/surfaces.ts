import { Vector3 } from 'three';
import type { Matrix3 } from 'three';
import type { Geometry } from './types';
import { GeoSurface } from '../primitives/GeoSurface';
import { ProductR, type ProductPoint } from './ProductR';
import { planeFrame, tangentFrame } from './frames';
import { isRevolvable, type Cylindrical } from './capabilities';

export type { Cylindrical } from './capabilities';

/**
 * Construction of surfaces in the homogeneous geometries.
 *
 * The headline cases:
 *   - `plane(geom, p, normal)` — a totally-geodesic plane in a 3D constant-
 *     curvature geometry (H³/S³/E³), given a point and a normal direction. It is
 *     exp_p of the tangent 2-plane perpendicular to the normal (geodesics with
 *     velocity in that plane stay in the surface, which is what "totally
 *     geodesic" means).
 *   - `verticalSlice` / `horizontalSlice` — the only totally-geodesic surfaces a
 *     product M × R actually has: a base geodesic × R (a wall) and a base copy at
 *     fixed height (a floor). Tilted "planes" are NOT totally geodesic there.
 */

/** Sweep exp_p over the 2-plane spanned by orthonormal tangents e1, e2. */
function expPatch<P>(geom: Geometry<P, any>, p: P, e1: any, e2: any, extent: number): GeoSurface<P> {
  const f = (u: number, v: number): P =>
    geom.exp(p, e1.clone().multiplyScalar(u).addScaledVector(e2, v) as any, 1);
  return new GeoSurface<P>(f, -extent, extent, -extent, extent);
}

/**
 * A totally-geodesic plane through `p` with the given `normal` direction, in a
 * constant-curvature geometry. `normal` is projected onto the tangent space at
 * `p` and normalized, so any ambient direction works.
 */
export function plane<P>(geom: Geometry<P, any>, p: P, normal: P, extent = 1.3): GeoSurface<P> {
  const [e1, e2] = planeFrame(geom, p, normal);
  return expPatch(geom, p, e1, e2, extent);
}

/** A vertical slice of M × R: the base geodesic p0→p1 swept over [hMin, hMax]. */
export function verticalSlice(
  geom: ProductR<Vector3, Matrix3>,
  baseP0: Vector3,
  baseP1: Vector3,
  hMin = -1,
  hMax = 1,
): GeoSurface<ProductPoint<Vector3>> {
  const baseGeo = geom.base.geodesic(baseP0, baseP1);
  const f = (u: number, v: number): ProductPoint<Vector3> => ({
    base: baseGeo(u),
    h: hMin + v * (hMax - hMin),
  });
  return new GeoSurface(f, 0, 1, 0, 1);
}

/** A horizontal slice of M × R: a totally-geodesic base patch around `baseCenter` at height `h`. */
export function horizontalSlice(
  geom: ProductR<Vector3, Matrix3>,
  baseCenter: Vector3,
  h = 0,
  extent = 1,
): GeoSurface<ProductPoint<Vector3>> {
  const [e1, e2] = tangentFrame(geom.base, baseCenter);
  const f = (u: number, v: number): ProductPoint<Vector3> => ({
    base: geom.base.exp(baseCenter, e1.clone().multiplyScalar(u).addScaledVector(e2, v), 1),
    h,
  });
  return new GeoSurface(f, -extent, extent, -extent, extent);
}

// ----------------------------------------------------------------------------
// Surfaces of revolution
// ----------------------------------------------------------------------------

/**
 * Cylindrical coordinates (r, θ, h) about a geometry's canonical axis:
 *   - h is signed distance ALONG the axis from the origin,
 *   - r is distance FROM the axis (perpendicular),
 *   - θ rotates about the axis.
 *
 * This dispatches to the geometry's own `Revolvable` implementation (each
 * geometry knows where its axis is), and throws for geometries that have no
 * rotational symmetry (e.g. Sol, or any Lorentzian space here) — no guessing.
 */
export function cylindrical<P>(geom: Geometry<P, any>): Cylindrical<P> {
  if (!isRevolvable<P, any>(geom)) {
    throw new Error(`cylindrical: "${geom.kind}" has no rotation axis (not Revolvable); surfaces of revolution are undefined here`);
  }
  return geom.cylindrical();
}

/**
 * The isometry that rotates by `angle` about the geometry's canonical axis —
 * i.e. it sends cyl.point(r, θ, h) ↦ cyl.point(r, θ + angle, h). This is the
 * "spin" used to revolve a profile or animate rotation. Throws for geometries
 * without a rotation axis.
 */
export function axisRotation<P, I = any>(geom: Geometry<P, I>, angle: number): I {
  if (!isRevolvable<P, I>(geom)) {
    throw new Error(`axisRotation: "${geom.kind}" has no rotation axis (not Revolvable)`);
  }
  return geom.axisRotation(angle);
}

export interface RevolutionOptions {
  sMin?: number;
  sMax?: number;
  thetaMax?: number;
}

/**
 * Surface of revolution: revolve a profile curve s ↦ (r, h) — given in the
 * (distance-from-axis, distance-along-axis) coordinates above — around the
 * canonical axis of `geom`.
 */
export function surfaceOfRevolution<P>(
  geom: Geometry<P, any>,
  profile: (s: number) => { r: number; h: number },
  opts: RevolutionOptions = {},
): GeoSurface<P> {
  const cyl = cylindrical<P>(geom);
  const sMin = opts.sMin ?? 0;
  const sMax = opts.sMax ?? 1;
  const thetaMax = opts.thetaMax ?? 2 * Math.PI;
  const f = (s: number, theta: number): P => {
    const c = profile(s);
    return cyl.point(c.r, theta, c.h);
  };
  return new GeoSurface<P>(f, sMin, sMax, 0, thetaMax);
}

