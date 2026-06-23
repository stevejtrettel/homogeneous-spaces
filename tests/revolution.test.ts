import { describe, it, expect } from 'vitest';
import { Hyperbolic3 } from '../src/geometry/Hyperbolic3';
import { Spherical3 } from '../src/geometry/Spherical3';
import { Euclidean3 } from '../src/geometry/Euclidean3';
import { H2xR, S2xR, E2xR, SpaceForm2xR, SpaceForm2xTime, S2xTime, H2xTime } from '../src/geometry/ProductR';
import { snk } from '../src/math/curvatureTrig';
import { isLorentzian } from '../src/geometry/lorentzian';
import { Minkowski3 } from '../src/geometry/Minkowski3';
import { DeSitter3 } from '../src/geometry/DeSitter3';
import { AntiDeSitter3 } from '../src/geometry/AntiDeSitter3';
import { cylindrical } from '../src/geometry/capabilities';
import { rotationalProfile, embeddableDomain, embedsAt, dsMeridian, arclengthSurface, type RotationalSurface } from '../src/geometry/revolution';
import { embedRotational } from '../src/constructions';
import { roundSphere, flatCylinder, pseudosphere, collar } from '../src/geometry/revolutionSurfaces';
import { near } from './helpers';

/**
 * The decisive test: build a surface of revolution from a known intrinsic metric
 * a(u)² du² + b(u)² dθ², then measure the INDUCED metric of the embedded surface
 * back out and confirm it equals a², b² (and that the coordinates stay
 * orthogonal). If this holds, the embedding is correct.
 */

/** A tangent (difference of nearby points) of the same shape as the point type. */
function diff(pPlus: any, pMinus: any, inv2eps: number): any {
  if (pPlus && typeof pPlus === 'object' && 'base' in pPlus) {
    return { base: pPlus.base.clone().sub(pMinus.base).multiplyScalar(inv2eps), h: (pPlus.h - pMinus.h) * inv2eps };
  }
  return pPlus.clone().sub(pMinus).multiplyScalar(inv2eps);
}

function inducedMetric(geom: any, surface: RotationalSurface, u: number, theta = 0.4) {
  const cyl = cylindrical(geom);
  const prof = rotationalProfile(surface, geom, { samples: 1024 });
  const eps = 1e-3;
  const at = (uu: number, th: number) => cyl.point(prof.r(uu), th, prof.h(uu));
  const p = at(u, theta);
  const du = diff(at(u + eps, theta), at(u - eps, theta), 1 / (2 * eps));
  const dth = diff(at(u, theta + eps), at(u, theta - eps), 1 / (2 * eps));
  return {
    guu: geom.metric(p, du, du),
    gthth: geom.metric(p, dth, dth),
    guth: geom.metric(p, du, dth),
  };
}

const matches = (geom: any, surface: RotationalSurface, us: number[], tol = 5e-3) => {
  for (const u of us) {
    const { guu, gthth, guth } = inducedMetric(geom, surface, u);
    const a = surface.a(u);
    const b = surface.b(u);
    near(guu, a * a, tol);
    near(gthth, b * b, tol);
    near(guth, 0, tol);
  }
};

describe('induced metric of an embedded surface of revolution matches a²,b²', () => {
  it('E³: flat cylinder and round sphere', () => {
    matches(new Euclidean3(), flatCylinder(0.6, 2), [0.4, 1.0, 1.6]);
    matches(new Euclidean3(), roundSphere(1), [0.5, 1.4, 2.4]);
  });

  it('H³: round sphere (b < ρ)', () => {
    matches(new Hyperbolic3(-1), roundSphere(0.6), [0.3, 0.9, 1.5]);
  });

  it('S³: round sphere (b < ρ)', () => {
    matches(new Spherical3(1), roundSphere(0.5), [0.3, 0.7, 1.2]);
  });

  it('products H²×R, S²×R, E²×R: flat cylinders', () => {
    matches(new H2xR(-1), flatCylinder(0.5, 1.5), [0.3, 0.75, 1.2]);
    matches(new S2xR(1), flatCylinder(0.4, 1.5), [0.3, 0.75, 1.2]);
    matches(new E2xR(), flatCylinder(0.6, 1.5), [0.3, 0.75, 1.2]);
  });
});

