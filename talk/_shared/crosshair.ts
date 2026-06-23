// A coordinate crosshair: the two coordinate curves through a moving point — one
// of each family — plus a marker at their intersection, animated to show that
// (a, b) are coordinates. Reusable for any 2D coordinate system: pass the point
// map `pt(a, b)` and the two coordinate ranges.
//
//   circles:     (a,b) = (r, θ)  → curve_a = a circle, curve_b = a radial ray
//   equidistant: (a,b) = (s, d)  → curve_a = an orthogonal geodesic, curve_b = an equidistant curve
//
// `curve_a` holds `a` fixed and sweeps `b` (so it's the curve of constant a);
// `curve_b` holds `b` fixed and sweeps `a`. update(a, b) re-renders both and
// moves the marker.

import * as THREE from 'three';
import type { Vector3 } from 'three';
import type { Panel } from '../../src/render/Panel';

export interface CrosshairOptions {
  pt: (a: number, b: number) => Vector3;
  aRange: [number, number];
  bRange: [number, number];
  /** Colour of the curves + marker. */
  color: number;
  /** Curve tube widths; `widthA` defaults to `width`. */
  width?: number;
  widthA?: number;
  pointRadius?: number;
  segments?: number;
}

export interface Crosshair {
  update(a: number, b: number): void;
}

/** A static lit-sphere marker at a point (e.g. the origin of a coordinate system). */
export function pointMarker(panel: Panel<Vector3>, point: Vector3, color: number, radius = 0.05): THREE.Mesh {
  const marker = new THREE.Mesh(
    new THREE.SphereGeometry(1, 20, 14),
    new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 1 }),
  );
  panel.add(marker);
  marker.position.copy(panel.model.project(point));
  marker.scale.setScalar(radius * panel.model.scaleAt(point));
  return marker;
}

function sampleRange(range: [number, number], segs: number, f: (t: number) => Vector3): Vector3[] {
  const out: Vector3[] = [];
  for (let i = 0; i <= segs; i++) out.push(f(range[0] + (range[1] - range[0]) * (i / segs)));
  return out;
}

export function buildCrosshair(panel: Panel<Vector3>, o: CrosshairOptions): Crosshair {
  const segs = o.segments ?? 96;
  const cur = { a: (o.aRange[0] + o.aRange[1]) / 2, b: (o.bRange[0] + o.bRange[1]) / 2 };

  // curve of constant a (sweep b), and constant b (sweep a) — closures over `cur`.
  const curveConstA = { sample: () => sampleRange(o.bRange, segs, (b) => o.pt(cur.a, b)) };
  const curveConstB = { sample: () => sampleRange(o.aRange, segs, (a) => o.pt(a, cur.b)) };
  const tubeA = panel.curve(curveConstA, { color: o.color, width: o.widthA ?? o.width ?? 0.02 });
  const tubeB = panel.curve(curveConstB, { color: o.color, width: o.width ?? 0.02 });

  // The marker at the intersection: a small lit sphere sized to the model's local
  // scale (so it stays the correct intrinsic size in distorting charts).
  const radius = o.pointRadius ?? 0.05;
  const marker = new THREE.Mesh(
    new THREE.SphereGeometry(1, 24, 16),
    new THREE.MeshPhysicalMaterial({ color: o.color, roughness: 0.3, clearcoat: 1 }),
  );
  panel.add(marker);
  const model = panel.model;

  return {
    update(a: number, b: number): void {
      cur.a = a;
      cur.b = b;
      tubeA.rebuild();
      tubeB.rebuild();
      const P = o.pt(a, b);
      marker.position.copy(model.project(P));
      marker.scale.setScalar(radius * model.scaleAt(P));
    },
  };
}
