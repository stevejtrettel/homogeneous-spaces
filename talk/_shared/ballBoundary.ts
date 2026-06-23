import * as THREE from 'three';
import { PALETTE } from './theme';

/**
 * A faint translucent ideal-boundary sphere (e.g. ∂H³ for the Poincaré ball): unit
 * radius, drawn BackSide so it reads as an enclosing shell rather than a solid. The
 * returned mesh carries a `dispose()` that frees its geometry + material.
 */
export function ballBoundary(opacity = 0.06): THREE.Mesh {
  const g = new THREE.SphereGeometry(1, 64, 48);
  const m = new THREE.MeshBasicMaterial({ color: PALETTE.slate, transparent: true, opacity, side: THREE.BackSide });
  const obj = new THREE.Mesh(g, m);
  (obj as any).dispose = (): void => { g.dispose(); m.dispose(); };
  return obj;
}
