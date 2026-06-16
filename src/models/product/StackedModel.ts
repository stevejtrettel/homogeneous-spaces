import { Vector3, Matrix3 } from 'three';
import type { Model, Domain } from '../types';
import type { Geometry } from '../../geometry/types';
import type { ProductPoint } from '../../geometry/ProductR';

/**
 * Stacks any 2D base model in the R direction to render a product geometry M × R.
 *
 * The base point is projected by the wrapped base model into the z = 0 plane,
 * and the R-height becomes the third (z) axis — so ANY flat base model (Poincaré
 * disk, Klein, upper half-plane, stereographic, Mercator, …) gives a model of
 * M × R for free. The fibre is rendered isometrically (z = fiberScale · h);
 * `fiberScale` is a display-only knob to stretch the R direction.
 *
 * Sizing reuses the base model's distortion (`scaleAt` / `jacobianAt` evaluated
 * at the base point), so points and tubes match the base picture; only their
 * z-position carries the height.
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
  /** Display-only vertical exaggeration of the R fibre. */
  fiberScale: number;

  constructor(productGeometry: Geometry<ProductPoint<B>, any>, baseModel: Model<B>, fiberScale = 1) {
    if (baseModel.renderDim !== 2) {
      throw new Error(`StackedModel needs a flat (renderDim 2) base model; got "${baseModel.name}"`);
    }
    this.geometry = productGeometry;
    this.base = baseModel;
    this.fiberScale = fiberScale;
    this.name = `${baseModel.name} × R`;
    this.domain = baseModel.domain;
  }

  project(p: ProductPoint<B>): Vector3 {
    const xy = this.base.project(p.base);
    return new Vector3(xy.x, xy.y, this.fiberScale * p.h);
  }

  unproject(v: Vector3): ProductPoint<B> {
    const base = this.base.unproject(new Vector3(v.x, v.y, 0));
    return { base, h: v.z / this.fiberScale };
  }

  scaleAt(p: ProductPoint<B>): number {
    return this.base.scaleAt(p.base);
  }

  jacobianAt(p: ProductPoint<B>): Matrix3 {
    return this.base.jacobianAt(p.base);
  }
}
