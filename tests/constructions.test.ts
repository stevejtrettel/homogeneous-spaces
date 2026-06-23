import { describe, it, expect } from 'vitest';
import { Euclidean2 } from '../src/geometry/Euclidean2';
import { Hyperbolic2 } from '../src/geometry/Hyperbolic2';
import { Spherical2 } from '../src/geometry/Spherical2';
import { tangentFrame } from '../src/geometry/frames';
import {
  geodesicSegment, geodesicCircle, geodesicCircles, evenRadii, geodesicSpray,
  fermiSetup, fermiPoint, fermiCoordFn, equidistantCurve, equidistantFamily, signedLevels,
  polarSurface, fermiSurface, squareSurface,
} from '../src/constructions';
import { near } from './helpers';

// One basepoint + an orthonormal tangent frame per geometry; the constructions
// are geometry-agnostic, so every property below must hold in all three.
const cases = [
  ['Euclidean2', new Euclidean2()],
  ['Hyperbolic2', new Hyperbolic2(-1)],
  ['Spherical2', new Spherical2(1)],
] as const;

const setupGeom = (geom: any) => {
  const p0 = geom.origin();
  const [e1] = tangentFrame(geom, p0);
  return { p0, t0: e1 };
};

describe('geodesicSegment: arc length = geodesic distance', () => {
  for (const [name, geom] of cases) {
    it(name, () => {
      const { p0, t0 } = setupGeom(geom);
      const seg = geodesicSegment(geom, p0, t0, 0, 1.2);
      for (const s of [0.2, 0.5, 0.9, 1.2]) near(geom.distance(p0, seg.f(s)), s, 1e-7);
    });
  }
});

describe('geodesicCircle: every point is `radius` from the centre', () => {
  for (const [name, geom] of cases) {
    it(name, () => {
      const r = 0.7;
      const circle = geodesicCircle(geom, r);
      for (const p of circle.sample(48)) near(geom.distance(geom.origin(), p), r, 1e-7);
    });
  }
});

describe('geodesicCircles + evenRadii', () => {
  it('evenRadii spaces (0, max]', () => {
    expect(evenRadii(3, 0.9)).toEqual([0.3, 0.6, 0.9]);
  });
  for (const [name, geom] of cases) {
    it(name, () => {
      const radii = evenRadii(3, 0.9);
      const circles = geodesicCircles(geom, radii);
      expect(circles.length).toBe(3);
      circles.forEach((c, i) => {
        for (const p of c.sample(24)) near(geom.distance(geom.origin(), p), radii[i], 1e-7);
      });
    });
  }
});

describe('Fermi (s, d) round-trip: fermiCoordFn ∘ fermiPoint = identity', () => {
  for (const [name, geom] of cases) {
    it(name, () => {
      const { p0, t0 } = setupGeom(geom);
      const setup = fermiSetup(geom, p0, t0);
      const coord = fermiCoordFn(geom, p0, t0);
      for (const s of [-0.5, 0, 0.4]) {
        for (const d of [-0.4, 0, 0.3]) {
          const P = fermiPoint(geom, p0, setup, s, d);
          const [sBack, dBack] = coord(P);
          near(sBack, s, 1e-6);
          near(dBack, d, 1e-6);
          // d is the geodesic distance off the foot point γ(s) = fermiPoint(s,0).
          near(geom.distance(fermiPoint(geom, p0, setup, s, 0), P), Math.abs(d), 1e-6);
        }
      }
    });
  }
});

describe('equidistantCurve / equidistantFamily / signedLevels', () => {
  it('signedLevels is symmetric', () => {
    expect(signedLevels(2, 0.5)).toEqual([-1, -0.5, 0, 0.5, 1]);
  });
  for (const [name, geom] of cases) {
    it(name, () => {
      const { p0, t0 } = setupGeom(geom);
      const d = 0.3;
      const setup = fermiSetup(geom, p0, t0);
      const curve = equidistantCurve(geom, p0, t0, d, -0.6, 0.6);
      // matches the kernel fermiPoint, and sits distance |d| off the geodesic foot
      for (const s of [-0.6, 0, 0.6]) {
        near(geom.distance(fermiPoint(geom, p0, setup, s, 0), curve.f(s)), d, 1e-6);
      }
      const family = equidistantFamily(geom, p0, t0, signedLevels(1, d), -0.6, 0.6);
      expect(family.length).toBe(3); // d = -0.3, 0, +0.3
      // the d = 0 member is the geodesic itself (arc length = distance from p0)
      near(geom.distance(p0, family[1].f(0.5)), 0.5, 1e-7);
    });
  }
});

describe('geodesicSpray', () => {
  for (const [name, geom] of cases) {
    it(name, () => {
      const { p0, t0 } = setupGeom(geom);
      const L = 0.8;
      const rays = geodesicSpray(geom, p0, t0, 0.4, 5, L);
      expect(rays.length).toBe(5);
      for (const ray of rays) {
        expect(ray.length).toBe(L);
        const pts = ray.sample(32);
        near(geom.distance(p0, pts[pts.length - 1]), L, 1e-6); // endpoint at distance L
      }
    });
  }
});

describe('coordinate surfaces sample the matching kernels', () => {
  for (const [name, geom] of cases) {
    it(name, () => {
      const { p0, t0 } = setupGeom(geom);
      const center = geom.origin();
      // polarSurface: the (r, θ) point is distance r from the centre
      const polar = polarSurface(geom, center, 0.9);
      near(geom.distance(center, polar.f(0.6, 1.1)), 0.6, 1e-7);
      // squareSurface: (0,0) is the centre
      expect(geom.distance(center, squareSurface(geom, center, 0.5).f(0, 0))).toBeLessThan(1e-9);
      // fermiSurface: the (s, d) point is distance |d| off the geodesic foot
      const setup = fermiSetup(geom, p0, t0);
      const surf = fermiSurface(geom, p0, t0, -0.6, 0.6, 0.4);
      near(geom.distance(fermiPoint(geom, p0, setup, 0.3, 0), surf.f(0.3, 0.25)), 0.25, 1e-6);
    });
  }
});
