import { arclengthSurface, type RotationalSurface } from './revolution';

/**
 * A small catalog of standard intrinsic surfaces, as `RotationalSurface`s. Each
 * is defined once, by its own metric, and can be embedded into any geometry —
 * the point of the system being to see the SAME surface across spaces.
 *
 * Several are given in the arclength form ds² + f(s)² dθ², where the Gaussian
 * curvature is K = −f''/f, so the constant-curvature cases have especially clean
 * profiles (f'' = −Kf): sphere f = sin, plane/cone f = s, pseudosphere f = e^{−s}.
 */

/** The round sphere of radius `R` (K = 1/R²): ds² = ds² + (R sin(s/R))² dθ². */
export function roundSphere(R = 1): RotationalSurface {
  return arclengthSurface((s) => R * Math.sin(s / R), 0, Math.PI * R);
}

/** A flat cylinder of the given `radius` and `height`: ds² = ds² + radius² dθ². */
export function flatCylinder(radius = 0.6, height = 2): RotationalSurface {
  return arclengthSurface(() => radius, 0, height);
}

/** A flat cone of half-angle `alpha` and slant `length`: ds² = ds² + (sin α · s)² dθ². */
export function cone(alpha = Math.PI / 6, length = 1.5): RotationalSurface {
  return arclengthSurface((s) => Math.sin(alpha) * s, 0, length);
}

/**
 * The pseudosphere, constant curvature K = −1, in the upper-half-plane form
 * ds² = (du² + dθ²)/u² — i.e. a(u) = b(u) = 1/u. This is a patch of H² as a
 * surface of revolution. In E³ it is the tractricoid: r(u) = 1/u, valid for
 * u ≥ 1 (the rim at u = 1, the infinite cusp as u → ∞); `uMin ≥ 1` is required
 * to embed it there.
 */
export function pseudosphere(uMin = 1, uMax = 5): RotationalSurface {
  return { a: (u) => 1 / u, b: (u) => 1 / u, uMin, uMax };
}

/**
 * The collar around a closed geodesic: the constant-curvature K = −1 surface of
 * revolution whose waist is itself a CORE GEODESIC — intrinsically the hyperbolic
 * cylinder H²/⟨z ↦ λz⟩. In Fermi coordinates about that geodesic the metric is
 * dr² + cosh²(r) dt², so a(u) = 1, b(u) = waist·cosh(u) (K = −b''/b = −1 for any
 * waist), with the core geodesic at u = 0: there b'(0) = 0, so the waist circle is
 * itself a closed geodesic. `waist` = L/2π fixes the core-geodesic length L.
 *
 * Unlike the pseudosphere (a one-rim funnel running to a cusp), the collar is
 * symmetric: it embeds wholly in H³ (flaring out both ways), and as a symmetric
 * TWO-rim band in E³ and — for a small enough waist — in S³ (the waist must fit
 * inside the sphere's largest circle). With waist = 0.5 all three embed.
 */
export function collar(waist = 0.5, uHalf = 2.5): RotationalSurface {
  return arclengthSurface((u) => waist * Math.cosh(u), -uHalf, uHalf);
}

/**
 * The catenoid (a minimal surface) with waist `c`: profile r = c·cosh(z/c), so
 * a(u) = cosh(u/c) and b(u) = c·cosh(u/c) over u = z ∈ [−halfHeight, halfHeight].
 */
export function catenoid(c = 0.5, halfHeight = 1): RotationalSurface {
  return {
    a: (u) => Math.cosh(u / c),
    b: (u) => c * Math.cosh(u / c),
    uMin: -halfHeight,
    uMax: halfHeight,
  };
}
