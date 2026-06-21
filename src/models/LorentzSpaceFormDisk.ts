import { Vector3, Matrix3 } from 'three';
import type { Model, Domain } from './types';
import { LorentzSpaceForm2 } from '../geometry/LorentzSpaceForm2';

/**
 * The unified conformal chart of `LorentzSpaceForm2(k)`, for any real `k` — the
 * Lorentzian twin of `SpaceFormDisk`. One projection, no explicit `k`:
 *
 *   (yₛ, y_t) = ( 2·p₂ / (1 + p₀),  2·p₁ / (1 + p₀) )      (space horizontal, time vertical)
 *
 * stereographic from the antipode of the origin. Because it is CONFORMAL, null
 * geodesics render as straight ±45° lines for every `k` (the Penrose-style picture):
 * the de Sitter "diamond" (k>0), the flat Minkowski plane (k=0), and the anti–de
 * Sitter strip (k<0) are one chart. The conformal factor carries the curvature,
 * `scaleAt = 1 + (k/4)·(−y_t² + yₛ²)` (the spatial Minkowski norm of the image).
 */
export class LorentzSpaceFormDisk implements Model<Vector3> {
  readonly name = 'Lorentzian conformal disk';
  readonly renderDim = 2;
  readonly domain: Domain = { kind: 'plane' };
  readonly geometry: LorentzSpaceForm2;
  private readonly k: number;

  constructor(geometry: LorentzSpaceForm2) {
    this.geometry = geometry;
    this.k = geometry.curvature;
  }

  project(p: Vector3): Vector3 {
    const d = 1 + p.x; // 1 + p₀
    return new Vector3((2 * p.z) / d, (2 * p.y) / d, 0); // (space, time, 0)
  }

  unproject(y: Vector3): Vector3 {
    const ys = y.x, yt = y.y; // space, time
    const m2 = -yt * yt + ys * ys; // spatial Minkowski norm of the image
    const denom = 4 + this.k * m2;
    return new Vector3((4 - this.k * m2) / denom, (4 * yt) / denom, (4 * ys) / denom);
  }

  scaleAt(p: Vector3): number {
    const y = this.project(p);
    return 1 + (this.k / 4) * (-y.y * y.y + y.x * y.x);
  }

  jacobianAt(p: Vector3): Matrix3 {
    return new Matrix3().multiplyScalar(this.scaleAt(p));
  }
}
