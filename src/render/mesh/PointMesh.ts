import * as THREE from 'three';
import { Params } from '../../core/Params';
import type { Parametric, Rebuildable, Updatable } from '../../core/types';
import type { Point } from '../../geometry/types';
import type { Model } from '../../models/types';
import { GeoPoint } from '../../primitives/GeoPoint';
import { View, asView, type ViewLike } from '../View';

export interface PointMeshOptions {
  radius?: number;
  detail?: number;
  color?: THREE.ColorRepresentation;
}

/** Lift a Matrix3 (linear part) + translation into a Matrix4. */
function compose(linear: THREE.Matrix3, t: THREE.Vector3): THREE.Matrix4 {
  const e = linear.elements; // column-major
  return new THREE.Matrix4().set(
    e[0], e[3], e[6], t.x,
    e[1], e[4], e[7], t.y,
    e[2], e[5], e[8], t.z,
    0, 0, 0, 1,
  );
}

/**
 * Renders a GeoPoint as a (unit) sphere transformed by the model's local
 * distortion: position = project(p), shape = radius · jacobianAt(p). For
 * conformal models the jacobian is isotropic so the point stays a round disk of
 * the correct intrinsic size; in the Klein model it is anisotropic, so the
 * point correctly renders as an ellipse.
 */
export class PointMesh<P = Point> extends THREE.Mesh implements Parametric, Rebuildable, Updatable {
  readonly params = new Params(this);

  declare radius: number;
  declare detail: number;
  declare color: THREE.ColorRepresentation;

  private point: GeoPoint<P>;
  private view: View<P>;
  private mat: THREE.MeshPhysicalMaterial;
  /** Current pose: a geometry isometry applied to the canonical point before projection. */
  private pose: any;

  constructor(point: GeoPoint<P>, target: ViewLike<P>, opts: PointMeshOptions = {}) {
    super();
    this.point = point;
    this.view = asView(target);
    this.pose = this.view.model.geometry.identity();
    this.matrixAutoUpdate = false;

    this.mat = new THREE.MeshPhysicalMaterial({
      color: opts.color ?? 0xff5a3c,
      roughness: 0.3,
      clearcoat: 1,
    });
    this.material = this.mat;

    this.params
      .define('radius', opts.radius ?? point.radius, { triggers: 'rebuild', min: 0.02, max: 0.4, step: 0.01, label: 'Point radius' })
      .define('detail', opts.detail ?? 24, { triggers: 'rebuild', min: 4, max: 48, step: 1, label: 'Detail' })
      .define('color', opts.color ?? 0xff5a3c, { triggers: 'update', type: 'color', label: 'Point color' })
      .dependOn(this.view);

    this.rebuild();
  }

  private get model(): Model<P> {
    return this.view.model;
  }

  /** Move the point by an isometry of the geometry (re-renders). */
  setPose(pose: any): void {
    this.pose = pose;
    this.rebuild();
  }

  rebuild(): void {
    if (this.geometry) this.geometry.dispose();
    this.geometry = new THREE.SphereGeometry(1, this.detail, this.detail);

    const p = this.model.geometry.apply(this.pose, this.point.p);
    const center = this.model.project(p);
    const linear = this.model.jacobianAt(p).multiplyScalar(this.radius);
    this.matrix.copy(compose(linear, center));
    this.matrixWorldNeedsUpdate = true;
  }

  update(): void {
    this.mat.color.set(this.color as THREE.ColorRepresentation);
  }

  dispose(): void {
    this.geometry.dispose();
    this.mat.dispose();
    this.params.dispose();
  }
}
