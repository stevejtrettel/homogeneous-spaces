import { describe, it, expect } from 'vitest';
import { Vector3 } from 'three';
import { expNumeric, logNumeric, distanceNumeric, type MetricFn } from '../src/math/numeric/geodesic';
import { NumericGeometry } from '../src/geometry/NumericGeometry';
import { Hyperbolic2 } from '../src/geometry/Hyperbolic2';
import { PoincareDisk } from '../src/models/hyperbolic/PoincareDisk';
import { near, vnear } from './helpers';

/**
 * Validate the numerical geodesic engine against the closed-form geometries —
 * the safety gate the BCV spaces will rely on. If the integrator reproduces
 * hyperbolic distance and flat straight lines, it can be trusted on metrics that
 * have no closed form.
 */

describe('numerical engine vs closed-form hyperbolic plane', () => {
  // Poincaré disk metric of H²(k = −1): ds² = (2/(1−r²))² (dx² + dy²).
  const hypMetric: MetricFn = (x) => {
    const r2 = x[0] * x[0] + x[1] * x[1];
    const f = 2 / (1 - r2);
    const s = f * f;
    return [[s, 0], [0, s]];
  };
  const h2 = new Hyperbolic2(-1);
  const model = new PoincareDisk(h2);
  const toHyperboloid = (x: number[]) => model.unproject(new Vector3(x[0], x[1], 0));

  it('distanceNumeric matches Hyperbolic2.distance', () => {
    const pairs: [number[], number[]][] = [
      [[0, 0], [0.4, 0]],
      [[0.1, 0.2], [-0.3, 0.25]],
      [[0.2, -0.1], [0.45, 0.4]],
    ];
    for (const [p, q] of pairs) {
      const dNum = distanceNumeric(hypMetric, p, q, 96);
      const dExact = h2.distance(toHyperboloid(p), toHyperboloid(q));
      near(dNum, dExact, 2e-3);
    }
  });

  it('radial exp matches the closed-form Poincaré radius tanh(s/2)', () => {
    // From the origin along (a, 0): metric speed = 2a, so after t=1 the proper
    // distance is s = 2a and the disk radius is tanh(s/2) = tanh(a).
    const a = 0.35;
    const end = expNumeric(hypMetric, [0, 0], [a, 0], 1, 128);
    near(end[0], Math.tanh(a), 1e-3);
    near(end[1], 0, 1e-6);
  });

  it('log is the inverse of exp', () => {
    const p = [0.1, -0.15];
    const q = [0.3, 0.2];
    const v = logNumeric(hypMetric, p, q, 96);
    const back = expNumeric(hypMetric, p, v, 1, 96);
    near(back[0], q[0], 1e-4);
    near(back[1], q[1], 1e-4);
  });
});

/** A minimal NumericGeometry: flat R³ with translations, to smoke-test the base class. */
class FlatR3 extends NumericGeometry<Vector3, Vector3> {
  readonly dim = 3;
  readonly kind = 'flat-numeric';
  readonly curvature = 0;
  coords(p: Vector3): number[] { return [p.x, p.y, p.z]; }
  fromCoords(x: number[]): Vector3 { return new Vector3(x[0], x[1], x[2]); }
  metricTensor(): number[][] { return [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; }
  origin(): Vector3 { return new Vector3(0, 0, 0); }
  identity(): Vector3 { return new Vector3(0, 0, 0); }
  originMap(p: Vector3): Vector3 { return p.clone(); }
  apply(g: Vector3, p: Vector3): Vector3 { return p.clone().add(g); }
  compose(g: Vector3, h: Vector3): Vector3 { return g.clone().add(h); }
  inverse(g: Vector3): Vector3 { return g.clone().multiplyScalar(-1); }
  normalize(p: Vector3): Vector3 { return p.clone(); }
}

describe('NumericGeometry base class (flat R³ smoke test)', () => {
  const g = new FlatR3();
  const o = g.origin();
  const v = new Vector3(0.4, -0.2, 0.3);

  it('exp is a straight line and log inverts it', () => {
    const q = g.exp(o, v, 1);
    vnear(q, new Vector3(0.4, -0.2, 0.3), 1e-6);
    vnear(g.log(o, q), v, 1e-5);
  });

  it('distance is Euclidean and metric/frameBasis are sane', () => {
    const q = g.exp(o, v, 1);
    near(g.distance(o, q), v.length(), 1e-5);
    near(g.metric(o, v, v), v.lengthSq(), 1e-12);
    expect(g.frameBasis(o).length).toBe(3);
  });

  it('originMap places the origin and inverse undoes it', () => {
    const p = new Vector3(1, 2, 3);
    vnear(g.apply(g.originMap(p), o), p, 1e-12);
    vnear(g.apply(g.compose(g.originMap(p), g.inverse(g.originMap(p))), p), p, 1e-12);
  });
});
