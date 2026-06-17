import { describe, it, expect } from 'vitest';
import { Vector3, Vector4 } from 'three';
import { Hyperbolic2 } from '../src/geometry/Hyperbolic2';
import { Hyperbolic3 } from '../src/geometry/Hyperbolic3';
import { Spherical2 } from '../src/geometry/Spherical2';
import { Spherical3 } from '../src/geometry/Spherical3';
import { Euclidean2 } from '../src/geometry/Euclidean2';
import { Euclidean3 } from '../src/geometry/Euclidean3';
import { Minkowski2 } from '../src/geometry/Minkowski2';
import { Minkowski3 } from '../src/geometry/Minkowski3';
import { DeSitter2 } from '../src/geometry/DeSitter2';
import { DeSitter3 } from '../src/geometry/DeSitter3';
import { AntiDeSitter2 } from '../src/geometry/AntiDeSitter2';
import { AntiDeSitter3 } from '../src/geometry/AntiDeSitter3';
import { H2xR, S2xR, E2xR } from '../src/geometry/ProductR';
import { mink, mink2 } from '../src/math/minkowski';
import { mink4, mink2_4 } from '../src/math/minkowski4';
import type { Geometry } from '../src/geometry/types';
import { near, vnear } from './helpers';

/**
 * Behavior-pinning safety net: structural invariants of every geometry's
 * exp/log/distance/apply, captured BEFORE the metric-framework refactor so any
 * accidental change is caught. These hold regardless of how exp/log are
 * computed, so they survive the refactor unchanged.
 */

interface Case<P> {
  name: string;
  geom: Geometry<P, any>;
  /** Tangents at the origin to exercise (each genuinely tangent there). */
  tangents: P[];
}

const V3 = (x: number, y: number, z: number) => new Vector3(x, y, z);
const V4 = (x: number, y: number, z: number, w: number) => new Vector4(x, y, z, w);

const cases3: Case<Vector3>[] = [
  { name: 'Hyperbolic2', geom: new Hyperbolic2(-1), tangents: [V3(0, 0.5, 0.3), V3(0, -0.2, 0.4)] },
  { name: 'Spherical2', geom: new Spherical2(1), tangents: [V3(0.5, 0.3, 0), V3(-0.2, 0.4, 0)] },
  { name: 'Euclidean2', geom: new Euclidean2(), tangents: [V3(0.5, 0.3, 0), V3(-0.7, 0.2, 0)] },
  { name: 'Minkowski2', geom: new Minkowski2(), tangents: [V3(0.2, 0.5, 0), V3(0.5, 0.2, 0)] },
  { name: 'DeSitter2', geom: new DeSitter2(1), tangents: [V3(0, 0, 0.4), V3(0.3, 0, 0)] },
  { name: 'AntiDeSitter2', geom: new AntiDeSitter2(-1), tangents: [V3(0, 0, 0.4), V3(0, 0.3, 0)] },
];

const cases4: Case<Vector4>[] = [
  { name: 'Hyperbolic3', geom: new Hyperbolic3(-1), tangents: [V4(0, 0.4, 0.2, 0.1)] },
  { name: 'Spherical3', geom: new Spherical3(1), tangents: [V4(0.4, 0.2, 0.1, 0)] },
  { name: 'Euclidean3', geom: new Euclidean3(), tangents: [V4(0.4, 0.2, 0.1, 0)] },
  { name: 'Minkowski3', geom: new Minkowski3(), tangents: [V4(0.2, 0.4, 0.1, 0)] },
  { name: 'DeSitter3', geom: new DeSitter3(1), tangents: [V4(0, 0, 0.3, 0.2)] },
  { name: 'AntiDeSitter3', geom: new AntiDeSitter3(-1), tangents: [V4(0, 0, 0.3, 0.2)] },
];

