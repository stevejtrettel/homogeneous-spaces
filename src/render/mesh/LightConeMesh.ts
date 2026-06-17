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
  size?: number;
  vertexRadius?: number;
  rimWidth?: number;
  opacity?: number;
  segments?: number;
  color?: THREE.ColorRepresentation;
}

const EPS = 1e-3;

/**
 * Renders an event in a Lorentzian geometry as its infinitesimal light cone.
 *
 * Each null tangent direction `n` is pushed through the chart — the render
 * direction `normalize(project(p + ε·n) − apex)` (null geodesics are straight,
 * so this is the exact chart differential in the limit). Apex = project(p);
 * anisotropy/tilt come from the (frame-independent) directions; size is
 * `size·scaleAt(p)`. We normalize so the cross-section is frame-independent (a
 * clean circle for an upright cone, a tilted ellipse for an anisotropic one).
 *
 * A 2D light cone is two null directions → an "x" of bright lines; a 3D one is a
 * circle of null directions → a translucent double-cone surface with a bright
 * rim and vertex. Same math, different-dimensional object.
 */
export class LightConeMesh<P = Point> extends THREE.Group implements Parametric, Rebuildable, Updatable {
  readonly params = new Params(this);

  declare size: number;
  declare vertexRadius: number;
  declare rimWidth: number;
  declare opacity: number;
  declare segments: number;
  declare color: THREE.ColorRepresentation;

  private event: GeoPoint<P>;
  private view: View<P>;
  private pose: any;
  private bright: THREE.MeshBasicMaterial;
  private faint: THREE.MeshBasicMaterial;

  constructor(event: GeoPoint<P>, target: ViewLike<P>, opts: LightConeMeshOptions = {}) {
    super();
    this.event = event;
    this.view = asView(target);
    this.pose = this.view.model.geometry.identity();
    this.bright = new THREE.MeshBasicMaterial({ color: opts.color ?? 0xffe066 });
    this.faint = new THREE.MeshBasicMaterial({ color: opts.color ?? 0xffe066, transparent: true, opacity: opts.opacity ?? 0.22, side: THREE.DoubleSide });

    this.params
      .define('size', opts.size ?? 0.25, { triggers: 'rebuild', min: 0.05, max: 1, step: 0.01, label: 'Cone size' })
      .define('vertexRadius', opts.vertexRadius ?? 0.04, { triggers: 'rebuild', min: 0.01, max: 0.2, step: 0.005, label: 'Vertex radius' })
      .define('rimWidth', opts.rimWidth ?? 0.012, { triggers: 'rebuild', min: 0.003, max: 0.05, step: 0.001, label: 'Rim width' })
      .define('opacity', opts.opacity ?? 0.22, { triggers: 'update', min: 0.0, max: 1, step: 0.02, label: 'Cone opacity' })
      .define('segments', opts.segments ?? 32, { triggers: 'rebuild', min: 6, max: 96, step: 1, label: 'Segments' })
      .define('color', opts.color ?? 0xffe066, { triggers: 'update', type: 'color', label: 'Color' })
      .dependOn(this.view);

    this.rebuild();
  }

  private get model(): Model<P> {
    return this.view.model;
  }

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
    const apex = this.model.project(p);

    // Bright vertex.
    const dot = new THREE.Mesh(new THREE.SphereGeometry(this.vertexRadius, 12, 12), this.bright);
    dot.position.copy(apex);
    this.add(dot);

    if (!isLorentzian(this.model.geometry)) return;
    const { timelike, spacelike } = geom.nullFrame(p);

    const L = this.size * this.model.scaleAt(p);
    // Push the frame through the chart once (its differential); since dProject is
    // linear and null geodesics are straight, every null render direction is then
    // ±C0 + cosφ·A + sinφ·B — no per-φ exp, and we can resample uniformly.
    const pushVec = (v: any): THREE.Vector3 =>
      this.model.project(geom.exp(p, v, EPS)).sub(apex).multiplyScalar(1 / EPS);
    const C0 = pushVec(timelike);
    const A = pushVec(spacelike[0]);

