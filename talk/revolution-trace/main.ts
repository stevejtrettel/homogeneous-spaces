// A surface of revolution in hyperbolic 3-space, built up as a narrative:
//
//   1. a vertical geodesic axis through the centre of the Poincaré ball,
//   2. HALF of a vertical plane hinged on it, lightly carrying the axis's
//      EQUIDISTANT (Fermi) coordinates (equidistant curves ⟂ orthogonal geodesics),
//   3. a profile curve TRACED OUT in that plane,
//   4. the plane + profile SPUN about the axis, sweeping out the surface.
//
//   npm run talk revolution-trace

import * as THREE from 'three';
import { smoothstep as smooth, clamp01 } from '../../src/anim/easing';
import { Vector4 } from 'three';
import { Hyperbolic3 } from '../../src/geometry/Hyperbolic3';
import { PoincareBall } from '../../src/models/hyperbolic/PoincareBall';
import { GeoCurve } from '../../src/primitives/GeoCurve';
import { GeoSurface } from '../../src/primitives/GeoSurface';
import { cylindrical, axisRotation } from '../../src/geometry/capabilities';
import { surfaceOfRevolution } from '../../src/constructions';
import { createTalkApp, FAMILIES, PALETTE, mixHex, TWO_PI } from '../_shared/theme';
import { Panel } from '../../src/render/Panel';
import { makeGridMaterial } from '../../src/render/materials/gridMaterial';

const { app, mesh } = createTalkApp({ cameraDistance: 3.4 });
app.camera.position.set(2.1, 1.5, 2.6);
app.controls.target.set(0, 0, 0);
app.controls.update();

const geom = new Hyperbolic3(-1);
const cyl = cylindrical(geom);
const fam = FAMILIES.hyperbolic;

const H = 1.3; // along-axis extent of the profile: h ∈ [-H, H]
const RPLANE = 3.0; // the half-plane reaches ~to the ball boundary (a FULL half-plane)

// The axis direction T through the origin and a perpendicular direction N₀; the
// half-plane is the +N₀ side. Fermi coordinates (s along the axis, d ⟂ to it) let
// us paint the equidistant grid on the WHOLE half-plane via `coord` — exactly as
// in the hyperbolic-planes demo.
const O = geom.origin();
const T = new Vector4(0, 1, 0, 0);
const N0 = new Vector4(0, 0, 1, 0);
const clampUnit = (x: number) => Math.max(-0.999999, Math.min(0.999999, x));
function fermiCoord(P: Vector4): [number, number] {
  const m = (a: Vector4, b: Vector4): number => geom.metric(O, a, b);
  return [Math.atanh(clampUnit(m(P, T) / -m(P, O))), Math.asinh(m(P, N0))];
}

// Orient so the geometry's canonical axis (a diameter of the Poincaré ball)
// stands vertical on screen.
const panel = new Panel(geom, new PoincareBall(geom), mesh).orient(0, 0, Math.PI / 2);
app.scene.add(panel.group);

// Faint boundary sphere of the ball.
panel.add(new THREE.Mesh(
  new THREE.SphereGeometry(1, 64, 48),
  new THREE.MeshBasicMaterial({ color: PALETTE.slate, transparent: true, opacity: 0.07, side: THREE.BackSide }),
));

// The vertical geodesic axis through the centre, poking well past the surface.
panel.curve(new GeoCurve<Vector4>((t) => cyl.point(0, 0, -1.9 + 3.8 * t), 0, 1),
  { color: fam.axis, width: 0.018 });

