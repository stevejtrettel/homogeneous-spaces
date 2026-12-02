// The Lorentz lab drives the embedding machinery over a surface × family × chart × k
// grid. These tests sweep it and assert the only two acceptable outcomes — a finite
// embedding, or a clean null with a reason — and then pin the results that are theorems.
//
// The gauge tests matter as much as the geometry ones: the branches (static profile,
// global reparametrisation, dS₂-quotient integration) pin the time coordinate in three
// different ways, and if those disagree the picture flips as you cross k = 0 or switch
// chart, which reads as the geometry changing when it has not.

import { describe, it, expect } from 'vitest';
import { SURFACES, surfaceById } from '../labs/lorentz-lab/surfaces';
import { FAMILIES_LIST, embed, spaceName, canCross } from '../labs/lorentz-lab/ambients';
import { LorentzSpaceForm3 } from '../src/geometry/LorentzSpaceForm3';
import type { ChartId, FamilyId } from '../labs/lorentz-lab/ambients';

const KS = [-2, -1.5, -1, -0.5, -0.05, 0, 0.05, 0.5, 1, 1.5, 2];
const ROWS = 60;

const run = (family: FamilyId, chart: ChartId, k: number, spec: (typeof SURFACES)[number]) =>
  embed({ family, chart, k, spec, p1: spec.p1?.value ?? 0, p2: spec.p2?.value ?? 0, rows: ROWS });

describe('lorentz lab: the whole grid', () => {
  for (const fam of FAMILIES_LIST) {
    for (const spec of SURFACES) {
      it(`${spec.id} in ${fam.id} never throws and never returns NaN`, () => {
        for (const chart of ['global', 'static'] as ChartId[]) {
          for (const k of KS) {
            const res = run(fam.id, chart, k, spec);
            if (!res.emb) {
              expect(res.reason.length).toBeGreaterThan(0);
              continue;
            }
            const emb = res.emb;
            expect(emb.us.length).toBeGreaterThan(3);
            for (let i = 0; i < emb.us.length; i += 7) {
              for (const th of [0, 1.1, Math.PI, 4.7]) {
                const p = emb.ring(i, th);
                expect(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)).toBe(true);
              }
            }
            for (const m of emb.meridian) {
              expect(Number.isFinite(m.x) && Number.isFinite(m.y)).toBe(true);
            }
            if (emb.coneSlope) {
              for (const m of emb.meridian) expect(Number.isFinite(emb.coneSlope(m.x))).toBe(true);
            }
          }
        }
      });
    }
  }
});

describe('lorentz lab: one gauge for every branch', () => {
  it('every meridian puts its narrowest circle at time 0 and flares to the future', () => {
    for (const fam of FAMILIES_LIST) {
      for (const spec of SURFACES) {
        for (const chart of ['global', 'static'] as ChartId[]) {
          for (const k of KS) {
            const res = run(fam.id, chart, k, spec);
            if (!res.emb) continue;
            const m = res.emb.meridian;
            let iMin = 0, iMax = 0;
            for (let i = 1; i < m.length; i++) {
              if (m[i].x < m[iMin].x) iMin = i;
              if (m[i].x > m[iMax].x) iMax = i;
            }
            const where = `${spec.id}/${fam.id}/${chart}/k=${k}`;
            // The clip can drop the row that carried the minimum, so allow a little slack.
            expect(Math.abs(m[iMin].y), `${where} narrowest at t=0`).toBeLessThan(1e-6);
            expect(m[iMax].y, `${where} flares to the future`).toBeGreaterThanOrEqual(-1e-9);
          }
        }
      }
    }
  });

  it('the picture is continuous through k = 0, where the branches change over', () => {
    // Below K_DS the global chart is the static one (no horizon to cross); above it, the
    // meridian comes from the dS₂ quotient integrator. A jump here would be a bug.
    const pseudo = surfaceById('pseudosphere');
    const below = run('lorentz', 'global', 0.0005, pseudo).emb!;
    const above = run('lorentz', 'global', 0.002, pseudo).emb!;
    const top = (e: typeof below): number => Math.max(...e.meridian.map((m) => m.y));
    expect(Math.abs(top(above) - top(below))).toBeLessThan(0.02);
  });

  it('Minkowski’s static and global charts are the same chart', () => {
    // At k = 0 proper radius and orbit radius coincide (sn₀(r) = r) and there is no
    // horizon, so the two charts must agree point for point.
    for (const spec of [surfaceById('hyperbolic'), surfaceById('pseudosphere')]) {
      const g = run('lorentz', 'global', 0, spec).emb!;
      const s = run('lorentz', 'static', 0, spec).emb!;
      for (let i = 0; i < Math.min(g.meridian.length, s.meridian.length); i += 5) {
        expect(g.meridian[i].x).toBeCloseTo(s.meridian[i].x, 6);
        expect(g.meridian[i].y).toBeCloseTo(s.meridian[i].y, 6);
      }
    }
  });

  it('the global chart’s radial coordinate is the orbit radius b(u)', () => {
    for (const k of [-0.5, 0, 0.5]) {
      const spec = surfaceById('hyperbolic');
      const e = run('lorentz', 'global', k, spec).emb!;
      const surf = spec.make(spec.p1!.value, spec.p2!.value);
      for (let i = 0; i < e.us.length; i += 9) expect(e.meridian[i].x).toBeCloseTo(surf.b(e.us[i]), 5);
    }
    // …whereas the static chart's is the proper radius, and W⁻¹ makes them differ once k ≠ 0.
    const G = new LorentzSpaceForm3(0.5);
    expect(G.radiusForCircum(1)).not.toBeCloseTo(1, 3);
  });
});

