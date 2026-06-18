import type { Geometry } from './types';
import { GeoSurface } from '../primitives/GeoSurface';
import { surfaceOfRevolution } from './surfaces';
import { isRevolutionMetric } from './capabilities';
import { isLorentzian } from './lorentzian';

/**
 * ε, the causal sign of the revolution axis: the geometry's own `axisSign()` if
 * it declares one, else −1 for Lorentzian geometries (timelike axis) and +1
 * otherwise. The meridian relation is h'² = ε(a²−r'²)/V², so ε flips the slope
 * condition between r'²≤a² (Riemannian) and r'²≥a² (Lorentzian).
 */
function axisSignOf(geom: any): number {
  return geom.axisSign?.() ?? (isLorentzian(geom) ? -1 : 1);
}

/**
 * The surfaces-of-revolution system.
 *
 * A `RotationalSurface` is an INTRINSIC rotationally-symmetric surface, described
 * by its own metric ds² = a(u)² du² + b(u)² dθ² with no reference to any ambient
 * geometry. `embedRotational(surface, geom)` realizes it inside a `geom` (any
 * `RevolutionMetric` geometry — H³/S³/E³, products, later BCV) as a surface of
 * revolution: it solves for the profile (r(u), h(u)) in the geometry's
 * cylindrical coordinates and revolves it. The same `RotationalSurface` therefore
 * embeds into any geometry — letting one surface be compared across spaces.
 *
 * The recipe, from the cylindrical metric ds²_cyl = dr² + W(r)² dθ² + V(r)² dh²:
 *   r(u) = W⁻¹(b(u)),   h(u) = ∫ √(a(u)² − r'(u)²) / V(r(u)) du.
 */

/** An intrinsic rotationally-symmetric surface: ds² = a(u)² du² + b(u)² dθ². */
export interface RotationalSurface {
  a: (u: number) => number;
  b: (u: number) => number;
  uMin: number;
  uMax: number;
  /** Sweep angle (default 2π). */
  thetaMax?: number;
}

/** Build a `RotationalSurface` from the arclength form ds² + f(s)² dθ² (a ≡ 1). */
export function arclengthSurface(
  f: (s: number) => number,
  sMin: number,
  sMax: number,
  thetaMax?: number,
): RotationalSurface {
  return { a: () => 1, b: f, uMin: sMin, uMax: sMax, thetaMax };
}

/**
 * r'(u) for r(u) = W⁻¹(b(u)), by a LOCAL central difference with a small fixed
 * step — NOT from neighboring grid samples. r(u) can be very steep (e.g.
 * asinh(1/u) near u→0), where a grid-spacing derivative is wildly inaccurate and
 * makes the slope test a² ≥ r'² fail spuriously (it is a difference of two large
 * near-equal numbers). A local step keeps r' accurate independent of the grid,
 * and keeps `embeddableDomain` and `rotationalProfile` consistent.
 */
function radiusDeriv(geom: any, b: (u: number) => number, u: number): number {
  const eps = 1e-6 * Math.max(1, Math.abs(u));
  return (geom.radiusForCircum(b(u + eps)) - geom.radiusForCircum(b(u - eps))) / (2 * eps);
}

/** The embedded profile curve in cylindrical coordinates (also drawable on its own). */
export interface RevolutionProfile {
  r: (u: number) => number;
  h: (u: number) => number;
  uMin: number;
  uMax: number;
}

export interface EmbedOptions {
  /** Grid resolution for inverting/integrating the profile (default 256). */
  samples?: number;
  /** Direction of increasing h along the profile (default +1). */
  hSign?: 1 | -1;
  /** Starting axial height h(uMin) (default 0). */
  h0?: number;
}

/**
 * Compute the profile (r(u), h(u)) that embeds `surface` into `geom` as a surface
 * of revolution. Throws if `geom` is not a `RevolutionMetric`, or if the surface
 * cannot be embedded (b(u) outside the circumradius' range, or the slope
 * condition r'(u)² ≤ a(u)² fails).
 */
