import { describe, it, expect } from 'vitest';
import { Vector4 } from 'three';
import { DeSitter3 } from '../src/geometry/DeSitter3';
import { mink4 } from '../src/math/minkowski4';

// The global ("closed") slicing of dS₃: τ=const slices are round 2-spheres of radius
// ρ cosh τ. Pins the parametrization desitter-pseudosphere-embedding.md §5.3 / the
// chart DeSitterGlobalCylinder renders.
describe('DeSitter3 closed (global) slicing', () => {
  const ds = new DeSitter3(1);
  const samples: Array<[number, number, number]> = [[-1.2, 0.4, 0.3], [-0.3, 1.0, 2.1], [0.5, 1.9, -1.8], [1.4, 0.7, 1.0]]; // θ ∈ (−π,π] for the atan2 round-trip

  it('lands on the dS₃ quadric ⟨X,X⟩ = ρ²', () => {
    for (const [t, p, th] of samples) expect(mink4(ds.closedSlicing(t, p, th), ds.closedSlicing(t, p, th))).toBeCloseTo(1, 9);
  });

  it('induced metric is −ρ²dτ² + ρ²cosh²τ (dψ² + sin²ψ dθ²), orthogonal', () => {
    const h = 1e-5;
    const d = (t: number, p: number, th: number, i: number): Vector4 => {
      const c = [t, p, th], cp = c.slice(), cm = c.slice(); cp[i] += h; cm[i] -= h;
      return new Vector4().subVectors(ds.closedSlicing(cp[0], cp[1], cp[2]), ds.closedSlicing(cm[0], cm[1], cm[2])).multiplyScalar(1 / (2 * h));
    };
    for (const [t, p, th] of samples) {
      const et = d(t, p, th, 0), ep = d(t, p, th, 1), eth = d(t, p, th, 2);
      expect(mink4(et, et)).toBeCloseTo(-1, 5);
      expect(mink4(ep, ep)).toBeCloseTo(Math.cosh(t) ** 2, 5);
      expect(mink4(eth, eth)).toBeCloseTo(Math.cosh(t) ** 2 * Math.sin(p) ** 2, 5);
      expect(mink4(et, ep)).toBeCloseTo(0, 6);
      expect(mink4(et, eth)).toBeCloseTo(0, 6);
      expect(mink4(ep, eth)).toBeCloseTo(0, 6);
    }
  });

  it('toClosedSlicing inverts closedSlicing', () => {
    for (const [t, p, th] of samples) {
      const c = ds.toClosedSlicing(ds.closedSlicing(t, p, th));
      expect(c.tau).toBeCloseTo(t, 9);
      expect(c.psi).toBeCloseTo(p, 9);
      expect(c.theta).toBeCloseTo(th, 9);
    }
  });

  it('orbit radius s = ρ cosh τ sin ψ, and the horizon s=ρ is the cap ψ = arccos(tanh τ)', () => {
    for (const [t, p] of samples) {
      const X = ds.closedSlicing(t, p, 0.7);
      expect(Math.hypot(X.z, X.w)).toBeCloseTo(Math.cosh(t) * Math.sin(p), 9);
    }
    for (const t of [0.5, 1, 2]) {
      const X = ds.closedSlicing(t, Math.acos(Math.tanh(t)), 0.3);
      expect(Math.hypot(X.z, X.w)).toBeCloseTo(1, 9); // s = ρ on the cosmological horizon
    }
  });
});
