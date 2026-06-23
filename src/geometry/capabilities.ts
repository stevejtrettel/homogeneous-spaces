import type { Geometry } from './types';

/**
 * Optional geometry capabilities, discovered by duck-typing (like `isLorentzian`
 * in geometry/lorentzian.ts). A geometry implements the ones it actually
 * supports; callers query with the guards and throw a clear error when a needed
 * capability is absent, rather than silently doing the wrong thing.
 *
 *   - `Symmetric`  — transvection (geodesic-flow isometry). An isometry only in
 *                    symmetric spaces, so it is NOT part of the core interface.
 *   - `Revolvable` — has a distinguished axis with an SO(2) rotation isometry, so
 *                    surfaces of revolution make sense. (Sol, for instance, has no
 *                    rotational symmetry and is deliberately NOT Revolvable.)
 *   - `PolarBase`  — a 2D geometry with rotation about, and polar coordinates
 *                    around, its origin. Lets a product M × R revolve about a
 *                    vertical fibre without the product knowing the base's type.
 */

/** Cylindrical coordinates (r from axis, θ around it, h along it) → a point. */
export interface Cylindrical<P> {
  point(r: number, theta: number, h: number): P;
}

/** A symmetric space: the transvection along the geodesic through `p` with tangent `v` is an isometry. */
export interface Symmetric<P, I> {
  transvection(p: P, v: P, t?: number): I;
}

/** A geometry with a canonical rotation axis (so surfaces of revolution exist). */
export interface Revolvable<P, I> {
  /** Cylindrical coordinates about the canonical axis. */
  cylindrical(): Cylindrical<P>;
  /** The isometry rotating by `angle` about that axis (the "spin"). */
  axisRotation(angle: number): I;
  /**
   * Inverse of `cylindrical().point`: recover `(r, θ, h)` from a point. Optional —
   * needed by the geodesic-cylindrical display chart (`CylinderModel`), which lays
   * the axis vertical and the spatial slice in geodesic-polar.
   */
  toCylindrical?(p: P): { r: number; theta: number; h: number };
}

/**
 * A `Revolvable` geometry that also exposes the metric coefficients of its
 * cylindrical chart, `ds²_cyl = dr² + W(r)² dθ² + V(r)² dh²`. This is what lets a
 * surface-of-revolution be built from an intrinsic metric a(u)²du² + b(u)²dθ²:
 * the embedder solves `r(u) = W⁻¹(b(u))` and `h'(u) = √(a² − r'²)/V(r)`.
 */
export interface RevolutionMetric<P, I> extends Revolvable<P, I> {
  /** W(r): the dθ metric factor at axis-distance r (circumference / 2π). */
  circumRadius(r: number): number;
  /** V(r): the dh metric factor (axial stretch); ≡ 1 for products. */
  axialStretch(r: number): number;
  /** W⁻¹(b): the axis-distance r whose circumradius is b. */
  radiusForCircum(b: number): number;
  /**
   * ε, the causal sign of the axis in ds²_cyl = dr² + W²dθ² + ε V²dh²: +1 for a
   * spacelike axis (Riemannian ambient), −1 for a timelike axis (Lorentzian
   * ambient — the only way to revolve with a compact rotation). Optional: the
   * embedder defaults it to −1 for Lorentzian geometries and +1 otherwise, so
   * geometries normally don't implement it.
   */
  axisSign?(): number;
}

/** A 2D geometry with rotation about and polar coordinates around its origin. */
export interface PolarBase<P, I> {
  /** exp(origin, direction(θ), r): the point at polar radius `r`, angle `θ`. */
  polar(r: number, theta: number): P;
  /** The isometry rotating by `angle` about the origin. */
  rotateAboutOrigin(angle: number): I;
  /** W(r): the dθ metric factor of the base polar metric dr² + W(r)² dθ². */
  circumRadius(r: number): number;
  /** W⁻¹(b): the polar radius r whose circumradius is b. */
  radiusForCircum(b: number): number;
}

export function isSymmetric<P, I>(g: Geometry<P, I>): g is Geometry<P, I> & Symmetric<P, I> {
  return typeof (g as any).transvection === 'function';
}

export function isRevolvable<P, I>(g: Geometry<P, I>): g is Geometry<P, I> & Revolvable<P, I> {
  return typeof (g as any).cylindrical === 'function' && typeof (g as any).axisRotation === 'function';
}

export function isRevolutionMetric<P, I>(g: Geometry<P, I>): g is Geometry<P, I> & RevolutionMetric<P, I> {
  return (
    isRevolvable(g) &&
    typeof (g as any).circumRadius === 'function' &&
    typeof (g as any).axialStretch === 'function' &&
    typeof (g as any).radiusForCircum === 'function'
  );
}

export function isPolarBase<P, I>(g: Geometry<P, I>): g is Geometry<P, I> & PolarBase<P, I> {
  return typeof (g as any).polar === 'function' && typeof (g as any).rotateAboutOrigin === 'function';
}

/**
 * A `Revolvable` geometry that also provides the optional `toCylindrical` inverse
 * (recovering `(r, θ, h)` from a point). Required by the geodesic-cylindrical
 * display chart (`CylinderModel`); queried so the chart asks rather than sniffs.
 */
export function hasToCylindrical<P, I>(
  g: Geometry<P, I>,
): g is Geometry<P, I> & Revolvable<P, I> & { toCylindrical(p: P): { r: number; theta: number; h: number } } {
  return isRevolvable(g) && typeof (g as any).toCylindrical === 'function';
}

/**
 * Cylindrical coordinates (r from axis, θ about it, h along it) of a geometry's
 * canonical axis — dispatches to its own `Revolvable` implementation, and throws
 * (no guessing) for geometries with no rotation axis (e.g. Sol, or a Lorentzian
 * space here). The guarded accessor behind every surface of revolution.
 */
export function cylindrical<P>(geom: Geometry<P, any>): Cylindrical<P> {
  if (!isRevolvable<P, any>(geom)) {
    throw new Error(`cylindrical: "${geom.kind}" has no rotation axis (not Revolvable); surfaces of revolution are undefined here`);
  }
  return geom.cylindrical();
}

/**
 * The isometry rotating by `angle` about the geometry's canonical axis — i.e. it
 * sends cyl.point(r, θ, h) ↦ cyl.point(r, θ + angle, h), the "spin" used to revolve
 * a profile. Throws for geometries without a rotation axis.
 */
export function axisRotation<P, I = any>(geom: Geometry<P, I>, angle: number): I {
  if (!isRevolvable<P, I>(geom)) {
    throw new Error(`axisRotation: "${geom.kind}" has no rotation axis (not Revolvable)`);
  }
  return geom.axisRotation(angle);
}
