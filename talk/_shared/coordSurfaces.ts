// Surfaces whose parameter domain IS a natural coordinate system, so the
// SurfaceMesh `param` attribute carries those coordinates and a grid shader can
// paint the metric grid directly (see gridMaterial.ts). Same exp/transvection
// kernels as the matching curves in constructions.ts — a circle is a constant-r
// slice of the polar surface; an equidistant curve a constant-d slice of the
// Fermi surface.

import { Vector3 } from 'three';
import type { Geometry } from '../../src/geometry/types';
import { GeoSurface } from '../../src/primitives/GeoSurface';
import { tangentFrame } from '../../src/geometry/frames';
import { polarPoint, fermiSetup, fermiPoint } from './constructions';

/**
 * Geodesic-polar surface about `center`: param = (r, θ), with r ∈ [0, rMax],
 * θ ∈ [0, thetaMax]. Constant-r lines are geodesic circles, constant-θ lines are
 * radial geodesics. A filled disk in E²/H², a polar cap on S².
 */
export function polarSurface(
  geom: Geometry<Vector3, any>,
  center: Vector3,
  rMax: number,
  thetaMax: number = 2 * Math.PI,
): GeoSurface<Vector3> {
  const [e1, e2] = tangentFrame(geom, center);
  return new GeoSurface<Vector3>(
    (r, theta) => polarPoint(geom, center, e1, e2, r, theta),
    0, rMax, 0, thetaMax,
  );
}

/**
 * Fermi (tube) surface about the geodesic (p0, t0): param = (s, d), with s the
 * arc length along the geodesic ∈ [sMin, sMax] and d the signed perpendicular
 * distance ∈ [-dHalf, dHalf]. Constant-d lines are equidistant curves, constant-s
 * lines are the orthogonal geodesics. A strip straddling the geodesic.
 */
export function fermiSurface(
  geom: Geometry<Vector3, any>,
  p0: Vector3,
  t0: Vector3,
  sMin: number,
  sMax: number,
  dHalf: number,
): GeoSurface<Vector3> {
  const setup = fermiSetup(geom, p0, t0);
  return new GeoSurface<Vector3>(
    (s, d) => fermiPoint(geom, p0, setup, s, d),
    sMin, sMax, -dHalf, dHalf,
  );
}

/**
 * A SQUARE patch about `center`: param = (x, y) ∈ [-half, half]² in normal
 * coordinates (exp of x·e1 + y·e2). Used to render the Euclidean plane as a
 * square — its flatness reads at a glance against the round disk and sphere. A
 * polar grid material then paints circles/spokes from these Cartesian coords.
 */
export function squareSurface(
  geom: Geometry<Vector3, any>,
  center: Vector3,
  half: number,
): GeoSurface<Vector3> {
  const [e1, e2] = tangentFrame(geom, center);
  return new GeoSurface<Vector3>(
    (x, y) => geom.exp(center, e1.clone().multiplyScalar(x).add(e2.clone().multiplyScalar(y))),
    -half, half, -half, half,
  );
}
