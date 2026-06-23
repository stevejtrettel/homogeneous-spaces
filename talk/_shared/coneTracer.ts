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
import { isLorentzian } from '../../src/geometry/lorentzian';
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
  const rawGeom = panel.geom;
  if (!isLorentzian<Vector3>(rawGeom)) throw new Error('buildConeTracer: needs a Lorentzian geometry (nullFrame)');
  const geom = rawGeom; // captures the narrowed (Geometry & Lorentzian) type for the closures below

  // The local null cone at the moving point P: the geometry's orthonormal null frame
  // (timelike e₀, spacelike e₁), oriented to the canonical future (e₀ forward in time)
  // and right (e₁), with null directions n± = e₀ ± e₁ (constant (1,±1) in flat Minkowski).
  const cur = { P: gamma(0.5 * (s0 + s1)), T: new Vector3(1, 0, 0), A: new Vector3(), B: new Vector3(), e0: new Vector3(1, 0, 0), e1: new Vector3(0, 1, 0), nPlus: new Vector3(1, 1, 0), nMinus: new Vector3(1, -1, 0) };
  function updateNullCone(): void {
    const fr = geom.nullFrame(cur.P);
    cur.e0 = fr.timelike.clone(); if (cur.e0.x < 0) cur.e0.negate(); // canonical future (time = .x)
    cur.e1 = fr.spacelike[0].clone(); if (cur.e1.y < 0) cur.e1.negate(); // canonical right (space = .y)
    cur.nPlus = cur.e0.clone().add(cur.e1);
    cur.nMinus = cur.e0.clone().sub(cur.e1);
  }
  updateNullCone();

  // The gold null "X": two full null lines through the moving point.
  const nullLine = (dir: () => Vector3): Sampleable<Vector3> => ({
    sample: () => { const n = dir(); return [cur.P.clone().addScaledVector(n, -L), cur.P.clone().addScaledVector(n, L)]; },
  });
  const linePlus = panel.curve(nullLine(() => cur.nPlus), { color: coneColor, width: 0.015 });
  const lineMinus = panel.curve(nullLine(() => cur.nMinus), { color: coneColor, width: 0.015 });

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

  // Pick the wedge (two bounding null directions) holding the s-forward tangent,
  // classified by the geometry's metric: ⟨T,T⟩ ≤ 0 timelike (future/past wedge),
  // > 0 spacelike (left/right wedge).
  function chooseWedge(T: Vector3): void {
    if (geom.metric(cur.P, T, T) <= 0) { // timelike → future/past wedge
      const sgn = -geom.metric(cur.P, T, cur.e0) >= 0 ? 1 : -1; // future if forward in time
      cur.A = cur.nPlus.clone().multiplyScalar(sgn);
      cur.B = cur.nMinus.clone().multiplyScalar(sgn);
    } else { // spacelike → left/right wedge
      if (geom.metric(cur.P, T, cur.e1) >= 0) { cur.A = cur.nPlus.clone(); cur.B = cur.nMinus.clone().negate(); } // right
      else { cur.A = cur.nMinus.clone(); cur.B = cur.nPlus.clone().negate(); } // left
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
      updateNullCone();
      chooseWedge(cur.T);
      linePlus.rebuild();
      lineMinus.rebuild();
      tangent.rebuild();
      setTriangle();
      marker.position.copy(model.project(cur.P));
    },
  };
}
