// Fermi (tube) coordinates around a geodesic, and the equidistant curves they
// generate. The normal is a FIXED normal at the base point carried along the
// geodesic by the space's transvection (parallel transport) — so it never flips
// orientation mid-curve. Needs a symmetric space (all our geometries are).

import { Vector3 } from 'three';
import type { Geometry } from '../geometry/types';
import { GeoCurve } from '../primitives/GeoCurve';
import { type Symmetric, isSymmetric } from '../geometry/capabilities';
import { unitTangent, unitNormal, geodesicSegment } from './geodesics';

/** Precomputed data for the Fermi (tube) coordinates around a geodesic (p0, t0). */
export interface FermiSetup {
  dir: Vector3;
  q0: Vector3;
}

/**
 * Set up Fermi coordinates around the geodesic through (p0, t0): a unit geodesic
 * direction and a fixed neighbour `q0` one ε-step along the unit normal — which
 * `fermiPoint` parallel-transports along the geodesic. Needs a symmetric space.
 */
export function fermiSetup(geom: Geometry<Vector3, any>, p0: Vector3, t0: Vector3): FermiSetup {
  if (!isSymmetric(geom)) throw new Error('fermiSetup: needs a symmetric space (transvection)');
  const dir = unitTangent(geom, p0, t0);
  const q0 = geom.exp(p0, unitNormal(geom, p0, dir).multiplyScalar(1e-3));
  return { dir, q0 };
}

/**
 * The point at Fermi coordinates (s along the geodesic, signed distance d
 * perpendicular). The normal is the fixed normal at p0 carried to γ(s) by the
 * transvection (parallel transport) — continuous in s, so no orientation flip.
 * Shared kernel behind both equidistant curves and the Fermi coordinate surface.
 */
export function fermiPoint(
  geom: Geometry<Vector3, any>,
  p0: Vector3,
  setup: FermiSetup,
  s: number,
  d: number,
): Vector3 {
  const iso = (geom as Geometry<Vector3, any> & Symmetric<Vector3, any>).transvection(p0, setup.dir, s);
  const g = geom.apply(iso, p0); // foot point γ(s)
  const qs = geom.apply(iso, setup.q0); // the neighbour, parallel-transported
  const normal = unitTangent(geom, g, geom.log(g, qs)); // transported unit normal at g
  return geom.exp(g, normal.multiplyScalar(d));
}

/**
 * Fermi coordinates as a function of a POINT: `(s, d)` relative to the geodesic
 * (p0, t0) — s the arc length of the foot along the geodesic, d the signed
 * perpendicular distance. Computed from the ambient inner product (so it's exact
 * and cheap): with n₀ the unit normal and the metric form ⟨·,·⟩,
 *   d = asinh⟨P,n₀⟩  (H²),  asin⟨P,n₀⟩  (S²),  ⟨P,n₀⟩  (E²),
 * and s likewise. Feed this to SurfaceMesh's `coord` so a plain disk/square/
 * sphere can carry the equidistant grid.
 */
export function fermiCoordFn(
  geom: Geometry<Vector3, any>,
  p0: Vector3,
  t0: Vector3,
): (p: Vector3) => [number, number] {
  const dir = unitTangent(geom, p0, t0);
  const n0 = unitNormal(geom, p0, dir);
  const k = geom.curvature;
  const form = (a: Vector3, b: Vector3): number => geom.metric(p0, a, b);
  const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
  return (P: Vector3): [number, number] => {
    const pd = form(P, dir);
    const pn = form(P, n0);
    if (k > 0) return [Math.atan2(pd, form(P, p0)), Math.asin(clamp(pn, -1, 1))]; // spherical
    if (k < 0) return [Math.atanh(clamp(pd / -form(P, p0), -0.999999, 0.999999)), Math.asinh(pn)]; // hyperbolic
    return [pd, pn]; // euclidean
  };
}

/**
 * The curve at constant signed perpendicular distance `dist` from the geodesic
 * (p0, t0): walk distance `dist` along the (parallel-transported) unit normal off
 * each foot point γ(s). Yields parallel lines in E², hypercycles in H², and small
 * circles flanking a great circle on S². Sign of `dist` picks the side.
 */
export function equidistantCurve(
  geom: Geometry<Vector3, any>,
  p0: Vector3,
  t0: Vector3,
  dist: number,
  sMin: number,
  sMax: number,
): GeoCurve<Vector3> {
  const setup = fermiSetup(geom, p0, t0);
  return new GeoCurve<Vector3>((s) => fermiPoint(geom, p0, setup, s, dist), sMin, sMax);
}

/**
 * A geodesic plus its equidistant curves at each distance in `dists`: the
 * `dist = 0` member is the geodesic itself. Pass `signedLevels` for a symmetric
 * spread on both sides.
 */
export function equidistantFamily(
  geom: Geometry<Vector3, any>,
  p0: Vector3,
  t0: Vector3,
  dists: number[],
  sMin: number,
  sMax: number,
): GeoCurve<Vector3>[] {
  return dists.map((d) =>
    d === 0
      ? geodesicSegment(geom, p0, t0, sMin, sMax)
      : equidistantCurve(geom, p0, t0, d, sMin, sMax));
}

/** Symmetric signed levels [-k·step, …, 0, …, k·step] (length 2k+1). */
export function signedLevels(k: number, step: number): number[] {
  const out: number[] = [];
  for (let i = -k; i <= k; i++) out.push(i * step);
  return out;
}
