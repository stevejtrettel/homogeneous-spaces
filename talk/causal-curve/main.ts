// Causal character along a curve in the Minkowski plane.
//
// A light cone is traced along each curve; where the curve's tangent falls
// INSIDE the cone the curve is timelike, where it pokes OUTSIDE it is spacelike.
// The curve is split into coloured segments by that classification — red where
// timelike, blue where spacelike — with gold markers at the null crossings.
//
//   LEFT  — a wiggle whose slope crosses ±45°, so it alternates timelike ↔
//           spacelike and breaks into segments.
//   RIGHT — a purely TIMELIKE worldline: it wiggles but its tangent never leaves
//           the cone, so it stays one colour (a valid observer's path).
//
//   npm run talk causal-curve

import * as THREE from 'three';
import { Vector3 } from 'three';
import { Minkowski2 } from '../../src/geometry/Minkowski2';
import { MinkowskiPlane } from '../../src/models/lorentzian/MinkowskiPlane';
import { GeoSurface } from '../../src/primitives/GeoSurface';
import { createTalkApp, PALETTE, mixHex } from '../_shared/theme';
import { Panel, contactShadow } from '../../src/render/Panel';
import { makeGridMaterial } from '../../src/render/materials/gridMaterial';
import { buildConeTracer, type ConeTracer } from '../_shared/coneTracer';
import type { Sampleable } from '../../src/render/mesh/CurveTube';

const { app, mesh } = createTalkApp({ cameraDistance: 7 });
app.camera.position.set(0, 0.2, 6.2);
app.controls.target.set(0, 0, 0);
app.controls.update();

const GAP = 2.5;
const SCALE = 0.62;
const T_MIN = -2, T_MAX = 2;

const TIMELIKE = PALETTE.red; // tangent inside the cone
const SPACELIKE = PALETTE.blue; // tangent outside the cone
const CONE = 0xf2b705; // gold light cone
const geom = new Minkowski2();

// Causal sign of the curve's tangent at parameter s: −1 timelike (inside cone),
// +1 spacelike (outside), via the Minkowski norm of a central-difference tangent.
function causalSign(gamma: (s: number) => Vector3, s: number): number {
  const h = 1e-3;
  const u = gamma(s + h).clone().sub(gamma(s - h)); // (dt, dx, 0) in canonical coords
  const interval = -u.x * u.x + u.y * u.y; // mink(u,u): <0 timelike, >0 spacelike
  return interval < 0 ? -1 : 1;
}

// Draw `gamma` split into causal segments: contiguous runs of one causal type
// become a single coloured tube; gold markers sit at the null crossings between.
function drawCausalCurve(panel: Panel<Vector3>, gamma: (s: number) => Vector3, samples = 400): void {
  const pts: Vector3[] = [];
  const signs: number[] = [];
  for (let i = 0; i <= samples; i++) {
    const s = T_MIN + ((T_MAX - T_MIN) * i) / samples;
    pts.push(gamma(s));
    signs.push(causalSign(gamma, s));
  }

  let run: Vector3[] = [pts[0]];
  let runSign = signs[0];
  const flush = (): void => {
    if (run.length < 2) return;
    const segment = run.slice();
    panel.curve({ sample: () => segment } as Sampleable<Vector3>, {
      color: runSign < 0 ? TIMELIKE : SPACELIKE,
      width: 0.03,
    });
  };
  for (let i = 1; i <= samples; i++) {
    if (signs[i] !== runSign) {
      // A null crossing between i−1 and i: share a boundary point so the tubes
      // meet, mark it gold, and start the next run there.
      const mid = pts[i - 1].clone().lerp(pts[i], 0.5);
      run.push(mid);
      flush();
      pointMarker(panel, mid, CONE, 0.045);
      run = [mid, pts[i]];
      runSign = signs[i];
    } else {
      run.push(pts[i]);
    }
  }
  flush();
}

// A small lit sphere at a canonical point.
function pointMarker(panel: Panel<Vector3>, p: Vector3, color: number, radius: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(1, 20, 14),
    new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 1 }),
  );
  panel.add(m);
  m.position.copy(panel.model.project(p));
  m.scale.setScalar(radius);
  return m;
}

const tracers: ConeTracer[] = [];

function buildPanel(x: number, gamma: (s: number) => Vector3): void {
  const panel = new Panel(geom, new MinkowskiPlane(geom), mesh).placeAt(x).setScale(SCALE);

  // A faint plane with the 45° null grid for context (constant x∓t lines).
  const grid = makeGridMaterial({
    base: 0xeceee9,
    opacity: 1,
    axes: [
      { along: 'u', spacing: 0.5, color: mixHex(PALETTE.slate, 0xeceee9, 0.35), width: 1.2 },
      { along: 'v', spacing: 0.5, color: mixHex(PALETTE.slate, 0xeceee9, 0.35), width: 1.2 },
    ],
  });
  panel.surface(
    new GeoSurface<Vector3>((a, b) => new Vector3(a, b, 1), T_MIN, T_MAX, T_MIN, T_MAX),
    { material: grid, coord: (p: Vector3) => [p.y - p.x, p.y + p.x], uSegments: 64, vSegments: 64 },
  );

  drawCausalCurve(panel as Panel<Vector3>, gamma);
  tracers.push(buildConeTracer(panel as Panel<Vector3>, gamma, T_MIN, T_MAX, { speed: 0.18 }));

  app.scene.add(panel.group);
  const sh = contactShadow(1.25);
  sh.position.set(x, -0.2, -0.05);
  app.scene.add(sh);
}

// LEFT: slope crosses ±45° (amplitude·frequency > 1) → alternates timelike ↔
// spacelike. γ(t) = (t, A sin ωt); dx/dt = Aω cos ωt, |Aω| = 2.1 > 1.
buildPanel(-GAP, (t) => new Vector3(t, 0.7 * Math.sin(3.0 * t), 1));

// RIGHT: purely timelike wiggle — |dx/dt| = |Aω cos| ≤ 0.72 < 1 everywhere, so
// the tangent never leaves the cone.
buildPanel(GAP, (t) => new Vector3(t, 0.36 * Math.sin(2.0 * t), 1));

// Slide each light cone slowly up and down its curve, highlighting the tangent's wedge.
app.addAnimateCallback((t) => { for (const tr of tracers) tr.tick(t); });

app.start();