describe('lorentz lab: the results that are theorems', () => {
  const pseudo = surfaceById('pseudosphere');

  it('the hyperbolic plane is exactly the Minkowski hyperboloid: (t+R)² − r² = R²', () => {
    const spec = surfaceById('hyperbolic');
    const R = 1;
    const emb = embed({ family: 'lorentz', chart: 'global', k: 0, spec, p1: R, p2: 2, rows: 80 }).emb!;
    expect(emb.rimFirst).toBe(false);
    expect(emb.rimLast).toBe(false); // it never stops
    // The lab exaggerates the time axis for legibility; undo that before checking.
    const V = emb.meridian[emb.meridian.length - 1];
    const vScale = V.y / (R * Math.cosh(Math.asinh(V.x / R)) - R);
    for (const m of emb.meridian) {
      const t = m.y / vScale;
      expect((t + R) ** 2 - m.x ** 2).toBeCloseTo(R * R, 4);
    }
  });

  it('the pseudosphere’s null rim sits at u⋆ = √(1+k)', () => {
    for (const k of [-0.5, -0.05, 0, 0.05, 0.5]) {
      const res = run('lorentz', 'static', k, pseudo);
      expect(res.emb, `k=${k}`).not.toBeNull();
      expect(res.emb!.domain.uMax).toBeCloseTo(Math.sqrt(1 + k), 2);
    }
  });

  it('anti-de Sitter at k ≤ −1 admits nothing', () => {
    for (const chart of ['global', 'static'] as ChartId[]) {
      expect(run('lorentz', chart, -1, pseudo).emb).toBeNull();
      expect(run('lorentz', chart, -1.5, pseudo).emb).toBeNull();
    }
  });

  it('the global chart crosses the de Sitter horizon; the static chart never reaches it', () => {
    const k = 1, rho = 1;
    expect(canCross({ family: 'lorentz', chart: 'global', k })).toBe(true);
    expect(canCross({ family: 'lorentz', chart: 'static', k })).toBe(false);

    const global = run('lorentz', 'global', k, pseudo).emb!;
    expect(Math.max(...global.meridian.map((m) => m.x))).toBeGreaterThan(rho);
    expect(global.chrome.horizonRadius).toBeCloseTo(rho, 6);

    // The static chart measures PROPER radius, whose horizon is at ρπ/2 — and the lapse
    // cos(r/ρ) → 0 there, so the meridian climbs for ever without arriving.
    const staticE = run('lorentz', 'static', k, pseudo).emb!;
    expect(staticE.chrome.horizonRadius).toBeCloseTo((Math.PI * rho) / 2, 6);
    expect(Math.max(...staticE.meridian.map((m) => m.x))).toBeLessThan((Math.PI * rho) / 2);
  });

  it('a round sphere of radius R is a de Sitter slice exactly when R ≥ ρ = 1/√k', () => {
    // dS's own spatial slices are round spheres of radius ρ·cosh τ, so radii from ρ up are
    // available and nothing below ρ is. Below k = 1/R² — and in Minkowski and AdS, where
    // b′ = cos ≤ 1 = a leaves no room at all — the sphere has nowhere to go.
    const sphere = surfaceById('sphere');
    const R = 0.8;
    const kCrit = 1 / (R * R); // ρ = R
    const at = (k: number) => embed({ family: 'lorentz', chart: 'global', k, spec: sphere, p1: R, p2: 0, rows: 60 }).emb;
    for (const k of [-1, -0.5, 0, 0.5, 1, kCrit * 0.9]) expect(at(k), `k=${k}`).toBeNull();
    for (const k of [kCrit * 1.05, 2, 3]) {
      const e = at(k);
      expect(e, `k=${k}`).not.toBeNull();
      // Past the threshold the WHOLE sphere embeds, pole to pole: πR of arclength.
      expect(e!.domain.uMax - e!.domain.uMin).toBeCloseTo(Math.PI * R, 3);
    }
  });

  it('the ultrastatic S² × ℝ_t stops at a real edge, and its cones are honestly 45°', () => {
    const emb = run('producttime', 'global', 1, pseudo).emb!;
    expect(emb.rimFirst).toBe(true);
    expect(emb.rimLast).toBe(true); // hemmed in at both ends: both edges are real
    expect(emb.chrome.equatorRadius).not.toBeNull();
    expect(emb.chrome.horizonRadius).toBeNull(); // no lapse, so no horizon anywhere
    const slope = emb.coneSlope!(0.5);
    expect(emb.coneSlope!(2.5)).toBeCloseTo(slope, 12); // the same everywhere: V ≡ 1
  });

  it('names the spacetime it is in', () => {
    const lorentz = FAMILIES_LIST.find((f) => f.id === 'lorentz')!;
    expect(spaceName(lorentz, -1)).toMatch(/anti/);
    expect(spaceName(lorentz, 0)).toMatch(/Minkowski/);
    expect(spaceName(lorentz, 1)).toMatch(/de Sitter/);
  });
});
