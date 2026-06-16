import type { Point } from '../../geometry/types';
import { GeoPoint } from '../../primitives/GeoPoint';
import { Geodesic } from '../../primitives/Geodesic';
import type { ViewLike } from '../View';
import { PointMesh, type PointMeshOptions } from './PointMesh';
import { GeodesicTube, type GeodesicTubeOptions } from './GeodesicTube';

/**
 * The three.js mesh backend: turns intrinsic primitives + a model (or a shared
 * View) into reactive Object3D meshes (spheres, tubes). Generic over the
 * canonical point type `P` — the same backend serves 2D (Vector3) and 3D
 * (Vector4) geometries, and both flat charts and 3D models (ball, globe).
 *
 * Pass a shared `View` instead of a bare `Model` to make several drawables
 * switch models together (see render/View.ts).
 */
export class MeshBackend {
  point<P = Point>(p: GeoPoint<P>, target: ViewLike<P>, opts?: PointMeshOptions): PointMesh<P> {
    return new PointMesh<P>(p, target, opts);
  }

  geodesic<P = Point>(g: Geodesic<P>, target: ViewLike<P>, opts?: GeodesicTubeOptions): GeodesicTube<P> {
    return new GeodesicTube<P>(g, target, opts);
  }
}
