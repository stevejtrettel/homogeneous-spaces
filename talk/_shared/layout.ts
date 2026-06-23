// Shared stage-fitting helper for the static revolution-panel demos. (The eased,
// per-frame `fitStage` for the flowing demos lives in revolutionFlow.ts.)

import * as THREE from 'three';

/**
 * Snap-fit `group` so its bounding-box half-extent (max of the x/y sizes) becomes
 * `targetHalf`, then recentre it at `(cx, cy, 0)`. The shared fitter behind the
 * gallery panels (revolution / pseudosphere / collar / optical / …). `cy` defaults
 * to 0 (the common case: surfaces sit on the horizontal midline).
 */
export function fitGroup(group: THREE.Object3D, cx: number, targetHalf: number, cy = 0): void {
  let box = new THREE.Box3().setFromObject(group);
  if (box.isEmpty()) return;
  const size = box.getSize(new THREE.Vector3());
  group.scale.multiplyScalar(targetHalf / Math.max(1e-3, Math.max(size.x, size.y) / 2));
  box = new THREE.Box3().setFromObject(group);
  const c = box.getCenter(new THREE.Vector3());
  group.position.x += cx - c.x;
  group.position.y += cy - c.y;
  group.position.z += -c.z;
}
