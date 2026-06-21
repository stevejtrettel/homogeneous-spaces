import { describe, it, expect } from 'vitest';
import { Vector4 } from 'three';
import { LorentzSpaceForm3 } from '../src/geometry/LorentzSpaceForm3';
import { DeSitter3 } from '../src/geometry/DeSitter3';
import { AntiDeSitter3 } from '../src/geometry/AntiDeSitter3';
import { snk, csk } from '../src/math/curvatureTrig';

const KS = [2, 0.7, 0.05, 0, -0.05, -0.7, -2];
const bk = (k: number, a: Vector4, b: Vector4): number => a.x * b.x + k * (-a.y * b.y + a.z * b.z + a.w * b.w);
// tangents at the origin: e₁=(0,1,0,0) timelike, e₂,e₃ spacelike — mixed for each causal type.
const TANS: Vector4[] = [new Vector4(0, 0.2, 0.6, 0.2), new Vector4(0, 0.7, 0.2, 0.1), new Vector4(0, 0.1, 0.3, 0.5), new Vector4(0, 0.6, 0.2, 0.1)];

describe('LorentzSpaceForm3', () => {
  it('exp stays on B_k=1 for both causal types', () => {
    for (const k of KS) {
      const G = new LorentzSpaceForm3(k);
      for (const v of TANS) for (const t of [0.4, 1.2]) expect(bk(k, G.exp(G.origin(), v, t), G.exp(G.origin(), v, t))).toBeCloseTo(1, 8);
    }
  });

  it('the metric at the origin has signature (−,+,+)', () => {
    for (const k of KS) {
      const G = new LorentzSpaceForm3(k);
      expect(G.metric(G.origin(), new Vector4(0, 1, 0, 0), new Vector4(0, 1, 0, 0))).toBeLessThan(0);
      expect(G.metric(G.origin(), new Vector4(0, 0, 1, 0), new Vector4(0, 0, 1, 0))).toBeGreaterThan(0);
      expect(G.metric(G.origin(), new Vector4(0, 0, 0, 1), new Vector4(0, 0, 0, 1))).toBeGreaterThan(0);
    }
  });

  it('exp / log are mutual inverses', () => {
    for (const k of KS) {
      const G = new LorentzSpaceForm3(k);
      for (const v of TANS) {
        const q = G.exp(G.origin(), v, 1);
        expect(G.distance(q, G.exp(G.origin(), G.log(G.origin(), q), 1))).toBeLessThan(1e-6);
      }
    }
  });

  it('originMap sends origin → p and preserves B_k', () => {
    const a = new Vector4(0.3, -0.5, 0.4, 0.2), b = new Vector4(-0.2, 0.6, 0.1, -0.3);
    for (const k of KS) {
      const G = new LorentzSpaceForm3(k);
      for (const v of TANS) {
        const p = G.exp(G.origin(), v, 1.1);
        const M = G.originMap(p);
        expect(G.distance(G.apply(M, G.origin()), p)).toBeLessThan(1e-6);
        expect(bk(k, G.apply(M, a), G.apply(M, b))).toBeCloseTo(bk(k, a, b), 6);
      }
    }
  });

  it('transvection moves the origin to exp_o(v)', () => {
    for (const k of KS) {
      const G = new LorentzSpaceForm3(k);
      for (const v of TANS) expect(G.distance(G.apply(G.transvection(G.origin(), v, 1), G.origin()), G.exp(G.origin(), v, 1))).toBeLessThan(1e-6);
    }
  });

  it('is continuous in k across 0', () => {
    const dAt = (k: number): number => {
      const G = new LorentzSpaceForm3(k);
      return G.distance(G.exp(G.origin(), new Vector4(0, 0.2, 0.6, 0.1), 1), G.exp(G.origin(), new Vector4(0, 0.5, 0.1, 0.3), 1));
    };
    expect(dAt(1e-5)).toBeCloseTo(dAt(0), 4);
    expect(dAt(-1e-5)).toBeCloseTo(dAt(0), 4);
  });

  it('matches dS₃ at k=+1 and AdS₃ at k=−1', () => {
    const ds = new DeSitter3(1), ads = new AntiDeSitter3(-1);
    const toDS = (p: Vector4): Vector4 => new Vector4(p.y, p.x, p.z, p.w); // (p₀,p₁,p₂,p₃) ↦ dS₃ (x₀,x₁,x₂,x₃)
    const G1 = new LorentzSpaceForm3(1), Gm = new LorentzSpaceForm3(-1);
    for (const v of TANS) for (const w of TANS) {
      const p1 = G1.exp(G1.origin(), v, 1), q1 = G1.exp(G1.origin(), w, 1.3);
      expect(G1.distance(p1, q1)).toBeCloseTo(ds.distance(toDS(p1), toDS(q1)), 6);
      const pm = Gm.exp(Gm.origin(), v, 1), qm = Gm.exp(Gm.origin(), w, 1.3);
      expect(Gm.distance(pm, qm)).toBeCloseTo(ads.distance(pm, qm), 6); // identity coordinate map
    }
  });
});

describe('LorentzSpaceForm3 — RevolutionMetric about the timelike axis', () => {
  it('W(r)=sn_k(r), V(r)=cs_k(r), cylindrical point on the quadric, axisSign −1', () => {
    for (const k of KS) {
      const G = new LorentzSpaceForm3(k);
      expect(G.axisSign()).toBe(-1);
      for (const r of [0.3, 0.7]) {
        expect(G.circumRadius(r)).toBeCloseTo(snk(k, r), 12);
        expect(G.axialStretch(r)).toBeCloseTo(csk(k, r), 12);
        expect(bk(k, G.cylindrical().point(r, 0.5, 0.4), G.cylindrical().point(r, 0.5, 0.4))).toBeCloseTo(1, 10);
      }
    }
  });

  it('a θ-circle at axis-distance r has circumference 2π·sn_k(r); the axial speed is cs_k(r)', () => {
    for (const k of KS) {
      const G = new LorentzSpaceForm3(k);
      const cyl = G.cylindrical();
      const r = 0.5, N = 4000;
      let per = 0, prev = cyl.point(r, 0, 0.3);
      for (let i = 1; i <= N; i++) { const p = cyl.point(r, (2 * Math.PI * i) / N, 0.3); per += G.distance(prev, p); prev = p; }
      expect(per).toBeCloseTo(2 * Math.PI * snk(k, r), 3);
      const dh = 1e-3;
      expect(G.distance(cyl.point(r, 0, 0), cyl.point(r, 0, dh)) / dh).toBeCloseTo(csk(k, r), 4); // |V| (timelike axial)
    }
  });
});