    if (spacelike.length === 1) {
      // 2D: the "x" — two null diameters (render dirs C0 ± A).
      for (const sgn of [1, -1]) {
        const e = C0.clone().addScaledVector(A, sgn);
        const len = e.length();
        if (len < 1e-9) continue;
        const d = e.multiplyScalar(L / len);
        this.add(new THREE.Mesh(buildTubeGeometry([apex.clone().sub(d), apex.clone().add(d)], [this.rimWidth, this.rimWidth], 8), this.bright));
      }
      return;
    }

    // 3D: double-cone surface + bright rim, sampled uniformly by arc length.
    const B = pushVec(spacelike[1]);
    const rim = (sgn: number): THREE.Vector3[] => {
      const K = Math.max(this.segments * 3, 96);
      const dense: THREE.Vector3[] = [];
      for (let i = 0; i < K; i++) {
        const phi = (i / K) * Math.PI * 2;
        const e = C0.clone().multiplyScalar(sgn).addScaledVector(A, Math.cos(phi)).addScaledVector(B, Math.sin(phi));
        const len = e.length();
        if (len > 1e-9) e.multiplyScalar(L / len);
        dense.push(apex.clone().add(e));
      }
      return resampleLoop(apex, dense, this.segments, L);
    };
    const future = rim(1);
    const past = rim(-1);
    this.add(new THREE.Mesh(coneSurface(apex, future), this.faint));
    this.add(new THREE.Mesh(coneSurface(apex, past), this.faint));
    this.add(new THREE.Mesh(rimTube(future, this.rimWidth), this.bright));
    this.add(new THREE.Mesh(rimTube(past, this.rimWidth), this.bright));
  }

  update(): void {
    this.bright.color.set(this.color as THREE.ColorRepresentation);
    this.faint.color.set(this.color as THREE.ColorRepresentation);
    this.faint.opacity = this.opacity;
  }

  dispose(): void {
    for (const c of this.children) (c as any).geometry?.dispose();
    this.bright.dispose();
    this.faint.dispose();
    this.params.dispose();
  }
}

/** Resample a closed loop to M points equally spaced by arc length, kept at radius L from `apex`. */
function resampleLoop(apex: THREE.Vector3, dense: THREE.Vector3[], M: number, L: number): THREE.Vector3[] {
  const n = dense.length;
  const cum = [0];
  for (let i = 0; i < n; i++) cum.push(cum[i] + dense[i].distanceTo(dense[(i + 1) % n]));
  const total = cum[n];
  const out: THREE.Vector3[] = [];
  let j = 0;
  for (let k = 0; k < M; k++) {
    const target = (k / M) * total;
    while (j < n - 1 && cum[j + 1] < target) j++;
    const t = (target - cum[j]) / ((cum[j + 1] - cum[j]) || 1);
    const d = dense[j].clone().lerp(dense[(j + 1) % n], t).sub(apex);
    const len = d.length();
    out.push(apex.clone().addScaledVector(d, len > 1e-9 ? L / len : 0));
  }
  return out;
}

/** A cone surface: triangle fan from `apex` to a closed `rim` ring. */
function coneSurface(apex: THREE.Vector3, rim: THREE.Vector3[]): THREE.BufferGeometry {
  const n = rim.length;
  const positions: number[] = [apex.x, apex.y, apex.z];
  for (const r of rim) positions.push(r.x, r.y, r.z);
  const indices: number[] = [];
  for (let i = 0; i < n; i++) indices.push(0, i + 1, ((i + 1) % n) + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/** A closed tube through the rim points. */
function rimTube(rim: THREE.Vector3[], width: number): THREE.BufferGeometry {
  const loop = [...rim, rim[0]];
  return buildTubeGeometry(loop, loop.map(() => width), 6);
}
