import { Params } from '../core/Params';
import type { Point } from '../geometry/types';
import type { Model } from '../models/types';

/**
 * A shared, reactive holder for the active model.
 *
 * Meshes `dependOn` a View and read `view.model` when rebuilding. Because
 * `model` is a reactive parameter with `triggers: 'rebuild'`, assigning a new
 * model cascades a rebuild through every dependent mesh at once — so a single
 * `view.model = klein` re-renders the whole scene in the new model. (A bare
 * Model passed to a mesh is auto-wrapped in its own View; only meshes that
 * share one View switch together.)
 */
export class View<P = Point> {
  readonly params = new Params(this);
  declare model: Model<P>;

  constructor(model: Model<P>) {
    this.params.define('model', model, { triggers: 'rebuild' });
  }
}

export type ViewLike<P = Point> = Model<P> | View<P>;

/** Normalize a Model-or-View to a View (wrapping a bare Model). */
export function asView<P>(target: ViewLike<P>): View<P> {
  return target instanceof View ? target : new View(target);
}
