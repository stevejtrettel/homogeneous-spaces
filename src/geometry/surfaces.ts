import { Vector3, Vector4, Matrix3, Matrix4 } from 'three';
import type { Geometry } from './types';
import { GeoSurface } from '../primitives/GeoSurface';
import { mink } from '../math/minkowski';
import { mink4 } from '../math/minkowski4';
import { ProductR, type ProductPoint } from './ProductR';

/**
 * Construction of surfaces in the homogeneous geometries.
 *
 * The headline cases:
 *   - `plane(geom, p, normal)` — a totally-geodesic plane in a 3D constant-
 *     curvature geometry (H³/S³/E³), given a point and a normal direction. It is
 *     exp_p of the tangent 2-plane perpendicular to the normal (geodesics with
 *     velocity in that plane stay in the surface, which is what "totally
 *     geodesic" means).
 *   - `verticalSlice` / `horizontalSlice` — the only totally-geodesic surfaces a
 *     product M × R actually has: a base geodesic × R (a wall) and a base copy at
 *     fixed height (a floor). Tilted "planes" are NOT totally geodesic there.
 */

type Ip = (a: any, b: any) => number;
interface ChartInfo {
  ip: Ip;
  basis: any[];
  manifoldNormal: (p: any) => any;
}

/** Ambient inner product, standard basis and manifold-normal for a constant-curvature factor. */
function chartInfo(g: { kind: string; dim: number }): ChartInfo {
  const is3 = g.dim === 3;
  const basis = is3
    ? [new Vector4(1, 0, 0, 0), new Vector4(0, 1, 0, 0), new Vector4(0, 0, 1, 0), new Vector4(0, 0, 0, 1)]
    : [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
  const dot: Ip = (a, b) => a.dot(b);

  if (g.kind === 'hyperbolic') {
    return { ip: is3 ? mink4 : mink, basis, manifoldNormal: (p) => p.clone() };
  }
  if (g.kind === 'spherical') {
    return { ip: dot, basis, manifoldNormal: (p) => p.clone() };
  }
  // euclidean: the manifold normal is the homogeneous axis (last coordinate).
  const mN = is3 ? new Vector4(0, 0, 0, 1) : new Vector3(0, 0, 1);
  return { ip: dot, basis, manifoldNormal: () => mN.clone() };
}

/**
 * Two orthonormal tangent vectors (under `ip`) obtained by Gram–Schmidt over
 * `basis`, with each vector first made orthogonal to every `constraint`.
 * Constraints need not be unit (e.g. the timelike position vector); outputs are
 * unit (ip = 1, spacelike).
 */
function tangentBasis(ip: Ip, basis: any[], constraints: any[]): [any, any] {
  const out: any[] = [];
  for (const cand of basis) {
    let v = cand.clone();
    for (const c of constraints) v = v.addScaledVector(c, -ip(v, c) / ip(c, c));
    for (const e of out) v = v.addScaledVector(e, -ip(v, e));
    const n2 = ip(v, v);
    if (n2 > 1e-9) {
      out.push(v.multiplyScalar(1 / Math.sqrt(n2)));
      if (out.length === 2) break;
    }
  }
  return [out[0], out[1]];
}

/** Sweep exp_p over the 2-plane spanned by orthonormal tangents e1, e2. */
function expPatch<P>(geom: Geometry<P, any>, p: P, e1: any, e2: any, extent: number): GeoSurface<P> {
  const f = (u: number, v: number): P =>
    geom.exp(p, e1.clone().multiplyScalar(u).addScaledVector(e2, v) as any, 1);
  return new GeoSurface<P>(f, -extent, extent, -extent, extent);
}

/**
 * A totally-geodesic plane through `p` with the given `normal` direction, in a
 * constant-curvature geometry. `normal` is projected onto the tangent space at
 * `p` and normalized, so any ambient direction works.
 */
export function plane<P>(geom: Geometry<P, any>, p: P, normal: P, extent = 1.3): GeoSurface<P> {
  const info = chartInfo(geom);
  const mN = info.manifoldNormal(p);
  let nt = (normal as any).clone();
  nt = nt.addScaledVector(mN, -info.ip(nt, mN) / info.ip(mN, mN)); // project to T_pM
  nt = nt.multiplyScalar(1 / Math.sqrt(info.ip(nt, nt)));
  const [e1, e2] = tangentBasis(info.ip, info.basis, [mN, nt]);
  return expPatch(geom, p, e1, e2, extent);
}

/** A vertical slice of M × R: the base geodesic p0→p1 swept over [hMin, hMax]. */
export function verticalSlice(
  geom: ProductR<Vector3, Matrix3>,
  baseP0: Vector3,
  baseP1: Vector3,
  hMin = -1,
  hMax = 1,
): GeoSurface<ProductPoint<Vector3>> {
  const baseGeo = geom.base.geodesic(baseP0, baseP1);
  const f = (u: number, v: number): ProductPoint<Vector3> => ({
    base: baseGeo(u),
    h: hMin + v * (hMax - hMin),
  });
  return new GeoSurface(f, 0, 1, 0, 1);
}

/** A horizontal slice of M × R: a totally-geodesic base patch around `baseCenter` at height `h`. */
export function horizontalSlice(
  geom: ProductR<Vector3, Matrix3>,
  baseCenter: Vector3,
  h = 0,
  extent = 1,
): GeoSurface<ProductPoint<Vector3>> {
  const info = chartInfo(geom.base);
  const mN = info.manifoldNormal(baseCenter);
  const [e1, e2] = tangentBasis(info.ip, info.basis, [mN]);
  const f = (u: number, v: number): ProductPoint<Vector3> => ({
    base: geom.base.exp(baseCenter, e1.clone().multiplyScalar(u).addScaledVector(e2, v), 1),
    h,
  });
  return new GeoSurface(f, -extent, extent, -extent, extent);
}

// ----------------------------------------------------------------------------
// Surfaces of revolution
// ----------------------------------------------------------------------------

/**
 * Cylindrical coordinates (r, θ, h) about a canonical geodesic axis:
 *   - h is signed distance ALONG the axis from the origin,
 *   - r is distance FROM the axis (perpendicular),
 *   - θ rotates about the axis.
 *
 * The recipe is uniform: move `h` along the axis to the foot F, then take
 * exp_F of r·(cosθ N₁ + sinθ N₂) where {N₁, N₂} is the (parallel, here constant)
 * frame of the plane perpendicular to the axis. The canonical axis is chosen so
 * that frame is the two trailing ambient directions.
 *
 * Products M × R revolve about a VERTICAL axis (a fibre): r, θ are base polar
 * coordinates about a fixed base point and h is the R-height. (A product has no
 * rotation about a horizontal axis, so that case genuinely does not exist.)
 */
export interface Cylindrical<P> {
  point(r: number, theta: number, h: number): P;
}

export function cylindrical<P>(geom: Geometry<P, any>): Cylindrical<P> {
  if (geom instanceof ProductR) {
    const base: any = geom.base;
    let O: Vector3;
    let b1: Vector3;
    let b2: Vector3;
    if (base.kind === 'hyperbolic') {
      O = new Vector3(base.rho, 0, 0); b1 = new Vector3(0, 1, 0); b2 = new Vector3(0, 0, 1);
    } else if (base.kind === 'spherical') {
      O = new Vector3(0, 0, base.rho); b1 = new Vector3(1, 0, 0); b2 = new Vector3(0, 1, 0);
    } else {
      O = new Vector3(0, 0, 1); b1 = new Vector3(1, 0, 0); b2 = new Vector3(0, 1, 0);
    }
    return {
      point(r, theta, h) {
        const dir = b1.clone().multiplyScalar(Math.cos(theta)).addScaledVector(b2, Math.sin(theta));
        return { base: base.exp(O, dir, r), h } as any;
      },
    };
  }

  const g: any = geom;
  if (g.dim !== 3) throw new Error('cylindrical: need a 3D constant-curvature geometry or a product M×R');
  let O: Vector4;
  let T: Vector4;
  let N1: Vector4;
  let N2: Vector4;
  if (g.kind === 'hyperbolic') {
    O = new Vector4(g.rho, 0, 0, 0); T = new Vector4(0, 1, 0, 0); N1 = new Vector4(0, 0, 1, 0); N2 = new Vector4(0, 0, 0, 1);
  } else if (g.kind === 'spherical') {
    O = new Vector4(0, 0, 0, g.rho); T = new Vector4(1, 0, 0, 0); N1 = new Vector4(0, 1, 0, 0); N2 = new Vector4(0, 0, 1, 0);
  } else {
    O = new Vector4(0, 0, 0, 1); T = new Vector4(0, 0, 1, 0); N1 = new Vector4(1, 0, 0, 0); N2 = new Vector4(0, 1, 0, 0);
  }
  return {
    point(r, theta, h) {
      const F = g.exp(O, T, h);
      const N = N1.clone().multiplyScalar(Math.cos(theta)).addScaledVector(N2, Math.sin(theta));
      return g.exp(F, N, r) as P;
    },
  };
}

/** In-place Givens rotation by `angle` in the (i, j) coordinate plane of an N×N matrix. */
function givens<M extends Matrix3 | Matrix4>(mat: M, N: number, i: number, j: number, angle: number): M {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const e = mat.elements; // column-major: e[col*N + row]
  e[i * N + i] = c;
  e[j * N + j] = c;
  e[i * N + j] = s; // row j, col i
  e[j * N + i] = -s; // row i, col j
  return mat;
}

/**
 * The isometry that rotates by `angle` about the canonical axis used by
 * `cylindrical` — i.e. it sends cyl.point(r, θ, h) ↦ cyl.point(r, θ + angle, h).
 * For products it is a rotation of the base about its origin (a vertical-axis
 * rotation). This is the "spin" used to revolve a profile or animate rotation.
 */
export function axisRotation<P>(geom: Geometry<P, any>, angle: number): any {
  if (geom instanceof ProductR) {
    const [i, j] = geom.base.kind === 'hyperbolic' ? [1, 2] : [0, 1];
    return { base: givens(new Matrix3(), 3, i, j, angle), dz: 0 };
  }
  const g: any = geom;
  const [i, j] = g.kind === 'hyperbolic' ? [2, 3] : g.kind === 'spherical' ? [1, 2] : [0, 1];
  return givens(new Matrix4(), 4, i, j, angle);
}

export interface RevolutionOptions {
  sMin?: number;
  sMax?: number;
  thetaMax?: number;
}

/**
 * Surface of revolution: revolve a profile curve s ↦ (r, h) — given in the
 * (distance-from-axis, distance-along-axis) coordinates above — around the
 * canonical axis of `geom`.
 */
export function surfaceOfRevolution<P>(
  geom: Geometry<P, any>,
  profile: (s: number) => { r: number; h: number },
  opts: RevolutionOptions = {},
): GeoSurface<P> {
  const cyl = cylindrical<P>(geom);
  const sMin = opts.sMin ?? 0;
  const sMax = opts.sMax ?? 1;
  const thetaMax = opts.thetaMax ?? 2 * Math.PI;
  const f = (s: number, theta: number): P => {
    const c = profile(s);
    return cyl.point(c.r, theta, c.h);
  };
  return new GeoSurface<P>(f, sMin, sMax, 0, thetaMax);
}

