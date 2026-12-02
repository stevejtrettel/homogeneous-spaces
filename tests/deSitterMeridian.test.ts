// `deSitterMeridian` generalises `dsMeridian` (the unit pseudosphere, hard-coded) to any
// rotationally-symmetric surface. `dsMeridian` is the verified reference — the pictures in
// desitter-pseudosphere-embedding.md come from it — so the generalisation is pinned
// against it before anything is built on top.

import { describe, it, expect } from 'vitest';
import { dsMeridian, deSitterMeridian, deSitterDomain, deSitterEmbedsAt, embedsAt } from '../src/geometry/revolution';
import { LorentzSpaceForm3 } from '../src/geometry/LorentzSpaceForm3';
import { pseudosphere } from '../src/geometry/revolutionSurfaces';

/**
 * The unit pseudosphere in the arclength parametrisation `dσ² + e^{−2σ}dθ²` that
 * `dsMeridian` works in: a ≡ 1, b = e^{−σ}. (Its upper-half-plane form a = b = 1/u is the
 * same surface with u = e^σ.)
 */
const pseudoArclength = (sMax: number) => ({
  a: (): number => 1,
  b: (sigma: number): number => Math.exp(-sigma),
  uMin: -Math.log(sMax),
  uMax: 5,
});

describe('deSitterMeridian', () => {
  it('reproduces dsMeridian for the unit pseudosphere', () => {
    for (const rho of [0.7, 1, 1.5, 2.5]) {
      const sMax = 3.2, n = 260;
      const ref = dsMeridian(rho, n, sMax);
      // dsMeridian starts at the turning circle σ⋆ = ½ln(1 + 1/ρ²) and runs to −ln(sMax).
      const sigStar = 0.5 * Math.log(1 + 1 / (rho * rho));
      const got = deSitterMeridian(pseudoArclength(sMax), rho, sigStar, -Math.log(sMax), n);
      expect(got.length).toBe(ref.length);
      for (let i = 0; i < ref.length; i++) {
        expect(got[i].s, `ρ=${rho} row ${i} s`).toBeCloseTo(ref[i].s, 9);
        // 6 dp, not more: dsMeridian differentiates b = e^{−σ} in closed form while the
        // general integrator takes a central difference, and 130-odd RK4 steps carry the
        // ~1e-8 gap along. Agreement to 6 dp over the whole meridian is the real claim.
        expect(got[i].t, `ρ=${rho} row ${i} t`).toBeCloseTo(ref[i].t, 6);
      }
    }
  });

  it('starts at the turning circle and crosses the horizon s = ρ', () => {
    const rho = 1;
    const sigStar = 0.5 * Math.log(1 + 1 / (rho * rho));
    const m = deSitterMeridian(pseudoArclength(3.2), rho, sigStar, -Math.log(3.2), 200);
    expect(m[0].s).toBeCloseTo(Math.exp(-sigStar), 9); // the rim, inside the horizon
    expect(m[0].s).toBeLessThan(rho);
    expect(m[0].t).toBeCloseTo(0, 9); // gauge: x₀ = 0 at the rim
    expect(Math.max(...m.map((p) => p.s))).toBeGreaterThan(rho); // …and it gets out
    for (const p of m) expect(Number.isFinite(p.s) && Number.isFinite(p.t)).toBe(true);
  });

  it('agrees with the static embedder INSIDE the horizon, and keeps going outside it', () => {
    for (const k of [0.25, 1, 2]) {
      const rho = 1 / Math.sqrt(k);
      const G = new LorentzSpaceForm3(k);
      const surf = pseudosphere(0.05, 8);
      let sawBeyond = false;
      for (let i = 1; i <= 200; i++) {
        const u = 0.05 + (i / 200) * 4;
        const inside = surf.b(u) < rho; // orbit radius inside the cosmological horizon
        if (inside) {
          expect(deSitterEmbedsAt(surf, rho, u), `k=${k} u=${u.toFixed(3)}`).toBe(embedsAt(surf, G, u));
        } else if (deSitterEmbedsAt(surf, rho, u)) {
          // Beyond the horizon the static chart has no radius coordinate at all, so
          // `embedsAt` says no while the meridian quotient says yes. That gap is the
          // horizon, and it is the whole reason this integrator exists.
          expect(embedsAt(surf, G, u)).toBe(false);
          sawBeyond = true;
        }
      }
      expect(sawBeyond, `k=${k} should have region beyond the horizon`).toBe(true);
    }
  });

  it('handles a surface dsMeridian could not: the hyperbolic plane in de Sitter', () => {
    // a = 1, b = R·sinh(s/R): the geodesic disk of H²(−1/R²). Its b′ = cosh ≥ 1 = a
    // everywhere, so it is spacelike-embeddable at every u — no turning circle at all.
    const R = 1;
    const disk = { a: (): number => 1, b: (s: number): number => R * Math.sinh(s / R), uMin: 0, uMax: 2.2 };
    const rho = 1;
    // deSitterDomain, not embeddableDomain: the latter is written in the static chart and
    // would stop this surface dead at b = ρ, the very horizon it should sail through.
    const dom = deSitterDomain(disk, rho, { samples: 400 });
    expect(dom).not.toBeNull();
    expect(dom!.uMax).toBeCloseTo(disk.uMax, 6); // nothing cuts it short
    const m = deSitterMeridian(disk, rho, dom!.uMin, dom!.uMax, 200);
    for (const p of m) expect(Number.isFinite(p.s) && Number.isFinite(p.t)).toBe(true);
    expect(Math.max(...m.map((p) => p.s))).toBeGreaterThan(rho); // crosses the horizon
  });
});
