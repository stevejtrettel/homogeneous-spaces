import { describe, it, expect } from 'vitest';
import { Vector3, Vector4 } from 'three';
import { SpaceForm3 } from '../src/geometry/SpaceForm3';
import { SpaceFormBall3 } from '../src/models/SpaceFormBall3';
import { snk, csk } from '../src/math/curvatureTrig';

const KS = [2, 0.7, 0.05, 0, -0.05, -0.7, -2];
const rnd = (n: number): number => ((n * 9301 + 49297) % 233280) / 233280 - 0.5;
const tan = (n: number): Vector4 => new Vector4(0, rnd(n), rnd(n + 7), rnd(n + 13));

describe('SpaceForm3', () => {
  it('exp / log are mutual inverses', () => {
    for (const k of KS) {
      const G = new SpaceForm3(k);
      for (let t = 0; t < 8; t++) {
        const p = G.exp(G.origin(), tan(t), 1);
        const q = G.exp(G.origin(), tan(t + 30), 1);
        expect(G.distance(q, G.exp(p, G.log(p, q), 1))).toBeLessThan(1e-6);
      }
    }
  });

  it('originMap sends origin → p and is an isometry', () => {
    for (const k of KS) {
      const G = new SpaceForm3(k);
      const p = G.exp(G.origin(), new Vector4(0, 0.4, -0.3, 0.2), 1);
      const M = G.originMap(p);
      expect(G.distance(G.apply(M, G.origin()), p)).toBeLessThan(1e-6);
      const a = G.exp(G.origin(), new Vector4(0, 0.2, 0.5, -0.1), 1);
      const b = G.exp(G.origin(), new Vector4(0, -0.3, 0.1, 0.4), 1);
      expect(G.distance(G.apply(M, a), G.apply(M, b))).toBeCloseTo(G.distance(a, b), 8);
    }
  });

  it('transvection moves the origin to exp_o(v)', () => {
    for (const k of KS) {
      const G = new SpaceForm3(k);
      const v = new Vector4(0, 0.6, 0.2, -0.3);
      const moved = G.apply(G.transvection(G.origin(), v, 1), G.origin());
      expect(G.distance(moved, G.exp(G.origin(), v, 1))).toBeLessThan(1e-6);
    }
  });

  it('RevolutionMetric: a θ-circle at axis-distance r has circumference 2π·sn_k(r)', () => {
    for (const k of KS) {
      const G = new SpaceForm3(k);
      const cyl = G.cylindrical();
      const r = 0.5, h = 0.3, N = 4000;
      let per = 0, prev = cyl.point(r, 0, h);
      for (let i = 1; i <= N; i++) { const p = cyl.point(r, (2 * Math.PI * i) / N, h); per += G.distance(prev, p); prev = p; }
      expect(per).toBeCloseTo(2 * Math.PI * snk(k, r), 3);
      expect(G.circumRadius(r)).toBeCloseTo(snk(k, r), 12);
    }
  });

  it('RevolutionMetric: the along-axis speed is V(r) = cs_k(r)', () => {
    for (const k of KS) {
      const G = new SpaceForm3(k);
      const cyl = G.cylindrical();
      const r = 0.6, dh = 1e-3;
      const speed = G.distance(cyl.point(r, 0, 0), cyl.point(r, 0, dh)) / dh;
      expect(speed).toBeCloseTo(csk(k, r), 4);
      expect(G.axialStretch(r)).toBeCloseTo(csk(k, r), 12);
    }
  });

  it('axis-distance equals the polar radius; matches k = 1, 0, −1', () => {
    for (const k of [1, 0, -1]) {
      const G = new SpaceForm3(k);
      expect(G.distance(G.origin(), G.cylindrical().point(1.0, 0.4, 0))).toBeCloseTo(1.0, 8);
    }
  });

  it('is continuous in k across 0', () => {
    const o = new Vector4(1, 0, 0, 0);
    const dAt = (k: number): number => {
      const G = new SpaceForm3(k);
      return G.distance(G.exp(o, new Vector4(0, 0.3, 0.2, -0.1), 1), G.exp(o, new Vector4(0, -0.2, 0.4, 0.2), 1));
    };
    expect(dAt(1e-5)).toBeCloseTo(dAt(0), 4);
    expect(dAt(-1e-5)).toBeCloseTo(dAt(0), 4);
  });
});

describe('SpaceFormBall3', () => {
  it('round-trips and keeps the origin at natural scale', () => {
    for (const k of KS) {
      const G = new SpaceForm3(k);
      const M = new SpaceFormBall3(G);
      expect(M.project(G.origin()).length()).toBeCloseTo(0, 12);
      expect(M.scaleAt(G.origin())).toBeCloseTo(1, 12);
      const p = G.exp(G.origin(), new Vector4(0, 0.5, -0.2, 0.3), 1);
      expect(G.distance(p, M.unproject(M.project(p)))).toBeLessThan(1e-6);
    }
  });

  it('hyperbolic points stay inside the boundary radius 2/√|k|', () => {
    const G = new SpaceForm3(-0.5);
    const M = new SpaceFormBall3(G);
    const far = G.exp(G.origin(), new Vector4(0, 1, 0, 0), 6);
    expect(M.project(far).length()).toBeLessThan(2 / Math.sqrt(0.5));
  });
});