// The FULL half-plane hinged on the axis: the +N₀ side of the totally-geodesic
// plane spanned by T and N₀, swept as a half-disk (ρ ∈ [0, RPLANE], φ ∈ [0, π]).
// It carries the axis's equidistant coordinates, painted on the whole half-plane
// via `coord: fermiCoord` (constant d = equidistant curves, constant s = orthogonal
// geodesics). The plane is a medium-dark neutral so it reads on a projector.
const halfPlane = new GeoSurface<Vector4>((rho, phi) => {
  const dir = T.clone().multiplyScalar(Math.cos(phi)).add(N0.clone().multiplyScalar(Math.sin(phi)));
  return geom.exp(O, dir.multiplyScalar(rho));
}, 0, RPLANE, 0, Math.PI);
// Two-level grid, all crisp near-black ink (the original pixel-width lines, which
// looked clean — just bolder + denser): a bold MAJOR net at spacing 0.5, and a
// thin MINOR net at twice the resolution (0.25). Minor first, major drawn over it.
const gridBold = PALETTE.ink;
const gridMinor = mixHex(PALETTE.ink, fam.plane, 0.5);
const plane = panel.surface(halfPlane, {
  color: fam.plane,
  opacity: 0.78,
  uSegments: 80,
  vSegments: 90,
  coord: fermiCoord,
  material: makeGridMaterial({
    base: fam.plane,
    opacity: 0.78,
    axes: [
      { along: 'v', spacing: 0.25, color: gridMinor, width: 1.0 }, // minor equidistant curves
      { along: 'u', spacing: 0.25, color: gridMinor, width: 1.0 }, // minor orthogonal geodesics
      { along: 'v', spacing: 0.5, color: gridBold, width: 2.4 }, // major equidistant curves (constant d)
      { along: 'u', spacing: 0.5, color: gridBold, width: 2.0 }, // major orthogonal geodesics (constant s)
    ],
  }),
});

// The profile curve in the plane (θ = 0), s ↦ (r, h), with a couple of wiggles.
// It is drawn over [0, tMax]; tMax grows from ~0 to 1 to trace it out.
const profile = (s: number) => ({
  r: 0.62 + 0.22 * Math.sin(3 * Math.PI * s) + 0.1 * Math.sin(6 * Math.PI * s),
  h: -H + 2 * H * s,
});
const profileGeo = new GeoCurve<Vector4>((t) => {
  const c = profile(t);
  return cyl.point(c.r, 0, c.h);
}, 0, 1e-3);
const profileTube = panel.curve(profileGeo, { color: fam.curve, width: 0.024 });

// The surface of revolution, revealed by growing its θ-extent (vMax) from ~0.
const swept = surfaceOfRevolution(geom, profile);
swept.vMax = 1e-3;
const surface = panel.surface(swept, {
  color: fam.surface,
  opacity: 1, // opaque: writes depth, so the faint plane in front no longer hides it
  uSegments: 48,
  vSegments: 120,
  material: makeGridMaterial({
    base: fam.surface,
    opacity: 1,
    axes: [
      { along: 'u', spacing: 1 / 8, color: fam.curve, width: 1.0 }, // parallels (profile circles)
      { along: 'v', spacing: TWO_PI / 24, color: fam.curve, width: 1.0 }, // meridians
    ],
  }),
});

// ---- staged timeline -------------------------------------------------------
const HOLD0 = 0.8; // show the axis + half-plane
const TRACE = 2.6; // trace the profile curve
const HOLD1 = 0.6; // pause on the completed profile
const SWEEP = 4.2; // spin the plane + profile, revealing the surface
const tTrace = HOLD0;
const tSweep = HOLD0 + TRACE + HOLD1;

let prevTMax = -1;
let prevTheta = -1;
app.addAnimateCallback((t) => {
  const tMax = Math.max(1e-3, smooth(clamp01((t - tTrace) / TRACE)));
  const theta = smooth(clamp01((t - tSweep) / SWEEP)) * TWO_PI;
  if (tMax === prevTMax && theta === prevTheta) return; // nothing moved → no rebuild

  const pose = axisRotation(geom, theta);
  if (tMax !== prevTMax || theta !== prevTheta) {
    profileGeo.tMax = tMax;
    profileTube.setPose(pose); // grow + ride the rotating plane (rebuilds the tube)
  }
  if (theta !== prevTheta) {
    plane.setPose(pose);
    swept.vMax = Math.max(1e-3, theta);
    surface.rebuild();
  }
  prevTMax = tMax;
  prevTheta = theta;
});

app.start();
