// A Panel: one geometry shown through one model, placed at a spot in world space
// (a row of panels = a side-by-side comparison of geometries). It owns a
// THREE.Group and forwards the MeshBackend draw calls through its own model,
// parenting the result into the group so the whole panel moves/scales together.

import * as THREE from 'three';
import type { Geometry } from '../../src/geometry/types';
import type { Model } from '../../src/models/types';
import type { MeshBackend } from '../../src/render/mesh/MeshBackend';
import type { GeoPoint } from '../../src/primitives/GeoPoint';
import type { GeoSurface } from '../../src/primitives/GeoSurface';
import type { Sampleable, CurveTubeOptions } from '../../src/render/mesh/CurveTube';
import type { PointMeshOptions } from '../../src/render/mesh/PointMesh';
import type { SurfaceMeshOptions } from '../../src/render/mesh/SurfaceMesh';

export class Panel<P> {
  readonly group = new THREE.Group();
  readonly geom: Geometry<P, any>;
  readonly model: Model<P>;
  private readonly mesh: MeshBackend;

  constructor(geom: Geometry<P, any>, model: Model<P>, mesh: MeshBackend) {
    this.geom = geom;
    this.model = model;
    this.mesh = mesh;
  }

  /** Place the panel's centre at (x, y, z) in world space. */
  placeAt(x: number, y = 0, z = 0): this {
    this.group.position.set(x, y, z);
    return this;
  }

  /** Uniformly scale the panel (e.g. to match display sizes across geometries). */
  setScale(s: number): this {
    this.group.scale.setScalar(s);
    return this;
  }

  /** Orient the panel (radians). E.g. a globe wants its pole up, tilted to camera. */
  orient(x = 0, y = 0, z = 0): this {
    this.group.rotation.set(x, y, z);
    return this;
  }

  /** Parent an arbitrary Object3D (e.g. a neutral stage) into the panel. */
  add<T extends THREE.Object3D>(obj: T): T {
    this.group.add(obj);
    return obj;
  }

  curve(c: Sampleable<P>, opts?: CurveTubeOptions) {
    return this.add(this.mesh.curve(c, this.model, opts));
  }

  surface(s: GeoSurface<P>, opts?: SurfaceMeshOptions) {
    return this.add(this.mesh.surface(s, this.model, opts));
  }

  point(p: GeoPoint<P>, opts?: PointMeshOptions) {
    return this.add(this.mesh.point(p, this.model, opts));
  }
}

/**
 * Add a panel to the scene with the standard talk dressing: parent its `stage`,
 * insert its group, and drop a world-space contact shadow just behind it (kept
 * out of the panel group so it stays camera-facing even when the panel is
 * rotated). The one-call mount every comparison demo shares.
 */
export function mountPanel<P>(
  scene: THREE.Scene,
  panel: Panel<P>,
  opts: { stage?: THREE.Object3D; shadowRadius?: number } = {},
): void {
  if (opts.stage) panel.add(opts.stage);
  scene.add(panel.group);
  if (opts.shadowRadius) {
    const shadow = contactShadow(opts.shadowRadius);
    const p = panel.group.position;
    shadow.position.set(p.x, p.y - 0.18, p.z - 0.05);
    scene.add(shadow);
  }
}

// A soft radial-gradient texture, built once and shared by all contact shadows.
let _shadowTex: THREE.Texture | null = null;
function shadowTexture(): THREE.Texture {
  if (_shadowTex) return _shadowTex;
  const s = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(48,44,38,0.55)'); // warm dark, to match the cream page
  g.addColorStop(0.5, 'rgba(48,44,38,0.22)');
  g.addColorStop(1, 'rgba(48,44,38,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _shadowTex = tex;
  return tex;
}

/**
 * A subtle contact/drop shadow: a soft blob on a camera-facing plane, meant to
 * sit just behind an object (parallel to the cream page) so a halo peeks out
 * around it — grounding it without a visible floor. Place it in world space
 * (not inside a rotated panel) so it stays facing the camera.
 */
export function contactShadow(radius: number, opacity = 0.6): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, opacity, depthWrite: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.8, radius * 2.8), mat);
  m.renderOrder = -1;
  return m;
}

/**
 * A neutral globe stage for a renderDim-3 (sphere) panel: a solid sphere drawn
 * just under the unit radius so curves on the sphere sit proud of it. Lit, so it
 * reads as a 3D form.
 */
export function globeStage(radius: number, color: THREE.ColorRepresentation): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0 });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 48), mat);
}

/**
 * A neutral flat disk stage for a renderDim-2 (disk-domain) panel — e.g. the
 * Poincaré disk, whose boundary circle is meaningful. Pushed slightly back so
 * curves (at z = 0) render in front; unlit flat fill, with an optional subtle
 * boundary ring (`border`) for definition.
 */
export function diskStage(radius: number, color: THREE.ColorRepresentation, border?: THREE.ColorRepresentation): THREE.Object3D {
  const g = new THREE.Group();
  const fill = new THREE.Mesh(new THREE.CircleGeometry(radius, 128), new THREE.MeshBasicMaterial({ color }));
  fill.position.z = -0.01;
  g.add(fill);
  if (border !== undefined) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 0.993, radius, 128), new THREE.MeshBasicMaterial({ color: border }));
    ring.position.z = -0.008;
    g.add(ring);
  }
  return g;
}

/**
 * A neutral flat square stage for a renderDim-2 (plane-domain) panel — e.g. the
 * Euclidean plane, a square patch. Same conventions as diskStage, with an
 * optional border drawn as the square's outline.
 */
export function squareStage(side: number, color: THREE.ColorRepresentation, border?: THREE.ColorRepresentation): THREE.Object3D {
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(side, side);
  const fill = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color }));
  fill.position.z = -0.01;
  g.add(fill);
  if (border !== undefined) {
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: border }));
    edges.position.z = -0.008;
    g.add(edges);
  }
  return g;
}
