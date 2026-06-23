import { describe, it, expect } from 'vitest';
import { Hyperbolic3 } from '../src/geometry/Hyperbolic3';
import { Spherical3 } from '../src/geometry/Spherical3';
import { Euclidean3 } from '../src/geometry/Euclidean3';
import { H2xR } from '../src/geometry/ProductR';
import { cylindrical, axisRotation } from '../src/geometry/capabilities';
import { surfaceOfRevolution, plane } from '../src/constructions';
import { mink4 } from '../src/math/minkowski4';
import { Vector4 } from 'three';
import { near, vnear } from './helpers';

/**
 * Behavior-pinning safety net for the cylindrical-coordinate / surface-of-
 * revolution machinery, captured before it is refactored to dispatch through a
 * `Revolvable` capability rather than branching on `kind`.
 */

describe('cylindrical coordinates (constant-curvature 3D)', () => {
  const geoms = [
    { name: 'Hyperbolic3', geom: new Hyperbolic3(-1) as any },
    { name: 'Spherical3', geom: new Spherical3(1) as any },
    { name: 'Euclidean3', geom: new Euclidean3() as any },
  ];
  geoms.forEach(({ name, geom }) => {
    describe(name, () => {
      const cyl = cylindrical(geom);

      it('r is the geodesic distance from the axis', () => {
        const foot = cyl.point(0, 0, 0.4);
        const p = cyl.point(0.6, 1.0, 0.4);
        near(geom.distance(p, foot), 0.6, 1e-6);
      });

      it('h is the geodesic distance along the axis from the centre', () => {
        const centre = cyl.point(0, 0, 0);
        const foot = cyl.point(0, 0, 0.5);
        near(geom.distance(centre, foot), 0.5, 1e-6);
      });

      it('axisRotation shifts θ and is an isometry', () => {
        const p = cyl.point(0.6, 0.3, 0.4);
        const rot = axisRotation(geom, 0.7);
        const rotated = geom.apply(rot, p);
        const expected = cyl.point(0.6, 0.3 + 0.7, 0.4);
        near(geom.distance(rotated, expected), 0, 1e-6);
        // isometry: distance to the axis is preserved
        const foot = cyl.point(0, 0, 0.4);
        near(geom.distance(rotated, geom.apply(rot, foot)), geom.distance(p, foot), 1e-6);
      });
    });
  });
});

describe('cylindrical coordinates (product H²×R, vertical axis)', () => {
  const geom = new H2xR(-1) as any;
  const cyl = cylindrical(geom);

  it('h is the fibre height and r the base distance from the axis', () => {
    const foot = cyl.point(0, 0, 0.4);
    near(foot.h, 0.4, 1e-12);
    const p = cyl.point(0.5, 0.9, 0.4);
    near(p.h, 0.4, 1e-12);
    near(geom.base.distance(p.base, foot.base), 0.5, 1e-6);
  });

  it('axisRotation shifts θ about the vertical fibre', () => {
    const p = cyl.point(0.5, 0.2, 0.3);
    const rot = axisRotation(geom, 0.6);
    const rotated = geom.apply(rot, p);
    const expected = cyl.point(0.5, 0.2 + 0.6, 0.3);
    near(geom.distance(rotated, expected), 0, 1e-6);
  });
});

describe('surfaceOfRevolution', () => {
  it('samples a (uSeg+1)·(vSeg+1) grid of on-manifold points', () => {
    const geom = new Hyperbolic3(-1);
    const surf = surfaceOfRevolution(geom, (s) => ({ r: 0.4 + 0.2 * s, h: -0.5 + s }));
    const { grid, uSeg, vSeg } = surf.sample(8, 12);
    expect(grid.length).toBe((uSeg + 1) * (vSeg + 1));
    // every vertex lies on the hyperboloid ⟨x,x⟩ = -ρ²
    for (const g of grid) near(mink4(g, g), -geom.rho * geom.rho, 1e-7);
  });
});

describe('plane() builds a totally-geodesic plane (generic, metric-based)', () => {
  it('H³ plane ⊥ ŷ through the origin stays on the y = 0 slice', () => {
    const geom = new Hyperbolic3(-1);
    const o = geom.origin(); // (ρ,0,0,0)
    const normal = new Vector4(0, 1, 0, 0); // a tangent direction at o
    const surf = plane(geom, o, normal, 1.0);
    const { grid } = surf.sample(6, 6);
    // The totally-geodesic plane ⊥ ŷ is exactly {x : x.y = 0}; every vertex is on it
    // and on the hyperboloid.
    for (const g of grid) {
      near((g as Vector4).y, 0, 1e-7);
      near(mink4(g, g), -geom.rho * geom.rho, 1e-6);
    }
    // and it passes through the origin
    vnear(surf.f(0, 0) as any, o as any, 1e-9);
  });
});
