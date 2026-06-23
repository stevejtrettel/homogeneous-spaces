import { Vector3, Matrix3 } from 'three';
import type { Model, Domain } from './types';
import type { Geometry } from '../geometry/types';
import { hasToCylindrical } from '../geometry/capabilities';

/**
 * A geodesic-cylindrical *display* chart for any `Revolvable` geometry that
 * provides `toCylindrical`: it lays the revolution axis **vertical** and the
 * spatial slice in **geodesic-polar** coordinates —
 *
 *   `(r, θ, h) ↦ (r·cosθ,  vScale·h,  r·sinθ)`.
 *
 * A surface of revolution about that axis therefore renders as a literal surface
 * of revolution about the vertical (its profile `(r,h)` revolved). This is the
 * natural way to see revolutions in the Lorentzian geometries (`Mink³/dS³/AdS³`),
 * where the axis is timelike and `h` is proper time. It is a non-conformal
 * display chart, so `scaleAt` is a flat `1` (used only for tube widths); the
 * picture's job is the *shape*, not metrically-correct glyph sizing.
 */
export class CylinderModel<P> implements Model<P> {
  readonly name = 'Geodesic cylinder';
  readonly renderDim = 3;
  readonly domain: Domain = { kind: 'plane' };
  readonly geometry: Geometry<P, any>;
  /** Vertical (axis / time) exaggeration. */
  vScale: number;
  private rev: { toCylindrical(p: P): { r: number; theta: number; h: number }; cylindrical(): { point(r: number, theta: number, h: number): P } };

  constructor(geometry: Geometry<P, any>, vScale = 1) {
    if (!hasToCylindrical(geometry)) {
      throw new Error(`CylinderModel: "${geometry.kind}" has no toCylindrical (cannot use the geodesic-cylindrical chart)`);
    }
    this.geometry = geometry;
    this.rev = geometry;
    this.vScale = vScale;
  }

  project(p: P): Vector3 {
    const { r, theta, h } = this.rev.toCylindrical(p);
    return new Vector3(r * Math.cos(theta), this.vScale * h, r * Math.sin(theta));
  }

  unproject(x: Vector3): P {
    const r = Math.hypot(x.x, x.z);
    const theta = Math.atan2(x.z, x.x);
    return this.rev.cylindrical().point(r, theta, x.y / this.vScale);
  }

  scaleAt(): number {
    return 1;
  }

  jacobianAt(): Matrix3 {
    return new Matrix3();
  }
}
