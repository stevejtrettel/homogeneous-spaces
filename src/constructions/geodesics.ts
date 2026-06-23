// Geodesic constructions — model-agnostic drawables built from the Geometry
// interface alone (orthonormal frames + exp/transvection), so one definition
// draws the right thing in every geometry: a straight line in E², a diameter/arc
// in H², a great-circle arc on S². They return `GeoCurve`s; a MeshBackend/Panel
// projects them through whatever chart it holds.

import { Vector3 } from 'three';
import type { Geometry } from '../geometry/types';
import { GeoCurve } from '../primitives/GeoCurve';
import { tangentFrame } from '../geometry/frames';

/** Rescale a tangent to unit length under the metric at `p` (no-op if null). */
export function unitTangent(geom: Geometry<Vector3, any>, p: Vector3, v: Vector3): Vector3 {
  const norm = Math.sqrt(Math.abs(geom.metric(p, v, v)));
  return norm > 1e-12 ? v.clone().multiplyScalar(1 / norm) : v.clone();
}

/** The unit normal to `dir` at `p`, a fixed +90° rotation in the tangent plane. */
export function unitNormal(geom: Geometry<Vector3, any>, p: Vector3, dir: Vector3): Vector3 {
  const [e1, e2] = tangentFrame(geom, p);
  const a = geom.metric(p, dir, e1);
  const b = geom.metric(p, dir, e2);
  return e1.clone().multiplyScalar(-b).add(e2.clone().multiplyScalar(a)); // unit, ⟂ dir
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