export function rotationalProfile<P, I>(
  surface: RotationalSurface,
  geom: Geometry<P, I>,
  opts: EmbedOptions = {},
): RevolutionProfile {
  if (!isRevolutionMetric<P, I>(geom)) {
    throw new Error(`rotationalProfile: "${geom.kind}" has no RevolutionMetric — no surfaces of revolution here`);
  }
  const N = opts.samples ?? 256;
  const hSign = opts.hSign ?? 1;
  const { a, b, uMin, uMax } = surface;

  // Grid: u_i, r_i = W⁻¹(b(u_i)).
  const us = new Array(N + 1);
  const rs = new Array(N + 1);
  const badB: number[] = [];
  for (let i = 0; i <= N; i++) {
    const u = uMin + ((uMax - uMin) * i) / N;
    us[i] = u;
    rs[i] = geom.radiusForCircum(b(u));
    if (!Number.isFinite(rs[i])) badB.push(u);
  }
  if (badB.length) {
    const where = badB.slice(0, 3).map((x) => x.toFixed(3)).join(', ');
    throw new Error(`rotationalProfile: b(u) is outside the circumradius range of "${geom.kind}" at u≈[${where}${badB.length > 3 ? ', …' : ''}]`);
  }

  // r'(u) by a local (grid-independent) central difference.
  const rp = new Array(N + 1);
  for (let i = 0; i <= N; i++) rp[i] = radiusDeriv(geom, b, us[i]);

  // h(u) = h0 + hSign·∫ √(ε(a² − r'²))/V(r) du, by cumulative trapezoid.
  // ε = +1 (spacelike axis, needs r'²≤a²) or −1 (timelike axis, needs r'²≥a²).
  const eps = axisSignOf(geom);
  const integrand = (i: number): number => {
    const av = a(us[i]);
    const d = eps * (av * av - rp[i] * rp[i]);
    if (d < -1e-6) {
      const cond = eps > 0 ? "r'(u)² ≤ a(u)²" : "r'(u)² ≥ a(u)² (meridian must stay spacelike)";
      throw new Error(`rotationalProfile: ${cond} violated at u≈${us[i].toFixed(3)} in "${geom.kind}" — the surface does not embed here`);
    }
    return Math.sqrt(Math.max(0, d)) / geom.axialStretch(rs[i]);
  };
  const hs = new Array(N + 1);
  hs[0] = opts.h0 ?? 0;
  for (let i = 1; i <= N; i++) {
    const du = us[i] - us[i - 1];
    hs[i] = hs[i - 1] + hSign * 0.5 * (integrand(i - 1) + integrand(i)) * du;
  }

  // Linear interpolation on the uniform grid.
  const interp = (ys: number[]) => (u: number): number => {
    if (u <= uMin) return ys[0];
    if (u >= uMax) return ys[N];
    const t = ((u - uMin) / (uMax - uMin)) * N;
    const i = Math.min(N - 1, Math.floor(t));
    const frac = t - i;
    return ys[i] * (1 - frac) + ys[i + 1] * frac;
  };
  return { r: interp(rs), h: interp(hs), uMin, uMax };
}

/**
 * The largest contiguous sub-interval of `[surface.uMin, surface.uMax]` on which
 * `surface` actually embeds into `geom` — where b(u) is within the circumradius'
 * range AND the slope condition r'(u)² ≤ a(u)² holds. Returns null if no portion
 * embeds. Use it to draw "only the part that fits" when a surface overflows a
 * geometry (e.g. the pseudosphere needs u ≥ 1 in E³, u ≥ √2 in S³, but all of it
 * fits in H³).
 */
export function embeddableDomain<P, I>(
  surface: RotationalSurface,
  geom: Geometry<P, I>,
  opts: { samples?: number; minAxialStretch?: number } = {},
): { uMin: number; uMax: number } | null {
  if (!isRevolutionMetric<P, I>(geom)) return null;
  const N = opts.samples ?? 512;
  // Optionally drop points where the axial stretch V(r) is below a floor — i.e.
  // near a horizon (V→0, e.g. the dS³ cosmological horizon), where the profile
  // runs to infinite proper time and can't be drawn.
  const Vfloor = opts.minAxialStretch ?? 0;
  const { a, b, uMin, uMax } = surface;
  const us = new Array(N + 1);
  const rs = new Array(N + 1);
  for (let i = 0; i <= N; i++) {
    us[i] = uMin + ((uMax - uMin) * i) / N;
    rs[i] = geom.radiusForCircum(b(us[i]));
  }
  const eps = axisSignOf(geom);
  const valid = new Array(N + 1);
  for (let i = 0; i <= N; i++) {
    const rp = radiusDeriv(geom, b, us[i]);
    const av = a(us[i]);
    valid[i] =
      Number.isFinite(rs[i]) &&
      Number.isFinite(rp) &&
      eps * (av * av - rp * rp) >= -1e-9 &&
      (Vfloor <= 0 || geom.axialStretch(rs[i]) >= Vfloor);
  }
  // Longest contiguous run of valid samples.
  let bestLo = -1, bestHi = -1, curLo = -1;
  for (let i = 0; i <= N; i++) {
    if (valid[i]) {
      if (curLo < 0) curLo = i;
      if (bestLo < 0 || i - curLo > bestHi - bestLo) { bestLo = curLo; bestHi = i; }
    } else {
      curLo = -1;
    }
  }
  if (bestLo < 0) return null;
  return { uMin: us[bestLo], uMax: us[bestHi] };
}

/** Embed an intrinsic `RotationalSurface` into `geom` as a drawable `GeoSurface`. */
export function embedRotational<P, I>(
  surface: RotationalSurface,
  geom: Geometry<P, I>,
  opts: EmbedOptions = {},
): GeoSurface<P> {
  const profile = rotationalProfile(surface, geom, opts);
  return surfaceOfRevolution(
    geom,
    (u: number) => ({ r: profile.r(u), h: profile.h(u) }),
    { sMin: surface.uMin, sMax: surface.uMax, thetaMax: surface.thetaMax },
  );
}
