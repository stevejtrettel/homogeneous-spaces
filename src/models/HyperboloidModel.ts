import { Vector3, Matrix3 } from 'three';
import type { Model, Domain } from './types';
import type { Geometry } from '../geometry/types';
import { isLorentzian } from '../geometry/lorentzian';

/**
 * The "embedding" view of a 2D quadric geometry: draw the canonical point — which
 * already lives in the ambient (2+1) space R³ — directly as the quadric surface in
 * render R³. For S²(k) this is the round sphere; for H²(k), dS₂, AdS₂ it is the
 * corresponding hyperboloid (one- or two-sheeted) in Minkowski R^{2,1}, shown in
 * Euclidean R³ (so it is a faithful picture of the *shape*, non-conformal —
 * `scaleAt=1`, like the other display charts).
 *
 * `up` selects which ambient axis is drawn vertical (Y), so the distinguished
 * direction stands up: e.g. the timelike axis for H²/dS₂ (giving the bowl / the
 * waisted one-sheeted hyperboloid with time vertical), the spacelike axis for
 * AdS₂ (time runs around the horizontal circles), the pole for S².
 */
export class HyperboloidModel implements Model<Vector3> {
  readonly name = 'Embedding (quadric in R³)';
  readonly renderDim = 3;
  readonly domain: Domain;
  readonly geometry: Geometry<Vector3, Matrix3>;
  /** Ambient index (0,1,2) drawn vertical. */
  readonly up: number;

  constructor(geometry: Geometry<Vector3, Matrix3>, up = 0) {
    this.geometry = geometry;
    this.up = up;
    // The ambient quadric ⟨x,x⟩ = ±ρ² is the compact round sphere exactly when the
    // ambient form is definite — i.e. Riemannian (non-Lorentzian) with positive
    // curvature. Every other case (H², dS₂, AdS₂) is an unbounded hyperboloid → a
    // 'plane' domain. The sphere's radius is ρ = 1/√k.
    const isSphere = !isLorentzian(geometry) && geometry.curvature > 0;
    this.domain = isSphere ? { kind: 'sphere', radius: 1 / Math.sqrt(geometry.curvature) } : { kind: 'plane' };
  }

  project(p: Vector3): Vector3 {
    const a = [p.x, p.y, p.z];
    const k = this.up;
    return new Vector3(a[(k + 1) % 3], a[k], a[(k + 2) % 3]);
  }

  unproject(r: Vector3): Vector3 {
    const a = [0, 0, 0];
    const k = this.up;
    a[k] = r.y;
    a[(k + 1) % 3] = r.x;
    a[(k + 2) % 3] = r.z;
    return this.geometry.normalize(new Vector3(a[0], a[1], a[2]));
  }

  scaleAt(): number {
    return 1;
  }

  jacobianAt(): Matrix3 {
    return new Matrix3();
  }
}
