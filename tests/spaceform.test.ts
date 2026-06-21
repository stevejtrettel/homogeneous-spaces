import { describe, it, expect } from 'vitest';
import { Vector3 } from 'three';
import { SpaceForm2 } from '../src/geometry/SpaceForm2';
import { SpaceFormDisk } from '../src/models/SpaceFormDisk';
import { snk, csk, asnk, arck } from '../src/math/curvatureTrig';

const KS = [2, 0.7, 0.05, 0, -0.05, -0.7, -2];
// deterministic pseudo-randoms in [-0.5, 0.5]
const rnd = (n: number): number => ((n * 9301 + 49297) % 233280) / 233280 - 0.5;

describe('curvatureTrig', () => {
  it('satisfies cs² + k·sn² = 1 and sn′ = cs', () => {
    for (const k of KS) for (const s of [0.1, 0.5, 1.3]) {
      expect(csk(k, s) ** 2 + k * snk(k, s) ** 2).toBeCloseTo(1, 10);
      const h = 1e-6;
      expect((snk(k, s + h) - snk(k, s - h)) / (2 * h)).toBeCloseTo(csk(k, s), 6);
    }
  });
  it('asnk and arck invert sn / cs', () => {
    for (const k of KS) for (const s of [0.2, 0.9]) {
      expect(asnk(k, snk(k, s))).toBeCloseTo(s, 9);
      expect(arck(k, snk(k, s), csk(k, s))).toBeCloseTo(s, 9);
    }
  });
  it('is continuous through k = 0', () => {
    for (const s of [0.3, 1.1]) {
      expect(snk(1e-7, s)).toBeCloseTo(s, 6);
      expect(snk(-1e-7, s)).toBeCloseTo(s, 6);
      expect(csk(1e-7, s)).toBeCloseTo(1, 6);
    }
  });
});

describe('SpaceForm2', () => {
  it('a geodesic circle of radius r has circumference 2π·sn_k(r) (curvature = k)', () => {
    for (const k of KS) {
      const G = new SpaceForm2(k);
      const r = 0.6;
      const N = 4000;
      let per = 0;
      let prev = G.polar(r, 0);
      for (let i = 1; i <= N; i++) { const p = G.polar(r, (2 * Math.PI * i) / N); per += G.distance(prev, p); prev = p; }
      expect(per).toBeCloseTo(2 * Math.PI * snk(k, r), 3);
    }
  });

  it('exp / log are mutual inverses', () => {
    for (const k of KS) {
      const G = new SpaceForm2(k);
      for (let t = 0; t < 8; t++) {
        const p = G.exp(G.origin(), new Vector3(0, rnd(t), rnd(t + 10)), 1);
        const q = G.exp(G.origin(), new Vector3(0, rnd(t + 20), rnd(t + 30)), 1);
        const q2 = G.exp(p, G.log(p, q), 1);
        expect(G.distance(q, q2)).toBeLessThan(1e-6);
      }
    }
  });

  it('originMap sends origin → p and is an isometry', () => {
    for (const k of KS) {
      const G = new SpaceForm2(k);
      const p = G.exp(G.origin(), new Vector3(0, 0.4, -0.3), 1);
      const M = G.originMap(p);
      expect(G.distance(G.apply(M, G.origin()), p)).toBeLessThan(1e-6);
      const a = G.exp(G.origin(), new Vector3(0, 0.2, 0.5), 1);
      const b = G.exp(G.origin(), new Vector3(0, -0.3, 0.1), 1);
      expect(G.distance(G.apply(M, a), G.apply(M, b))).toBeCloseTo(G.distance(a, b), 9);
    }
  });

  it('transvection moves along its geodesic by the right amount', () => {
    for (const k of KS) {
      const G = new SpaceForm2(k);
      const v = new Vector3(0, 0.7, 0.2);
      const T = G.transvection(G.origin(), v, 1);
      const moved = G.apply(T, G.origin());
      // transvecting the origin by v should land exactly on exp_o(v).
      expect(G.distance(moved, G.exp(G.origin(), v, 1))).toBeLessThan(1e-6);
    }
  });

  it('matches known geometries at k = 1, 0, −1', () => {
    for (const k of [1, 0, -1]) {
      const G = new SpaceForm2(k);
      expect(G.distance(G.origin(), G.polar(1.0, 0.3))).toBeCloseTo(1.0, 9); // polar radius = distance
    }
    const E = new SpaceForm2(0);
    const p = E.polar(1.0, 0.3);
    expect(p.x).toBeCloseTo(1, 12); // euclidean point is literally (1, cosθ, sinθ)
    expect(Math.hypot(p.y, p.z)).toBeCloseTo(1.0, 9);
    // triangle angle sum: equilateral side ~1.2 → >π (sphere), =π (flat), <π (hyp)
    const sum = (k: number): number => {
      const G = new SpaceForm2(k);
      const R = 0.8;
      const A = G.polar(R, Math.PI / 2), B = G.polar(R, Math.PI / 2 + 2.094), C = G.polar(R, Math.PI / 2 + 4.189);
      const angle = (X: Vector3, Y: Vector3, Z: Vector3): number => {
        const u = G.log(X, Y), w = G.log(X, Z);
        return Math.acos(G.metric(X, u, w) / Math.sqrt(G.metric(X, u, u) * G.metric(X, w, w)));
      };
      return angle(A, B, C) + angle(B, C, A) + angle(C, A, B);
    };
    expect(sum(1)).toBeGreaterThan(Math.PI + 1e-3);
    expect(sum(0)).toBeCloseTo(Math.PI, 6);
    expect(sum(-1)).toBeLessThan(Math.PI - 1e-3);
  });

  it('is continuous in k across 0 (distance)', () => {
    const o = new Vector3(1, 0, 0);
    const dAt = (k: number): number => {
      const G = new SpaceForm2(k);
      const a = G.exp(o, new Vector3(0, 0.3, 0.2), 1);
      const b = G.exp(o, new Vector3(0, -0.2, 0.4), 1);
      return G.distance(a, b);
    };
    expect(dAt(1e-5)).toBeCloseTo(dAt(0), 4);
    expect(dAt(-1e-5)).toBeCloseTo(dAt(0), 4);
  });
});

describe('SpaceFormDisk', () => {
  it('round-trips and keeps the origin at natural scale', () => {
    for (const k of KS) {
      const G = new SpaceForm2(k);
      const M = new SpaceFormDisk(G);
      expect(M.project(G.origin()).length()).toBeCloseTo(0, 12);
      expect(M.scaleAt(G.origin())).toBeCloseTo(1, 12);
      const p = G.exp(G.origin(), new Vector3(0, 0.5, -0.2), 1);
      expect(G.distance(p, M.unproject(M.project(p)))).toBeLessThan(1e-9);
    }
  });

  it('hyperbolic points stay inside the boundary radius 2/√|k|', () => {
    const G = new SpaceForm2(-0.5);
    const M = new SpaceFormDisk(G);
    const far = G.exp(G.origin(), new Vector3(0, 1, 0), 6);
    expect(M.project(far).length()).toBeLessThan(2 / Math.sqrt(0.5));
  });
});
