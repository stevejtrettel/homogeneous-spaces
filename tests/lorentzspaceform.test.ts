import { describe, it, expect } from 'vitest';
import { Vector3 } from 'three';
import { LorentzSpaceForm2 } from '../src/geometry/LorentzSpaceForm2';
import { DeSitter2 } from '../src/geometry/DeSitter2';
import { AntiDeSitter2 } from '../src/geometry/AntiDeSitter2';

const KS = [2, 0.7, 0.05, 0, -0.05, -0.7, -2];
const bk = (k: number, a: Vector3, b: Vector3): number => a.x * b.x + k * (-a.y * b.y + a.z * b.z);
// tangents at the origin: e₁=(0,1,0) timelike, e₂=(0,0,1) spacelike — mix to get each causal type.
const TANS: Vector3[] = [new Vector3(0, 0.2, 0.7), new Vector3(0, 0.7, 0.2), new Vector3(0, 0.1, 0.5), new Vector3(0, 0.6, 0.15)];

describe('LorentzSpaceForm2', () => {
  it('exp stays on B_k=1 and is unit-speed, for both causal types', () => {
    for (const k of KS) {
      const G = new LorentzSpaceForm2(k);
      for (const v of TANS) for (const t of [0.4, 1.3]) {
        const p = G.exp(G.origin(), v, t);
        expect(bk(k, p, p)).toBeCloseTo(1, 8);
      }
    }
  });

  it('the metric at the origin has Lorentzian signature (−,+)', () => {
    for (const k of KS) {
      const G = new LorentzSpaceForm2(k);
      expect(G.metric(G.origin(), new Vector3(0, 1, 0), new Vector3(0, 1, 0))).toBeLessThan(0); // timelike
      expect(G.metric(G.origin(), new Vector3(0, 0, 1), new Vector3(0, 0, 1))).toBeGreaterThan(0); // spacelike
    }
  });

  it('exp / log are mutual inverses', () => {
    for (const k of KS) {
      const G = new LorentzSpaceForm2(k);
      for (const v of TANS) {
        const q = G.exp(G.origin(), v, 1);
        expect(G.distance(q, G.exp(G.origin(), G.log(G.origin(), q), 1))).toBeLessThan(1e-7);
      }
    }
  });

  it('originMap sends origin → p and preserves B_k (is an isometry)', () => {
    const a = new Vector3(0.3, -0.5, 0.4), b = new Vector3(-0.2, 0.6, 0.1);
    for (const k of KS) {
      const G = new LorentzSpaceForm2(k);
      for (const v of TANS) {
        const p = G.exp(G.origin(), v, 1.1);
        const M = G.originMap(p);
        expect(G.distance(G.apply(M, G.origin()), p)).toBeLessThan(1e-7);
        // an isometry preserves the ambient form B_k on ALL vectors
        expect(bk(k, G.apply(M, a), G.apply(M, b))).toBeCloseTo(bk(k, a, b), 6);
      }
    }
  });

  it('transvection moves the origin to exp_o(v)', () => {
    for (const k of KS) {
      const G = new LorentzSpaceForm2(k);
      for (const v of TANS) {
        const moved = G.apply(G.transvection(G.origin(), v, 1), G.origin());
        expect(G.distance(moved, G.exp(G.origin(), v, 1))).toBeLessThan(1e-7);
      }
    }
  });

  it('is continuous in k across 0', () => {
    const dAt = (k: number): number => {
      const G = new LorentzSpaceForm2(k);
      return G.distance(G.exp(G.origin(), new Vector3(0, 0.2, 0.6), 1), G.exp(G.origin(), new Vector3(0, 0.5, 0.1), 1));
    };
    expect(dAt(1e-5)).toBeCloseTo(dAt(0), 4);
    expect(dAt(-1e-5)).toBeCloseTo(dAt(0), 4);
  });

  it('matches dS₂ at k=+1 and AdS₂ at k=−1 (the endpoints of the family)', () => {
    const ds = new DeSitter2(1), ads = new AntiDeSitter2(-1);
    const toDS = (p: Vector3): Vector3 => new Vector3(p.y, p.x, p.z); // (p₀,p₁,p₂) ↦ dS₂ (t,x,y)
    const G1 = new LorentzSpaceForm2(1), Gm = new LorentzSpaceForm2(-1);
    for (const v of TANS) for (const w of TANS) {
      const p1 = G1.exp(G1.origin(), v, 1), q1 = G1.exp(G1.origin(), w, 1.4);
      expect(G1.distance(p1, q1)).toBeCloseTo(ds.distance(toDS(p1), toDS(q1)), 6);
      const pm = Gm.exp(Gm.origin(), v, 1), qm = Gm.exp(Gm.origin(), w, 1.4);
      expect(Gm.distance(pm, qm)).toBeCloseTo(ads.distance(pm, qm), 6); // identity coordinate map
    }
  });
});
