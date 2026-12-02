// The revolution lab drives the embedding machinery over an 8 × 2 × k grid, so the
// combination that throws is the one nobody clicked. These tests sweep the whole grid
// and assert the only two acceptable outcomes: a finite embedding, or a clean null
// with a reason. An exception from `embed` is a bug — including inside `rotationalProfile`,
// which throws by design when a surface does not fit and must be caught, not propagated.

import { describe, it, expect } from 'vitest';
import { SURFACES } from '../labs/revolution-lab/surfaces';
import { FAMILIES_LIST, embed, spaceName } from '../labs/revolution-lab/ambients';
import type { FamilyId } from '../labs/revolution-lab/ambients';

const KS = [-2, -1.5, -1, -0.5, -0.05, 0, 0.05, 0.5, 1, 1.5, 2];
const ROWS = 60;

const run = (family: FamilyId, k: number, spec: (typeof SURFACES)[number]) =>
  embed({ family, k, spec, p1: spec.p1?.value ?? 0, p2: spec.p2?.value ?? 0, rows: ROWS });

describe('revolution lab: the whole grid', () => {
  for (const fam of FAMILIES_LIST) {
    for (const spec of SURFACES) {
      it(`${spec.id} in ${fam.id} never throws and never returns NaN`, () => {
        for (const k of KS) {
          const res = run(fam.id, k, spec);
          if (!res.emb) {
            expect(typeof res.reason).toBe('string');
            expect(res.reason.length).toBeGreaterThan(0);
            continue;
          }
          const emb = res.emb;
          expect(emb.us.length).toBeGreaterThan(3);

          // Every mesh vertex the renderer will ask for must be finite.
          for (let i = 0; i < emb.us.length; i += 7) {
            for (const th of [0, 1.1, Math.PI, 4.7]) {
              const p = emb.ring(i, th);
              expect(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)).toBe(true);
            }
          }
          for (const m of emb.meridian) {
            expect(Number.isFinite(m.x) && Number.isFinite(m.y)).toBe(true);
          }
          for (const p of emb.axis ?? []) {
            expect(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)).toBe(true);
          }
          expect(emb.domain.uMax).toBeGreaterThan(emb.domain.uMin);
        }
      });
    }
  }
});

describe('revolution lab: the results that are theorems', () => {
  const pseudo = SURFACES.find((s) => s.id === 'pseudosphere')!;

  it('the whole pseudosphere embeds in H³ (k = −1): no rim', () => {
    const res = run('spaceform', -1, pseudo);
    expect(res.emb).not.toBeNull();
    expect(res.emb!.rimFirst).toBe(false);
  });

  it('E³ cuts the pseudosphere at the tractricoid rim u = 1', () => {
    const res = run('spaceform', 0, pseudo);
    expect(res.emb).not.toBeNull();
    expect(res.emb!.rimFirst).toBe(true);
    expect(res.emb!.domain.uMin).toBeCloseTo(1, 2);
  });

  it('S³ cuts it higher, at u = √2', () => {
    const res = run('spaceform', 1, pseudo);
    expect(res.emb).not.toBeNull();
    expect(res.emb!.domain.uMin).toBeCloseTo(Math.SQRT2, 2);
  });

  it('S² × ℝ cuts the pseudosphere at the SAME u = √2 as S³, and H² × ℝ not at all', () => {
    // The rim is set by the slope condition r′² ≤ a², and r = W⁻¹(b) depends only on the
    // circumradius W — which is sin for both S³ and S² × ℝ. The two spaces differ in the
    // axial stretch V (cos vs 1), and V enters only h′, never where the meridian turns
    // vertical. So the cut lands in the same place and the two funnels differ in height,
    // not in extent. (In H² × ℝ, W = sinh makes r′² ≤ a² hold for every u: no rim.)
    const s3 = run('spaceform', 1, pseudo).emb!;
    const s2r = run('product', 1, pseudo).emb!;
    expect(s2r.rimFirst).toBe(true);
    expect(s2r.domain.uMin).toBeCloseTo(Math.SQRT2, 2);
    expect(s2r.domain.uMin).toBeCloseTo(s3.domain.uMin, 3);
    expect(run('product', -1, pseudo).emb!.rimFirst).toBe(false);
  });

  it('names the space it is in', () => {
    const spaceform = FAMILIES_LIST.find((f) => f.id === 'spaceform')!;
    expect(spaceName(spaceform, -1)).toMatch(/hyperbolic/);
    expect(spaceName(spaceform, 0)).toMatch(/Euclidean/);
    expect(spaceName(spaceform, 1)).toMatch(/spherical/);
  });
});
