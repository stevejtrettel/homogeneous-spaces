import * as THREE from 'three';
import { Params } from '../../core/Params';
import type { Parametric, Rebuildable, Updatable } from '../../core/types';
import type { Point } from '../../geometry/types';
import type { Model } from '../../models/types';
import { View, asView, type ViewLike } from '../View';
import { buildTubeGeometry } from './tube';

/** Anything that yields a polyline of canonical points (GeoCurve, Geodesic, …). */
export interface Sampleable<P> {
  sample(segments?: number): P[];
}

export interface CurveTubeOptions {
  width?: number;
  segments?: number;
  radialSegments?: number;
  color?: THREE.ColorRepresentation;
}

/**
 * Renders any sampleable curve as a tube of constant intrinsic width: each
 * sample is projected through the model and given render radius (width ·
 * scaleAt), so the tube tapers correctly. The generalization of GeodesicTube to
 * arbitrary curves.
 */
export class CurveTube<P = Point> extends THREE.Group implements Parametric, Rebuildable, Updatable {
  readonly params = new Params(this);

  declare width: number;
  declare segments: number;
  declare radialSegments: number;
  declare color: THREE.ColorRepresentation;

  private curve: Sampleable<P>;
  private view: View<P>;
  private mesh: THREE.Mesh;
  private mat: THREE.MeshPhysicalMaterial;
  private pose: any;

  constructor(curve: Sampleable<P>, target: ViewLike<P>, opts: CurveTubeOptions = {}) {
    super();
    this.curve = curve;
    this.view = asView(target);
    this.pose = this.view.model.geometry.identity();

    this.mat = new THREE.MeshPhysicalMaterial({
      color: opts.color ?? 0xffa94d,
      roughness: 0.35,
      clearcoat: 1,
      clearcoatRoughness: 0.3,
    });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat);
    this.add(this.mesh);

    this.params
      .define('width', opts.width ?? 0.04, { triggers: 'rebuild', min: 0.005, max: 0.15, step: 0.005, label: 'Tube width' })
      .define('segments', opts.segments ?? 160, { triggers: 'rebuild', min: 8, max: 512, step: 1, label: 'Segments' })
      .define('radialSegments', opts.radialSegments ?? 12, { triggers: 'rebuild', min: 3, max: 32, step: 1, label: 'Radial segs' })
      .define('color', opts.color ?? 0xffa94d, { triggers: 'update', type: 'color', label: 'Tube color' })
      .dependOn(this.view);

    this.rebuild();
  }

  private get model(): Model<P> {
    return this.view.model;
  }

  /** Move the curve by an isometry of the geometry (re-renders). */
  setPose(pose: any): void {
    this.pose = pose;
    this.rebuild();
  }

  rebuild(): void {
    this.mesh.geometry.dispose();
    const geom = this.model.geometry;
    const samples = this.curve.sample(this.segments).map((p) => geom.apply(this.pose, p));
    const projected = samples.map((p) => this.model.project(p));
    const radii = samples.map((p) => this.width * this.model.scaleAt(p));
    this.mesh.geometry = buildTubeGeometry(projected, radii, this.radialSegments);
  }

  update(): void {
    this.mat.color.set(this.color as THREE.ColorRepresentation);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mat.dispose();
    this.params.dispose();
  }
}
