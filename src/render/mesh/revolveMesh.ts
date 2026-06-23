import * as THREE from 'three';
import type { Vector3 } from 'three';

const TWO_PI = 2 * Math.PI;

/**
 * Revolve a profile into a swept-surface BufferGeometry, rebuilt in place. `rows`
 * profile samples (i ∈ [0, rows)) × `NV` meridian steps; `ring(i, θ)` gives the
 * world point and `param(i, θ)` the (u, θ)-style attribute the grid shader reads.
 * Sets position + param + index and recomputes normals on `geom`. The fast per-frame
 * builder behind the "surface of revolution, flowing in curvature" demos (when the
 * profile must regenerate every frame and the grid `param` attribute is needed).
 */
export function buildRevolutionMesh(
  geom: THREE.BufferGeometry,
  rows: number,
  NV: number,
  ring: (i: number, theta: number) => Vector3,
  param: (i: number, theta: number) => [number, number],
): void {
  const pos: number[] = [], par: number[] = [], idx: number[] = [];
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j <= NV; j++) {
      const th = (TWO_PI * j) / NV;
      const y = ring(i, th); pos.push(y.x, y.y, y.z);
      const p = param(i, th); par.push(p[0], p[1]);
    }
  }
  const stride = NV + 1;
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < NV; j++) {
    const a = i * stride + j, b = (i + 1) * stride + j, c = i * stride + j + 1, d = (i + 1) * stride + j + 1;
    idx.push(a, b, d, a, d, c);
  }
  geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geom.setAttribute('param', new THREE.Float32BufferAttribute(par, 2));
  geom.setIndex(idx); geom.computeVertexNormals();
}
