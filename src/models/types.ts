import type { Vector3, Matrix3 } from 'three';
import type { Geometry, Point } from '../geometry/types';
// `Point` is the 2D default canonical type (Vector3); 3D models use Vector4.

/** Shape of a model's render-space domain (for boundaries, clipping, etc.). */
export type Domain =
  | { kind: 'disk'; radius: number }
  | { kind: 'halfplane' }
  | { kind: 'plane' }
  | { kind: 'sphere'; radius: number };

/**
 * A coordinate model (chart) for a geometry: maps canonical points into a
 * concrete picture and reports how the intrinsic metric is distorted there.
 *
 * `scaleAt` is the source of geometrically-correct sizing: a primitive of
 * intrinsic length L appears at render length ≈ L · scaleAt(p). Conformal
 * models (Poincaré, stereographic, Mercator) need only this scalar; non-
 * conformal models (Klein) additionally use the anisotropic `jacobianAt`.
 */
export interface Model<P = Point> {
  /** The geometry being charted. Concrete models narrow this to a concrete type. */
  readonly geometry: Geometry<P, any>;
  readonly name: string;
  /** Does this model render into R^2 (a flat chart) or R^3 (ball / globe)? */
  readonly renderDim: 2 | 3;
  readonly domain: Domain;

  /** Canonical point → render coordinates (always a Vector3; z = 0 for flat charts). */
  project(p: P): Vector3;
  /** Inverse of project (for authoring and picking). */
  unproject(x: Vector3): P;

  /**
   * Isotropic render length per unit intrinsic length. Exact for conformal
   * models; for non-conformal models (Klein) it is a scalar proxy used where an
   * anisotropic map is impractical (e.g. tube radius).
   */
  scaleAt(p: P): number;
  /**
   * The full local "render displacement per unit intrinsic displacement" map
   * g^(-1/2), as a Matrix3 acting on the render-space tangent. For conformal
   * models this is scaleAt · I; for Klein it is anisotropic (round intrinsic
   * disks render as ellipses).
   */
  jacobianAt(p: P): Matrix3;
}
