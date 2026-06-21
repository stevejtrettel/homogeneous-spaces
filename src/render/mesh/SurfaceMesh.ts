import * as THREE from 'three';
import { Params } from '../../core/Params';
import type { Parametric, Rebuildable, Updatable } from '../../core/types';
import type { Point } from '../../geometry/types';
import type { Model } from '../../models/types';
import { GeoSurface } from '../../primitives/GeoSurface';
import { View, asView, type ViewLike } from '../View';

export interface SurfaceMeshOptions {
  uSegments?: number;
  vSegments?: number;
  color?: THREE.ColorRepresentation;
  opacity?: number;
  /**
   * A custom material to use instead of the default lit physical material — e.g.
   * a shader material that reads the `param` attribute (the intrinsic (u, v)
   * surface coordinates, emitted on every SurfaceMesh) to draw a grid. Its
   * `color`/`opacity` are still driven by this mesh's params.
   */
  material?: THREE.Material;
  /**
   * Override what the `param` attribute carries: instead of the domain (u, v),
   * emit `coord(point)` per vertex. Lets the shape stay a plain disk/sphere while
   * the grid keys on a different coordinate (e.g. distance from a geodesic).
   */
  coord?: (p: any) => [number, number];
}

/**
 * Renders a GeoSurface: samples the (u, v) grid, projects every vertex through
 * the model, triangulates and lights it (double-sided, translucent by default so
 * it doesn't hide the points and geodesics on it).
 */
export class SurfaceMesh<P = Point> extends THREE.Mesh implements Parametric, Rebuildable, Updatable {
  readonly params = new Params(this);

  declare uSegments: number;
  declare vSegments: number;
  declare color: THREE.ColorRepresentation;
  declare opacity: number;

  private surface: GeoSurface<P>;
  private view: View<P>;
  private mat: THREE.MeshPhysicalMaterial;
  private pose: any;
  private coordFn?: (p: P) => [number, number];

  constructor(surface: GeoSurface<P>, target: ViewLike<P>, opts: SurfaceMeshOptions = {}) {
    super();
    this.surface = surface;
    this.view = asView(target);
    this.pose = this.view.model.geometry.identity();
    this.coordFn = opts.coord;

    this.mat = (opts.material as THREE.MeshPhysicalMaterial | undefined) ?? new THREE.MeshPhysicalMaterial({
      color: opts.color ?? 0x4aa3ff,
      roughness: 0.4,
      metalness: 0,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: opts.opacity ?? 0.45,
    });
    this.material = this.mat;

    this.params
      .define('uSegments', opts.uSegments ?? 32, { triggers: 'rebuild', min: 2, max: 128, step: 1, label: 'U segments' })
      .define('vSegments', opts.vSegments ?? 32, { triggers: 'rebuild', min: 2, max: 128, step: 1, label: 'V segments' })
      .define('color', opts.color ?? 0x4aa3ff, { triggers: 'update', type: 'color', label: 'Surface color' })
      .define('opacity', opts.opacity ?? 0.45, { triggers: 'update', min: 0.05, max: 1, step: 0.05, label: 'Opacity' })
      .dependOn(this.view);

    this.rebuild();
  }

  private get model(): Model<P> {
    return this.view.model;
  }

  /** Move the surface by an isometry of the geometry (re-renders). */
  setPose(pose: any): void {
    this.pose = pose;
    this.rebuild();
  }

  rebuild(): void {
    if (this.geometry) this.geometry.dispose();
    const { grid, uSeg, vSeg } = this.surface.sample(this.uSegments, this.vSegments);
    const geom = this.model.geometry;

    const positions: number[] = [];
    for (const gp of grid) {
      const r = this.model.project(geom.apply(this.pose, gp));
      positions.push(r.x, r.y, r.z);
    }

    // The per-vertex grid coordinate (same row-major order as the grid) — the
    // domain (u, v) by default, or `coordFn(point)` if given (so a plain-shaped
    // surface can carry a different grid coordinate). Exposed as `param`.
    const params: number[] = [];
    const { uMin, uMax, vMin, vMax } = this.surface;
    let k = 0;
    for (let i = 0; i <= uSeg; i++) {
      const u = uMin + ((uMax - uMin) * i) / uSeg;
      for (let j = 0; j <= vSeg; j++, k++) {
        if (this.coordFn) {
          const c = this.coordFn(grid[k]);
          params.push(c[0], c[1]);
        } else {
          params.push(u, vMin + ((vMax - vMin) * j) / vSeg);
        }
      }
    }

    const indices: number[] = [];
    const stride = vSeg + 1;
    for (let i = 0; i < uSeg; i++) {
      for (let j = 0; j < vSeg; j++) {
        const a = i * stride + j;
        const b = (i + 1) * stride + j;
        const c = i * stride + j + 1;
        const d = (i + 1) * stride + j + 1;
        indices.push(a, b, d, a, d, c);
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('param', new THREE.Float32BufferAttribute(params, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    this.geometry = g;
  }

  update(): void {
    this.mat.color.set(this.color as THREE.ColorRepresentation);
    this.mat.opacity = this.opacity;
  }

  dispose(): void {
    this.geometry.dispose();
    this.mat.dispose();
    this.params.dispose();
  }
}
