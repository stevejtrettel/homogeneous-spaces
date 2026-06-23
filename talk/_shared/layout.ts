// Shared stage-fitting helpers for the revolution-panel demos: `fitGroup` (snap)
// for the static galleries, `fitStage` (eased, per-frame) for the flowing demos.

import * as THREE from 'three';
import { Vector3, Box3 } from 'three';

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

export interface FitState { sc: number; c: Vector3; init: boolean }
export const newFitState = (): FitState => ({ sc: 1, c: new Vector3(), init: false });

/**
 * Scale + centre `stage` so the bounding box of `target` fills `fit`. Measure the
 * surface mesh ALONE (not axis circles / horizon cylinders that bloat for k>0). Pass
 * a `state` to low-pass the scale/centre toward their targets (kills the chaotic
 * flashing when the embeddable domain snaps to its scan grid); omit it to snap.
 * `yWeight` down-weights the vertical extent in the fit (e.g. 0.8 to let tall cusps
 * overflow a little). The eased, per-frame fitter behind the flowing demos.
 */
export function fitStage(stage: THREE.Object3D, target: THREE.Object3D, fit: number, state?: FitState, ease = 0.16, yWeight = 1): void {
  stage.scale.setScalar(1);
  stage.position.set(0, 0, 0);
  const box = new Box3().setFromObject(target);
  if (box.isEmpty()) return;
  const sz = box.getSize(new Vector3());
  const scT = fit / Math.max(0.4, Math.max(sz.x, sz.y * yWeight, sz.z));
  const cT = box.getCenter(new Vector3());
  if (!state) { stage.scale.setScalar(scT); stage.position.copy(cT).multiplyScalar(-scT); return; }
  if (!state.init) { state.sc = scT; state.c.copy(cT); state.init = true; }
  else { state.sc += (scT - state.sc) * ease; state.c.lerp(cT, ease); }
  stage.scale.setScalar(state.sc);
  stage.position.copy(state.c).multiplyScalar(-state.sc);
}