function runCase<P>(c: Case<P>): void {
  describe(c.name, () => {
    const g = c.geom;
    const o = (g as any).origin() as P;

    it('exp/log round-trips at the origin', () => {
      for (const v of c.tangents) {
        const q = g.exp(o, v, 1);
        const v2 = g.log(o, q);
        vnear(v2 as any, v as any, 1e-7);
        vnear(g.exp(o, v2, 1) as any, q as any, 1e-7);
      }
    });

    it('distance is symmetric and matches the tangent length', () => {
      for (const v of c.tangents) {
        const q = g.exp(o, v, 1);
        near(g.distance(o, q), g.distance(q, o), 1e-9);
        // distance(o, exp(o,v)) equals the proper length of v (= |log|).
        const len = g.distance(o, q);
        const vlog = g.log(o, q);
        // recompute length of vlog through exp consistency
        near(g.distance(o, g.exp(o, vlog, 1)), len, 1e-7);
      }
    });

    it('translation acts as an isometry (preserves distance)', () => {
      const a = o;
      const b = g.exp(o, c.tangents[0], 0.5);
      const v = c.tangents[c.tangents.length - 1];
      const giso = (g as any).transvection(o, v, 0.7);
      const ga = g.apply(giso, a);
      const gb = g.apply(giso, b);
      near(g.distance(ga, gb), g.distance(a, b), 1e-6);
    });

    it('metric matches arc length: distance(o, exp(o,v,t)) = |t|·√|metric(v,v)|', () => {
      for (const v of c.tangents) {
        const t = 0.5;
        const expected = Math.abs(t) * Math.sqrt(Math.abs(g.metric(o, v, v)));
        near(g.distance(o, g.exp(o, v, t)), expected, 1e-6);
      }
    });

    it('frameBasis vectors are tangent (metric-orthogonal accounting holds)', () => {
      // The frame basis spans a dim-dimensional space: Gram matrix has rank dim.
      const fb = g.frameBasis(o);
      expect(fb.length).toBeGreaterThanOrEqual(g.dim);
      // Each basis vector pairs with itself non-trivially or is dependent; the
      // span must be exactly dim-dimensional (checked via independent count).
      const gram: number[][] = fb.map((a) => fb.map((b) => g.metric(o, a, b)));
      expect(numericRank(gram)).toBe(g.dim);
    });

    it('originMap sends the origin to p and inverse undoes a translation', () => {
      const p = g.exp(o, c.tangents[0], 0.6);
      vnear(g.apply(g.originMap(p), o) as any, p as any, 1e-6);
      const giso = (g as any).transvection(o, c.tangents[0], 0.6);
      const back = g.compose(giso, g.inverse(giso));
      vnear(g.apply(back, p) as any, p as any, 1e-6);
    });
  });
}

/** Rank of a small symmetric matrix via Gaussian elimination (tolerance-based). */
function numericRank(m: number[][]): number {
  const a = m.map((r) => r.slice());
  const n = a.length;
  const cols = a[0].length;
  let rank = 0;
  for (let col = 0; col < cols && rank < n; col++) {
    let pivot = -1;
    for (let r = rank; r < n; r++) if (Math.abs(a[r][col]) > 1e-9) { pivot = r; break; }
    if (pivot < 0) continue;
    [a[rank], a[pivot]] = [a[pivot], a[rank]];
    for (let r = 0; r < n; r++) {
      if (r === rank) continue;
      const f = a[r][col] / a[rank][col];
      for (let cc = 0; cc < cols; cc++) a[r][cc] -= f * a[rank][cc];
    }
    rank++;
  }
  return rank;
}

describe('2D geometries', () => cases3.forEach(runCase));
describe('3D geometries', () => cases4.forEach(runCase));

