import type { Vector3, Matrix3 } from 'three';

/**
 * Canonical representations live in the (dim + 1)-dimensional ambient space:
 * a 2D geometry uses Vector3 / Matrix3 (ambient R^3), a 3D geometry uses
 * Vector4 / Matrix4 (ambient R^4). The Geometry interface is therefore generic
 * over the point type `P` and isometry type `I`; these aliases are the 2D
 * defaults so existing 2D code reads `Geometry` unparameterized.
 */
export type Point = Vector3;
export type Tangent = Vector3;
export type Isometry = Matrix3;

/**
 * A homogeneous space described intrinsically — no reference to any picture.
 * Models turn these canonical points into renderable coordinates.
 *
 * @typeParam P canonical point/tangent type (Vector3 for 2D, Vector4 for 3D)
 * @typeParam I isometry type (Matrix3 for 2D, Matrix4 for 3D)
 */
export interface Geometry<P = Point, I = Isometry> {
  readonly dim: number;
  /** Curvature k (0 for euclidean, <0 hyperbolic, >0 spherical). */
  readonly curvature: number;
  readonly kind: string;

  /**
   * Magnitude of the geodesic separation (proper length). For Lorentzian
   * geometries this is |interval| — a separation magnitude, not a metric; the
   * causal character lives in the `Lorentzian` interface.
   */
  distance(p: P, q: P): number;

  /**
   * The metric: the inner product of tangent vectors `u`, `v` at `p`. Indefinite
   * for Lorentzian geometries. This is the one primitive that does NOT assume a
   * quadric — every metric geometry has it, and frames, light cones and the
   * numerical geodesic engine all derive from it. Quadric geometries realize it
   * as the ambient form restricted to the tangent space.
   */
  metric(p: P, u: P, v: P): number;

  /**
   * A spanning set of tangent directions at `p` (rank `dim`, not necessarily
   * orthonormal nor minimal). Combined with `metric`, this yields orthonormal
   * frames / null cones generically (see geometry/frames.ts). Quadric geometries
   * return the ambient basis projected onto T_pM; chart geometries return their
   * coordinate directions.
   */
  frameBasis(p: P): P[];

  /** The basepoint of the canonical chart (the "origin" the models center on). */
  origin(): P;

  /** Exponential map: flow from `p` along tangent `v` for parameter `t`. */
  exp(p: P, v: P, t?: number): P;

  /** Inverse of exp: the tangent at `p` whose geodesic reaches `q` at t = 1. */
  log(p: P, q: P): P;

  /**
   * Unit-domain parametrization of the geodesic p→q over t ∈ [0, 1]. Assumes a
   * connecting geodesic exists (always true for the Riemannian geometries; for
   * Lorentzian ones, call on causally/connectable pairs).
   */
  geodesic(p: P, q: P): (t: number) => P;

  // Isometries (the group action) — the engine of animation.
  identity(): I;
  /**
   * The canonical isometry taking `origin()` to `p`. Exists for every homogeneous
   * space (the homogeneity witness) — unlike `translation`, which is an isometry
   * only in symmetric spaces. Use this (and the group law) to place/move objects
   * in spaces that are homogeneous but not symmetric.
   */
  originMap(p: P): I;
  apply(g: I, p: P): P;
  compose(g: I, h: I): I;
  /** The inverse group element. */
  inverse(g: I): I;

  /** Project a drifting point back exactly onto the space. */
  normalize(p: P): P;
}

/** Reusable 3x3 alias for model jacobians etc. */
export type Mat3 = Matrix3;
