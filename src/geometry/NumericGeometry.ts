import type { Geometry } from './types';
import { expNumeric, logNumeric, distanceNumeric, quadForm, type MetricFn } from '../math/numeric/geodesic';

/**
 * Base class for geometries whose exp/log/distance are computed NUMERICALLY from
 * the metric, rather than in closed form on a quadric. This is the explicit
 * opt-in to the numerical engine: a new homogeneous space (e.g. a BCV geometry —
 * Nil, SL₂~, a Berger sphere) becomes fully functional by supplying
 *
 *   - `metricTensor(x)` — the metric matrix in chart coordinates,
 *   - `coords` / `fromCoords` — point ⇆ chart-coordinate conversion,
 *   - the group structure (`origin`, `originMap`, `apply`, `compose`, `inverse`,
 *     `identity`, `normalize`), which is geometry-specific,
 *
 * and it then gets `exp`, `log`, `distance`, `geodesic`, `metric` and
 * `frameBasis` for free — and therefore frames, light cones, and (if it also
 * implements `Revolvable`) surfaces of revolution, with no further code.
 *
 * Tangent vectors share the point type `P`; `coords`/`fromCoords` apply to both
 * (a chart geometry stores a tangent as a plain coordinate displacement).
 */
export abstract class NumericGeometry<P, I> implements Geometry<P, I> {
  abstract readonly dim: number;
  abstract readonly kind: string;
  abstract readonly curvature: number;

  /** RK4 steps per unit parameter for the geodesic integrator. */
  protected steps = 64;

  /** Chart coordinates of a point (or tangent vector). */
  abstract coords(p: P): number[];
  /** Build a point (or tangent vector) from chart coordinates. */
  abstract fromCoords(x: number[]): P;
  /** The metric matrix gᵢⱼ at the chart point `x`. */
  abstract metricTensor(x: number[]): number[][];

  // Group structure — geometry-specific, supplied by the subclass.
  abstract origin(): P;
  abstract identity(): I;
  abstract originMap(p: P): I;
  abstract apply(g: I, p: P): P;
  abstract compose(g: I, h: I): I;
  abstract inverse(g: I): I;
  abstract normalize(p: P): P;

  private readonly metricFn: MetricFn = (x) => this.metricTensor(x);

  metric(p: P, u: P, v: P): number {
    return quadForm(this.metricTensor(this.coords(p)), this.coords(u), this.coords(v));
  }

  frameBasis(_p: P): P[] {
    return Array.from({ length: this.dim }, (_, i) =>
      this.fromCoords(Array.from({ length: this.dim }, (_, j) => (i === j ? 1 : 0))),
    );
  }

  exp(p: P, v: P, t = 1): P {
    return this.fromCoords(expNumeric(this.metricFn, this.coords(p), this.coords(v), t, this.steps));
  }

  log(p: P, q: P): P {
    return this.fromCoords(logNumeric(this.metricFn, this.coords(p), this.coords(q), this.steps));
  }

  distance(p: P, q: P): number {
    return distanceNumeric(this.metricFn, this.coords(p), this.coords(q), this.steps);
  }

  geodesic(p: P, q: P): (t: number) => P {
    const v = this.log(p, q);
    return (t: number) => this.exp(p, v, t);
  }
}
