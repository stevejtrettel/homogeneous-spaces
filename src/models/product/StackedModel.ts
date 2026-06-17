import { Vector3, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import type { Geometry } from '../../geometry/types';
import type { ProductPoint } from '../../geometry/ProductR';

/**
 * Stacks any 2D base model in the R direction to render a product geometry M × R.
 *
 * The base point is projected by the wrapped base model into a plane, and the
 * R-height becomes the perpendicular axis — so ANY flat base model (Poincaré
 * disk, Klein, upper half-plane, stereographic, Mercator, …) gives a model of
 * M × R for free. The fibre is rendered isometrically (height = fiberScale · h);
 * `fiberScale` is a display-only knob to stretch the R direction.
 *
 * `fibreAxis` chooses which render axis the fibre runs along: `'z'` (default)
 * lays the base in the X-Y plane with the fibre going into the screen; `'y'`
 * lays the base flat in the X-Z plane with the fibre VERTICAL — the natural
 * choice when the fibre is time (a Riemannian base × timelike R), so worldlines
 * stand up.
 *
 * Sizing reuses the base model's distortion (`scaleAt` / `jacobianAt` evaluated
 * at the base point), so points and tubes match the base picture; only their
 * fibre-position carries the height.
 *
 * The base model must be a flat chart (renderDim 2). A 3D base model such as the
 * globe already uses all three render axes and cannot be stacked.
 */
export class StackedModel<B> implements Model<ProductPoint<B>> {
  readonly name: string;
  readonly renderDim = 3;
  readonly domain: Domain;
  readonly geometry: Geometry<ProductPoint<B>, any>;
  private base: Model<B>;
  private fibreAxis: 'y' | 'z';
  /** Display-only exaggeration of the R fibre. */
  fiberScale: number;

  constructor(
    productGeometry: Geometry<ProductPoint<B>, any>,
    baseModel: Model<B>,
    fiberScale = 1,
    fibreAxis: 'y' | 'z' = 'z',
  ) {
    if (baseModel.renderDim !== 2) {
      throw new Error(`StackedModel needs a flat (renderDim 2) base model; got "${baseModel.name}"`);
    }
    this.geometry = productGeometry;
    this.base = baseModel;
    this.fiberScale = fiberScale;
    this.fibreAxis = fibreAxis;
    this.name = `${baseModel.name} × R`;
    this.domain = baseModel.domain;
  }

  project(p: ProductPoint<B>): Vector3 {
    const xy = this.base.project(p.base);
    const f = this.fiberScale * p.h;
    return this.fibreAxis === 'y' ? new Vector3(xy.x, f, xy.y) : new Vector3(xy.x, xy.y, f);
  }

  unproject(v: Vector3): ProductPoint<B> {
    const [bx, by, f] = this.fibreAxis === 'y' ? [v.x, v.z, v.y] : [v.x, v.y, v.z];
    const base = this.base.unproject(new Vector3(bx, by, 0));
    return { base, h: f / this.fiberScale };
  }

  scaleAt(p: ProductPoint<B>): number {
    return this.base.scaleAt(p.base);
  }

  jacobianAt(p: ProductPoint<B>): Matrix3 {
    return this.base.jacobianAt(p.base);
  }
}
