// Intrinsic geometric constructions — geometry-agnostic curves built from the
// Geometry interface alone (orthonormal frames + exp), so one definition draws
// the right thing in every geometry. The first: geodesic circles.
//
// These return model-agnostic `GeoCurve`s; a Panel/MeshBackend projects them
// through whatever chart it holds.

import { Vector3 } from 'three';
import type { Geometry } from '../../src/geometry/types';
import { GeoCurve } from '../../src/primitives/GeoCurve';
import { tangentFrame } from '../../src/geometry/frames';
import { isSymmetric, type Symmetric } from '../../src/geometry/capabilities';

/**
 * The geodesic circle of intrinsic `radius` about `center`: the locus of points
 * at distance `radius`, traced by exponentiating a rotating unit tangent. In S²
 * this is a circle of latitude about the centre, in H² a (correctly-shrinking)
 * hyperbolic circle, in E² an ordinary circle — same formula, different geometry.
 */
export function geodesicCircle(
  geom: Geometry<Vector3, any>,
  radius: number,
  center: Vector3 = geom.origin(),
): GeoCurve<Vector3> {
  const [e1, e2] = tangentFrame(geom, center); // orthonormal under the metric
  return new GeoCurve<Vector3>((t) => polarPoint(geom, center, e1, e2, radius, 2 * Math.PI * t), 0, 1);
}

/**
 * The geodesic-polar point at radius `r`, angle `theta` about `center`, given an
 * orthonormal tangent frame (e1, e2) there: exp(center, r·(cosθ e1 + sinθ e2)).
 * The shared kernel behind both geodesic circles and the polar coordinate surface.
 */
export function polarPoint(
  geom: Geometry<Vector3, any>,
  center: Vector3,
  e1: Vector3,
  e2: Vector3,
  r: number,
  theta: number,
): Vector3 {
  const v = e1.clone().multiplyScalar(r * Math.cos(theta))
    .add(e2.clone().multiplyScalar(r * Math.sin(theta)));
  return geom.exp(center, v);
}

/** A family of concentric geodesic circles (one per radius) about `center`. */
export function geodesicCircles(
  geom: Geometry<Vector3, any>,
  radii: number[],
  center: Vector3 = geom.origin(),
): GeoCurve<Vector3>[] {
  return radii.map((r) => geodesicCircle(geom, r, center));
}

/** `n` evenly-spaced radii in (0, max] — a convenient default circle family. */
export function evenRadii(n: number, max: number): number[] {
  return Array.from({ length: n }, (_, k) => (max * (k + 1)) / n);
}

/** Rescale a tangent to unit length under the metric at `p` (no-op if null). */
function unitTangent(geom: Geometry<Vector3, any>, p: Vector3, v: Vector3): Vector3 {
  const norm = Math.sqrt(Math.abs(geom.metric(p, v, v)));
  return norm > 1e-12 ? v.clone().multiplyScalar(1 / norm) : v.clone();
}

/**
 * A geodesic through `p0` with initial direction `t0`, as arc length `s` runs
 * over [sMin, sMax]: a straight line in E², a diameter/arc in H², a great-circle
 * arc on S² — the same `exp`-of-a-tangent in every geometry.
 */
export function geodesicSegment(
  geom: Geometry<Vector3, any>,
  p0: Vector3,
  t0: Vector3,
  sMin: number,
  sMax: number,
): GeoCurve<Vector3> {
  const dir = unitTangent(geom, p0, t0);
  return new GeoCurve<Vector3>((s) => geom.exp(p0, dir.clone().multiplyScalar(s)), sMin, sMax);
}

/** The unit normal to `dir` at `p`, a fixed +90° rotation in the tangent plane. */
function unitNormal(geom: Geometry<Vector3, any>, p: Vector3, dir: Vector3): Vector3 {
  const [e1, e2] = tangentFrame(geom, p);
  const a = geom.metric(p, dir, e1);
  const b = geom.metric(p, dir, e2);
  return e1.clone().multiplyScalar(-b).add(e2.clone().multiplyScalar(a)); // unit, ⟂ dir
}

/**
 * The curve at constant signed perpendicular distance `dist` from the geodesic
 * (p0, t0): walk distance `dist` along the unit normal off each foot point γ(s).
 * Yields parallel lines in E², hypercycles (boundary-meeting arcs) in H², and
 * small circles flanking a great circle on S². Sign of `dist` picks the side.
 *
 * The normal is a FIXED normal at p0 carried along the geodesic by the space's
 * transvection (geodesic-flow isometry) — i.e. parallel transport. Deriving it
 * instead from a local frame at each point lets the frame's orientation flip
 * mid-curve, sending the curve from one side to the other (a real bug). Needs a
 * symmetric space (all our geometries are).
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

/**
 * A single geodesic ray from `p0` in unit direction `dir`, drawn from the source
 * out to a mutable arc length `extent` (≤ `length`). Animate by setting `extent`
 * and re-rendering — the tube re-samples here, so the ray "grows out" from p0.
 */
export class GeodesicRay {
  readonly length: number;
  extent: number;
  private geom: Geometry<Vector3, any>;
  private p0: Vector3;
  private dir: Vector3;

  constructor(geom: Geometry<Vector3, any>, p0: Vector3, dir: Vector3, length: number) {
    this.geom = geom;
    this.p0 = p0;
    this.dir = dir;
    this.length = length;
    this.extent = length;
  }

  sample(segments = 96): Vector3[] {
    const n = Math.max(2, segments);
    const end = Math.max(this.extent, 1e-3); // never fully degenerate (zero-length tube)
    const pts: Vector3[] = [];
    for (let i = 0; i <= n; i++) {
      pts.push(this.geom.exp(this.p0, this.dir.clone().multiplyScalar((end * i) / n)));
    }
    return pts;
  }
}

/**
 * A thin spray of geodesics from `p0`: `count` rays whose initial directions fan
 * symmetrically across ±`halfAngle` (radians) about `t0`, each of arc length
 * `length`. The Jacobi/geodesic-deviation picture — the rays spread linearly in
 * E², faster in H², and reconverge on S².
 */
export function geodesicSpray(
  geom: Geometry<Vector3, any>,
  p0: Vector3,
  t0: Vector3,
  halfAngle: number,
  count: number,
  length: number,
): GeodesicRay[] {
  const [e1, e2] = tangentFrame(geom, p0);
  const dir0 = unitTangent(geom, p0, t0);
  const base = Math.atan2(geom.metric(p0, dir0, e2), geom.metric(p0, dir0, e1));
  return Array.from({ length: count }, (_, i) => {
    const f = count === 1 ? 0.5 : i / (count - 1);
    const angle = base + (2 * f - 1) * halfAngle;
    const dir = e1.clone().multiplyScalar(Math.cos(angle)).add(e2.clone().multiplyScalar(Math.sin(angle)));
    return new GeodesicRay(geom, p0, dir, length);
  });
}
