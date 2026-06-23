import { describe, it, expect } from 'vitest';
import { Vector4 } from 'three';
import { Hyperbolic2 } from '../src/geometry/Hyperbolic2';
import { Hyperbolic3 } from '../src/geometry/Hyperbolic3';
import { Spherical3 } from '../src/geometry/Spherical3';
import { Euclidean3 } from '../src/geometry/Euclidean3';
import { DeSitter3 } from '../src/geometry/DeSitter3';
import { Minkowski3 } from '../src/geometry/Minkowski3';
import { H2xR } from '../src/geometry/ProductR';
import { isSymmetric, isRevolvable, isPolarBase } from '../src/geometry/capabilities';
import { cylindrical, axisRotation } from '../src/geometry/capabilities';
import { flowAlong, glideTo } from '../src/anim/motion';
import { near, vnear } from './helpers';

describe('capability detection', () => {
  it('Revolvable: 3D constant-curvature (Riemannian AND Lorentzian) and Riemannian products, not 2D', () => {
    expect(isRevolvable(new Hyperbolic3(-1))).toBe(true);
    expect(isRevolvable(new Spherical3(1))).toBe(true);
    expect(isRevolvable(new Euclidean3())).toBe(true);
    expect(isRevolvable(new H2xR(-1))).toBe(true);
    // Lorentzian 3D revolve about a timelike axis (compact spatial rotation).
    expect(isRevolvable(new DeSitter3(1))).toBe(true);
    expect(isRevolvable(new Minkowski3())).toBe(true);
    // 2D geometries have no revolution axis.
    expect(isRevolvable(new Hyperbolic2(-1))).toBe(false);
  });

  it('PolarBase: the 2D Riemannian bases', () => {
    expect(isPolarBase(new Hyperbolic2(-1))).toBe(true);
    expect(isPolarBase(new Hyperbolic3(-1))).toBe(false);
  });

  it('Symmetric: all current geometries are symmetric spaces', () => {
    expect(isSymmetric(new Hyperbolic3(-1))).toBe(true);
    expect(isSymmetric(new DeSitter3(1))).toBe(true);
    expect(isSymmetric(new H2xR(-1))).toBe(true);
    // a bare object without transvection is not symmetric
    expect(isSymmetric({ kind: 'fake' } as any)).toBe(false);
  });
});

describe('missing capabilities throw a clear, named error', () => {
  it('cylindrical / axisRotation reject non-Revolvable geometries (2D)', () => {
    expect(() => cylindrical(new Hyperbolic2(-1))).toThrow(/hyperbolic.*Revolvable/);
    expect(() => axisRotation(new Hyperbolic2(-1), 0.3)).toThrow(/hyperbolic.*Revolvable/);
  });

  it('flowAlong rejects non-symmetric geometries', () => {
    const fake = { kind: 'nil' } as any;
    expect(() => flowAlong(fake, null, null)).toThrow(/nil.*symmetric/);
  });
});

describe('glideTo is a group translation (isometry for any homogeneous space)', () => {
  it('sends p to exp(p,v,t) and preserves distances', () => {
    const g = new Hyperbolic3(-1);
    const o = g.origin();
    const p = g.exp(o, V(0, 0.3, 0.2, 0.1), 1);
    const q = g.exp(o, V(0, -0.2, 0.1, 0.3), 1);
    const v = g.log(p, q); // a genuine tangent at p
    const move = glideTo(g, p, v);
    // places p onto the moving point
    vnear(g.apply(move(0.6), p) as any, g.exp(p, v, 0.6) as any, 1e-6);
    // isometry: a second point keeps its distance to p
    near(g.distance(g.apply(move(0.6), p), g.apply(move(0.6), q)), g.distance(p, q), 1e-6);
  });
});

function V(x: number, y: number, z: number, w: number) {
  return new Vector4(x, y, z, w);
}