describe('pseudosphere a(u)=b(u)=1/u embeds as the E³ tractricoid', () => {
  const E3 = new Euclidean3();

  it('induced metric is the hyperbolic (du²+dθ²)/u²', () => {
    matches(E3, pseudosphere(1, 5), [1.3, 2, 3]);
  });

  it('profile is the tractrix r=1/u, h=arccosh(u)−√(u²−1)/u', () => {
    const prof = rotationalProfile(pseudosphere(1, 5), E3, { samples: 2048 });
    for (const u of [1.5, 2, 3]) {
      near(prof.r(u), 1 / u, 1e-4);
      const hExact = Math.acosh(u) - Math.sqrt(u * u - 1) / u;
      near(prof.h(u), hExact, 2e-3);
    }
    near(prof.h(1), 0, 1e-6); // rim at the cusp circle
  });

  it('cannot embed below the rim (u < 1) in E³', () => {
    expect(() => rotationalProfile(pseudosphere(0.5, 5), E3)).toThrow(/r'\(u\)² ≤ a\(u\)² violated|does not embed/);
  });

  it('H³ and H²×R embed the full steep pseudosphere [0.1,100] consistently (no throw)', () => {
    // Regression: r(u)=asinh(1/u) is steep near u→0, where a²−r'² is a small
    // difference of large numbers; grid-based r' once made embeddableDomain and
    // rotationalProfile disagree and throw. They must now agree.
    for (const g of [new Hyperbolic3(-1), new H2xR(-1)] as any[]) {
      const dom = embeddableDomain(pseudosphere(0.1, 100), g, { samples: 4000 })!;
      near(dom.uMin, 0.1, 0.02); // no cutoff
      near(dom.uMax, 100, 0.1);
      const surf = { ...pseudosphere(0.1, 100), uMin: dom.uMin, uMax: dom.uMax };
      expect(() => embedRotational(surf, g, { samples: 1500 })).not.toThrow();
    }
  });

  it('embeddableDomain finds each geometry’s valid slice of [0.5, 6]', () => {
    const surf = pseudosphere(0.5, 6);
    const e3 = embeddableDomain(surf, E3)!;
    near(e3.uMin, 1.0, 0.03); near(e3.uMax, 6, 0.03);          // E³: u ≥ 1
    const s3 = embeddableDomain(surf, new Spherical3(1))!;
    near(s3.uMin, Math.SQRT2, 0.03); near(s3.uMax, 6, 0.03);    // S³: u ≥ √2
    const h3 = embeddableDomain(surf, new Hyperbolic3(-1))!;
    near(h3.uMin, 0.5, 0.03); near(h3.uMax, 6, 0.03);           // H³: all of it
  });
});

describe('collar a(u)=1, b(u)=w·cosh(u): K=−1 surface with a core geodesic at the waist', () => {
  const E3 = new Euclidean3();

  it('induced metric is dr²+cosh²(r)dt² (curvature −1) in E³, H³, S³', () => {
    // Sample inside each geometry's embeddable band (E³/S³ are cut off; H³ is not).
    matches(E3, { ...collar(0.5, 2.5), uMin: -1.2, uMax: 1.2 }, [-0.8, 0, 0.8]);
    matches(new Hyperbolic3(-1), collar(0.5, 1.5), [-1, 0, 1]);
    matches(new Spherical3(1), { ...collar(0.5, 2.5), uMin: -0.9, uMax: 0.9 }, [-0.6, 0, 0.6]);
  });

  it('the waist u=0 is a closed geodesic: minimal radius, r’(0)=0', () => {
    const prof = rotationalProfile({ ...collar(0.5, 1.5), uMin: -1.2, uMax: 1.2 }, E3, { samples: 2048 });
    near(prof.r(0), 0.5, 1e-4); // r = W⁻¹(b(0)) = b(0) = w in E³
    // r(u) is minimal at the waist ⇒ the meridian is vertical there (r’(0)=0).
    near(prof.r(0.02), prof.r(-0.02), 1e-4);
    expect(prof.r(0.3)).toBeGreaterThan(prof.r(0)); // flares out on both sides
    expect(prof.r(-0.3)).toBeGreaterThan(prof.r(0));
  });

  it('embeddableDomain is a symmetric two-rim band (E³, S³) but full in H³', () => {
    const surf = collar(0.5, 2.5);
    const e3 = embeddableDomain(surf, E3)!;            // rims at |u| = asinh(2) ≈ 1.4436
    near(e3.uMin, -1.4436, 0.02); near(e3.uMax, 1.4436, 0.02);
    const s3 = embeddableDomain(surf, new Spherical3(1))!; // rims where cosh u = 2/√… ≈ 1.0314
    near(s3.uMin, -1.0314, 0.02); near(s3.uMax, 1.0314, 0.02);
    const h3 = embeddableDomain(surf, new Hyperbolic3(-1))!; // flares out both ways, no rim
    near(h3.uMin, -2.5, 0.02); near(h3.uMax, 2.5, 0.02);
  });

  it('a waist of length 2π (w=1) is too big for the sphere', () => {
    // b(0)=cosh(0)=1 is the largest circle S³ can hold (the equator); any flare
    // immediately overflows, so nothing but the waist embeds.
    const dom = embeddableDomain(collar(1, 2.5), new Spherical3(1));
    expect(dom === null || dom.uMax - dom.uMin < 0.05).toBe(true);
  });
});

describe('Lorentzian surfaces of revolution (timelike axis, spacelike surface)', () => {
  it('induced metric still matches a²,b² (Minkowski³ and dS³, interior of the band)', () => {
    // Minkowski³: the pseudosphere embeds on the half (0,1]; test interior.
    matches(new Minkowski3(), pseudosphere(0.3, 1), [0.5, 0.7, 0.9]);
    // dS³: it embeds on the strip (1,√2]; test strictly inside (away from horizon u=1).
    matches(new DeSitter3(1), pseudosphere(1.05, 1.4), [1.12, 1.25, 1.35], 1e-2);
  });

  it('embeddableDomain gives the right band per Lorentzian geometry', () => {
    // Minkowski³: causal cutoff only → a half, upper-bounded at u=1.
    const m = embeddableDomain(pseudosphere(0.3, 5), new Minkowski3())!;
    near(m.uMin, 0.3, 0.02); near(m.uMax, 1, 0.02);
    // dS³: compactness below (u≥1) + causality above (u≤√2) → a STRIP.
    const ds = embeddableDomain(pseudosphere(0.5, 5), new DeSitter3(1))!;
    near(ds.uMin, 1, 0.02); near(ds.uMax, Math.SQRT2, 0.02);
    // AdS³ at ρ=1 (curvature −1, same as the surface): nothing embeds.
    expect(embeddableDomain(pseudosphere(0.5, 5), new AntiDeSitter3(-1))).toBeNull();
    // AdS³ at ρ=2 (gentler than the surface): a half opens up, capped at √(1−1/ρ²)=√3/2.
    const ads = embeddableDomain(pseudosphere(0.3, 5), new AntiDeSitter3(-0.25))!;
    near(ads.uMin, 0.3, 0.02); near(ads.uMax, Math.sqrt(3) / 2, 0.02);
  });
});

describe('toCylindrical inverts cylindrical().point (for the Lorentzian cylinder chart)', () => {
  const geoms = [
    { name: 'Minkowski3', geom: new Minkowski3() as any },
    { name: 'DeSitter3', geom: new DeSitter3(1) as any },
    { name: 'AntiDeSitter3', geom: new AntiDeSitter3(-1) as any },
  ];
  geoms.forEach(({ name, geom }) => {
    it(name, () => {
      const cyl = geom.cylindrical();
      for (const [r, theta, h] of [[0.5, 0.7, 0.3], [0.9, -1.2, -0.4], [0.3, 2.5, 0.8]]) {
        const back = geom.toCylindrical(cyl.point(r, theta, h));
        near(back.r, r, 1e-6);
        near(Math.cos(back.theta), Math.cos(theta), 1e-6); // θ mod 2π
        near(Math.sin(back.theta), Math.sin(theta), 1e-6);
        near(back.h, h, 1e-6);
      }
    });
  });
});

describe('revolution system unit checks', () => {
  it('circumRadius ∘ radiusForCircum = identity', () => {
    const geoms = [new Hyperbolic3(-1), new Spherical3(1), new Euclidean3(), new H2xR(-1), new S2xR(1)] as any[];
    for (const g of geoms) for (const b of [0.1, 0.3, 0.5]) near(g.circumRadius(g.radiusForCircum(b)), b, 1e-9);
  });

  it('a flat cylinder in E³ embeds to r ≡ radius, h linear', () => {
    const prof = rotationalProfile(flatCylinder(0.6, 2), new Euclidean3());
    near(prof.r(0.3), 0.6, 1e-9);
    near(prof.r(1.7), 0.6, 1e-9);
    near(prof.h(0), 0, 1e-9);
    near(prof.h(2), 2, 1e-6); // a≡1, r'≡0 ⇒ h' = 1
  });

  it('throws when the surface does not fit (sphere too big for S³)', () => {
    expect(() => embedRotational(roundSphere(2), new Spherical3(1))).toThrow(/outside the circumradius range/);
  });

  it('throws on a geometry with no rotation axis', () => {
    const fakeMinkowski = { kind: 'minkowski' } as any;
    expect(() => rotationalProfile(arclengthSurface(() => 0.5, 0, 1), fakeMinkowski)).toThrow(/RevolutionMetric/);
  });
});

describe('SpaceForm2xR — the continuous-curvature product is a RevolutionMetric', () => {
  it('W(r)=sn_k(r) (vertical fibre), V(r)≡1, and matches H²×R / S²×R at k=∓1', () => {
    for (const k of [1.3, 0.4, 0, -0.4, -1.3]) {
      const g = new SpaceForm2xR(k);
      for (const r of [0.2, 0.6, 1.0]) {
        near(g.circumRadius(r), snk(k, r), 1e-12); // base curvature sets W
        near(g.axialStretch(r), 1, 1e-12); // flat fibre is the axis
      }
    }
    for (const r of [0.3, 0.7]) {
      near(new SpaceForm2xR(-1).circumRadius(r), new H2xR(-1).circumRadius(r), 1e-12);
      near(new SpaceForm2xR(1).circumRadius(r), new S2xR(1).circumRadius(r), 1e-12);
    }
  });

  it('the pseudosphere embeds with the correct induced metric across curvatures', () => {
    for (const k of [0.6, 0, -0.6]) {
      const g = new SpaceForm2xR(k);
      const requested = pseudosphere(0.1, 6);
      const dom = embeddableDomain(requested, g, { samples: 2000 })!;
      const surface = { ...requested, uMin: dom.uMin, uMax: dom.uMax };
      const u1 = dom.uMin * 1.3;
      const u2 = Math.min(dom.uMax * 0.8, dom.uMin * 2.2);
      matches(g, surface, [u1, u2], 1e-2); // sample safely inside the embeddable band
    }
  });
});

describe('SpaceForm2xTime — the continuous-curvature static spacetime (timelike fibre)', () => {
  it('is Lorentzian with W=sn_k, V≡1, axisSign −1, and matches S²×ℝ_t / H²×ℝ_t at k=±1', () => {
    for (const k of [1.3, 0.4, 0, -0.4]) {
      const g = new SpaceForm2xTime(k);
      expect(isLorentzian(g)).toBe(true);
      expect(g.axisSign()).toBe(-1); // the fibre (axis) is timelike
      for (const r of [0.2, 0.6]) {
        near(g.circumRadius(r), snk(k, r), 1e-12);
        near(g.axialStretch(r), 1, 1e-12); // ultrastatic lapse
      }
    }
    for (const r of [0.3, 0.7]) {
      near(new SpaceForm2xTime(1).circumRadius(r), new S2xTime(1).circumRadius(r), 1e-12);
      near(new SpaceForm2xTime(-1).circumRadius(r), new H2xTime(-1).circumRadius(r), 1e-12);
    }
  });

  it('the pseudosphere embeds spacelike with induced metric a²,b² (S²×ℝ_t strip, k>0)', () => {
    for (const k of [1, 0.5]) {
      const g = new SpaceForm2xTime(k);
      const requested = pseudosphere(0.5, 6);
      const dom = embeddableDomain(requested, g, { samples: 2000 })!; // the real strip [√k, √(1+k)]
      const surface = { ...requested, uMin: dom.uMin, uMax: dom.uMax };
      matches(g, surface, [Math.sqrt(dom.uMin * dom.uMax)], 1e-2);
    }
  });
});

describe('embedsAt + refined embeddableDomain boundary', () => {
  const E3 = new Euclidean3();
  const surf = pseudosphere(0.1, 6); // a = b = 1/u; in E³ the rim is exactly u = 1 (r'² = a²)

  it('embedsAt matches the known E³ rim at u = 1', () => {
    expect(embedsAt(surf, E3, 0.9)).toBe(false);
    expect(embedsAt(surf, E3, 1.1)).toBe(true);
  });

  it('refines uMin to the true rim, independent of sample count', () => {
    const coarse = embeddableDomain(surf, E3, { samples: 32 })!; // grid spacing ≈ 0.18
    const fine = embeddableDomain(surf, E3, { samples: 2000 })!;
    near(coarse.uMin, 1.0, 1e-4); // bisection refines past the coarse grid
    near(fine.uMin, 1.0, 1e-4);
    near(coarse.uMin, fine.uMin, 1e-4); // boundary independent of the sample grid
  });

  it('the refined uMin is the last embeddable u', () => {
    const dom = embeddableDomain(surf, E3, { samples: 64 })!;
    expect(embedsAt(surf, E3, dom.uMin + 1e-3)).toBe(true);
    expect(embedsAt(surf, E3, dom.uMin - 1e-3)).toBe(false);
  });
});

describe('dsMeridian (de Sitter pseudosphere meridian across the horizon)', () => {
  for (const rho of [0.8, 1.5]) {
    it(`ρ=${rho}: rim gauge, reaches sMax, crosses the horizon`, () => {
      const sMax = 3.2;
      const P = dsMeridian(rho, 400, sMax);
      near(P[0].t, 0, 1e-6); // rim gauge x₀ = 0
      near(P[0].s, rho / Math.sqrt(rho * rho + 1), 1e-4); // rim orbit radius s = 1/u⋆
      near(P[P.length - 1].s, sMax, 1e-6); // flares out to the clip
      for (let i = 1; i < P.length; i++) expect(P[i].s).toBeGreaterThanOrEqual(P[i - 1].s - 1e-12); // monotone rim → flare
      // the whole point: it is REGULAR across the cosmological horizon s = ρ
      expect(P.some((p) => p.s < rho) && P.some((p) => p.s > rho)).toBe(true);
    });
  }
});
