// A light cone that slides slowly back and forth along a curve in the Minkowski
// plane, highlighting the causal wedge the curve's tangent currently occupies.
//
// At the moving point it draws the two null rays (a gold "X"), a translucent
// triangle filling the wedge between the two null rays that contains the curve's
// (s-forward) tangent — future/past timelike (vertical) or left/right spacelike
// (horizontal) — and a small tangent arrow. `tick(timeSeconds)` advances it.

import * as THREE from 'three';
import { triangleWave } from '../../src/anim/easing';
import { Vector3 } from 'three';
import type { Panel } from '../../src/render/Panel';
import type { Sampleable } from '../../src/render/mesh/CurveTube';

export interface ConeTracer {
  tick(timeSeconds: number): void;
}

export interface ConeTracerOptions {
  coneColor?: number; // the gold null "X"
  wedgeColor?: number; // the translucent highlighted wedge
  wedgeOpacity?: number;
  coneHalfLength?: number; // ray length L (canonical units)
  speed?: number; // triangle-wave speed (smaller = slower)
  tangentColor?: number;
}

const NPLUS = new Vector3(1, 1, 0); // null direction (Δt, Δx) = (1, +1)
const NMINUS = new Vector3(1, -1, 0); //                         (1, −1)

export function buildConeTracer(
  panel: Panel<Vector3>,
  gamma: (s: number) => Vector3, // canonical Minkowski point (t, x, 1)
  s0: number,
  s1: number,
  opts: ConeTracerOptions = {},
): ConeTracer {
  const coneColor = opts.coneColor ?? 0xf2b705;
  const wedgeColor = opts.wedgeColor ?? 0xf2c83c;
  const wedgeOpacity = opts.wedgeOpacity ?? 0.32;
  const L = opts.coneHalfLength ?? 0.6;
  const speed = opts.speed ?? 0.12;
  const tangentColor = opts.tangentColor ?? 0x2c2c2c;
  const model = panel.model;

  const cur = { P: gamma(0.5 * (s0 + s1)), T: new Vector3(1, 0, 0), A: NPLUS.clone(), B: NMINUS.clone() };

  // The gold null "X": two full null lines through the moving point.
  const nullLine = (n: Vector3): Sampleable<Vector3> => ({
    sample: () => [cur.P.clone().addScaledVector(n, -L), cur.P.clone().addScaledVector(n, L)],
  });
  const linePlus = panel.curve(nullLine(NPLUS), { color: coneColor, width: 0.015 });
  const lineMinus = panel.curve(nullLine(NMINUS), { color: coneColor, width: 0.015 });

  // A short tangent arrow at the point.
  const tangent = panel.curve({ sample: () => [cur.P.clone(), cur.P.clone().addScaledVector(cur.T, 0.5)] } as Sampleable<Vector3>,
    { color: tangentColor, width: 0.02 });

  // The translucent wedge triangle (apex + the two bounding null rays).
  const triGeom = new THREE.BufferGeometry();
  triGeom.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3));
  const tri = new THREE.Mesh(triGeom, new THREE.MeshBasicMaterial({
    color: wedgeColor, transparent: true, opacity: wedgeOpacity, side: THREE.DoubleSide, depthWrite: false,
  }));
  tri.renderOrder = 2;
  panel.add(tri);

  // The marker at the moving event.
  const marker = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16),
    new THREE.MeshPhysicalMaterial({ color: 0x2c2c2c, roughness: 0.3, clearcoat: 1 }));
  panel.add(marker);
  marker.scale.setScalar(0.05);

  // Pick the wedge (two bounding null directions) holding the s-forward tangent.
  function chooseWedge(T: Vector3): void {
    const Tt = T.x, Tx = T.y; // time, space components
    if (Math.abs(Tt) >= Math.abs(Tx)) { // timelike → vertical wedge
      const sgn = Tt >= 0 ? 1 : -1; // future or past
      cur.A = NPLUS.clone().multiplyScalar(sgn);
      cur.B = NMINUS.clone().multiplyScalar(sgn);
    } else { // spacelike → horizontal wedge
      if (Tx >= 0) { cur.A = NPLUS.clone(); cur.B = NMINUS.clone().negate(); } // right
      else { cur.A = NMINUS.clone(); cur.B = NPLUS.clone().negate(); } // left
    }
  }

  function setTriangle(): void {
    const o = model.project(cur.P);
    const a = model.project(cur.P.clone().addScaledVector(cur.A, L));
    const b = model.project(cur.P.clone().addScaledVector(cur.B, L));
    const arr = triGeom.attributes.position.array as Float32Array;
    arr.set([o.x, o.y, o.z, a.x, a.y, a.z, b.x, b.y, b.z]);
    triGeom.attributes.position.needsUpdate = true;
    triGeom.computeBoundingSphere();
  }

  const range = s1 - s0;
  return {
    tick(t: number): void {
      const phase = (speed * t) % 2;
      const f = triangleWave(phase); // triangle wave: up then back down
      const s = s0 + range * f;
      cur.P = gamma(s);
      cur.T = gamma(s + 1e-3).clone().sub(gamma(s - 1e-3)).normalize();
      chooseWedge(cur.T);
      linePlus.rebuild();
      lineMinus.rebuild();
      tangent.rebuild();
      setTriangle();
      marker.position.copy(model.project(cur.P));
    },
  };
}