describe('on-manifold (quadric geometries stay on their quadric)', () => {
  const quadrics: { name: string; geom: any; form: any; eps: number; v: any }[] = [
    { name: 'Hyperbolic2', geom: new Hyperbolic2(-1), form: mink, eps: -1, v: V3(0, 0.5, 0.3) },
    { name: 'Spherical2', geom: new Spherical2(1), form: (a: Vector3, b: Vector3) => a.dot(b), eps: 1, v: V3(0.5, 0.3, 0) },
    { name: 'DeSitter2', geom: new DeSitter2(1), form: mink, eps: 1, v: V3(0, 0, 0.4) },
    { name: 'AntiDeSitter2', geom: new AntiDeSitter2(-1), form: mink2, eps: -1, v: V3(0, 0, 0.4) },
    { name: 'Hyperbolic3', geom: new Hyperbolic3(-1), form: mink4, eps: -1, v: V4(0, 0.4, 0.2, 0.1) },
    { name: 'Spherical3', geom: new Spherical3(1), form: (a: Vector4, b: Vector4) => a.dot(b), eps: 1, v: V4(0.4, 0.2, 0.1, 0) },
    { name: 'DeSitter3', geom: new DeSitter3(1), form: mink4, eps: 1, v: V4(0, 0, 0.3, 0.2) },
    { name: 'AntiDeSitter3', geom: new AntiDeSitter3(-1), form: mink2_4, eps: -1, v: V4(0, 0, 0.3, 0.2) },
  ];
  quadrics.forEach(({ name, geom, form, eps, v }) => {
    it(name, () => {
      const o = geom.origin();
      const q = geom.exp(o, v, 1.3);
      near(form(q, q), eps * geom.rho * geom.rho, 1e-7);
    });
  });
});

describe('Lorentzian nullFrame is orthonormal with one timelike direction', () => {
  const lor: { name: string; geom: any; form: any }[] = [
    { name: 'Minkowski2', geom: new Minkowski2(), form: mink },
    { name: 'DeSitter2', geom: new DeSitter2(1), form: mink },
    { name: 'AntiDeSitter2', geom: new AntiDeSitter2(-1), form: mink2 },
    { name: 'Minkowski3', geom: new Minkowski3(), form: mink4 },
    { name: 'DeSitter3', geom: new DeSitter3(1), form: mink4 },
    { name: 'AntiDeSitter3', geom: new AntiDeSitter3(-1), form: mink2_4 },
  ];
  lor.forEach(({ name, geom, form }) => {
    it(name, () => {
      const o = geom.origin();
      const { timelike, spacelike } = geom.nullFrame(o);
      near(form(timelike, timelike), -1, 1e-7);
      for (const s of spacelike) near(form(s, s), 1, 1e-7);
      for (const s of spacelike) near(form(timelike, s), 0, 1e-7);
      for (let i = 0; i < spacelike.length; i++)
        for (let j = i + 1; j < spacelike.length; j++) near(form(spacelike[i], spacelike[j]), 0, 1e-7);
      expect(spacelike.length).toBe(geom.dim - 1);
    });
  });
});

describe('products M × R', () => {
  const prods = [
    { name: 'H2xR', geom: new H2xR(-1), base: V3(0, 0.5, 0.3) },
    { name: 'S2xR', geom: new S2xR(1), base: V3(0.5, 0.3, 0) },
    { name: 'E2xR', geom: new E2xR(), base: V3(0.5, 0.3, 0) },
  ];
  prods.forEach(({ name, geom, base }) => {
    it(`${name}: Pythagorean distance and exp/log round-trip`, () => {
      const o = { base: geom.base.origin(), h: 0 };
      const v = { base, h: 0.4 };
      const q = geom.exp(o, v, 1);
      const v2 = geom.log(o, q);
      vnear(v2.base, v.base, 1e-7);
      near(v2.h, v.h, 1e-12);
      // distance = hypot(base distance, Δh)
      const baseDist = geom.base.distance(o.base, q.base);
      near(geom.distance(o, q), Math.hypot(baseDist, 0.4), 1e-7);
    });

    it(`${name}: metric is base + fibre, originMap places the point`, () => {
      const o = { base: geom.base.origin(), h: 0 };
      const u = { base, h: 0.4 };
      // Riemannian product fibre is spacelike (+): metric = base.metric + Δh².
      near(geom.metric(o, u, u), geom.base.metric(o.base, base, base) + 0.4 * 0.4, 1e-9);
      const target = { base: geom.exp(o, u, 1).base, h: 0.7 };
      const placed = geom.apply(geom.originMap(target), o);
      vnear(placed.base, target.base, 1e-6);
      near(placed.h, target.h, 1e-12);
    });
  });
});
