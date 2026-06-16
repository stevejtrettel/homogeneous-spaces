import * as THREE from 'three';
import { Params } from '../../core/Params';
import type { Parametric, Rebuildable, Updatable } from '../../core/types';
import type { Point } from '../../geometry/types';
import type { Model } from '../../models/types';
import { GeoPoint } from '../../primitives/GeoPoint';
import { isLorentzian } from '../../geometry/lorentzian';
import { View, asView, type ViewLike } from '../View';
import { buildTubeGeometry } from './tube';

export interface LightConeMeshOptions {
  dotRadius?: number;
  armLength?: number;
  armWidth?: number;
  color?: THREE.ColorRepresentation;
}

/**
 * Renders an event in a Lorentzian geometry as a dot plus its infinitesimal
 * light cone — the "x" of the two null directions.
 *
 * The arm directions are the CHART pushforward of the geometry's null tangents:
 * step a small ε along each null geodesic, project, and take the render
 * displacement. So conformal charts give ±45° automatically and non-conformal
 * charts (e.g. Rindler) make the cone tilt — no per-model code. Arm length and
 * dot size scale with the model's conformal factor (`scaleAt`).
 */
export class LightConeMesh<P = Point> extends THREE.Group implements Parametric, Rebuildable, Updatable {
  readonly params = new Params(this);

  declare dotRadius: number;
  declare armLength: number;
  declare armWidth: number;
  declare color: THREE.ColorRepresentation;

  private event: GeoPoint<P>;
  private view: View<P>;
  private pose: any;
  private mat: THREE.MeshBasicMaterial;

  constructor(event: GeoPoint<P>, target: ViewLike<P>, opts: LightConeMeshOptions = {}) {
    super();
    this.event = event;
    this.view = asView(target);
    this.pose = this.view.model.geometry.identity();
    this.mat = new THREE.MeshBasicMaterial({ color: opts.color ?? 0xffe066 });

    this.params
      .define('dotRadius', opts.dotRadius ?? 0.05, { triggers: 'rebuild', min: 0.01, max: 0.2, step: 0.005, label: 'Dot radius' })
      .define('armLength', opts.armLength ?? 0.3, { triggers: 'rebuild', min: 0.05, max: 1, step: 0.01, label: 'Cone size' })
      .define('armWidth', opts.armWidth ?? 0.012, { triggers: 'rebuild', min: 0.003, max: 0.05, step: 0.001, label: 'Arm width' })
      .define('color', opts.color ?? 0xffe066, { triggers: 'update', type: 'color', label: 'Color' })
      .dependOn(this.view);

    this.rebuild();
  }

  private get model(): Model<P> {
    return this.view.model;
  }

  /** Move the event by an isometry of the geometry (re-renders). */
  setPose(pose: any): void {
    this.pose = pose;
    this.rebuild();
  }

  rebuild(): void {
    for (const c of this.children.slice()) {
      this.remove(c);
      (c as any).geometry?.dispose();
    }

    const geom: any = this.model.geometry;
    const p = geom.apply(this.pose, this.event.p);
    const center = this.model.project(p);
    const sc = this.model.scaleAt(p);

    // The event dot.
    const dot = new THREE.Mesh(new THREE.SphereGeometry(this.dotRadius * sc, 16, 16), this.mat);
    dot.position.copy(center);
    this.add(dot);

    // The light-cone "x": two null diameters via the chart pushforward. Note we
    // use the chart differential (project∘exp along the null geodesic), NOT the
    // model's jacobianAt (= g^{-1/2}, the metric SHAPE map used to size points):
    // null directions have zero metric length, so only the chart's pushforward
    // of the actual null tangents gives their render orientation.
    if (isLorentzian(this.model.geometry)) {
      const L = this.armLength * sc;
      const eps = 1e-3;
      for (const n of geom.nullBasis(p)) {
        const q = geom.exp(p, n, eps);
        const dir = this.model.project(q).sub(center);
        dir.z = 0;
        if (dir.lengthSq() < 1e-20) continue;
        dir.normalize();
        const a = center.clone().addScaledVector(dir, -L);
        const b = center.clone().addScaledVector(dir, L);
        const tube = new THREE.Mesh(buildTubeGeometry([a, b], [this.armWidth, this.armWidth], 8), this.mat);
        this.add(tube);
      }
    }
  }

  update(): void {
    this.mat.color.set(this.color as THREE.ColorRepresentation);
  }

  dispose(): void {
    for (const c of this.children) (c as any).geometry?.dispose();
    this.mat.dispose();
    this.params.dispose();
  }
}
