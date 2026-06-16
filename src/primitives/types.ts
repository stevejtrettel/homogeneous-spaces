import type { Point } from '../geometry/types';

/**
 * An intrinsic, model-agnostic drawable. `sample` produces canonical-coordinate
 * points; a render backend projects and styles them. Primitives never reference
 * a model or the renderer. Generic over the canonical point type `P` (Vector3
 * for 2D geometries, Vector4 for 3D).
 */
export interface Drawable<P = Point> {
  sample(segments?: number): P[];
}
