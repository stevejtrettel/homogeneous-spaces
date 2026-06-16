import * as THREE from 'three';
import { App } from '../../src/core/App';
import { Minkowski2 } from '../../src/geometry/Minkowski2';
import { MinkowskiPlane } from '../../src/models/lorentzian/MinkowskiPlane';
import { MinkowskiRindler } from '../../src/models/lorentzian/MinkowskiRindler';
import { View } from '../../src/render/View';
import { MeshBackend } from '../../src/render/mesh/MeshBackend';
import { GeoPoint } from '../../src/primitives/GeoPoint';
import { GeoCurve } from '../../src/primitives/GeoCurve';

// The Rindler wedge of Minkowski space, made legible.
//   red    = the horizon (x = ±t), boundary of the right wedge x > |t|
//   blue   = accelerated-observer worldlines (constant ξ: hyperbolas x²−t²=ξ²)
//   gold   = one highlighted observer (ξ ≈ 1.1) with its light cones
//   gray   = simultaneity slices (constant rapidity η: rays through the origin)
//   green  = an observer in motion — a boost oscillates its rapidity, sliding it
//            along its hyperbola (and straight up/down in the Rindler chart).
// Switch "Chart": in the plane it's all hyperbolas/rays; in Rindler it's a grid.
const app = new App({ cameraDistance: 5 });
const geom = new Minkowski2();
const models = {
  'Minkowski plane': new MinkowskiPlane(geom),
  'Rindler wedge': new MinkowskiRindler(geom),
};
const view = new View(models['Minkowski plane']);
const mesh = new MeshBackend();

const ev = (t: number, x: number) => new THREE.Vector3(t, x, 1);
const worldline = (xi: number) => (eta: number) => ev(xi * Math.sinh(eta), xi * Math.cosh(eta));

// Horizon. In the PLANE chart it is the null rays x = ±t (a genuine curve). In
// the Rindler chart those rays collapse to the edge ξ = 0 (reached only at
// η → ±∞), so there we draw that boundary edge directly. Toggled per chart.
const horizonPlane = new THREE.Group();
horizonPlane.add(mesh.curve(new GeoCurve((s) => ev(s, s), 0, 3.2), view, { color: 0xff4d4d, width: 0.022 }));
horizonPlane.add(mesh.curve(new GeoCurve((s) => ev(-s, s), 0, 3.2), view, { color: 0xff4d4d, width: 0.022 }));
app.scene.add(horizonPlane);

// The ξ = 0 boundary of the Rindler chart (the horizon's location here).
const horizonRindler = new THREE.Mesh(
  new THREE.BoxGeometry(0.018, 8, 0.018),
  new THREE.MeshBasicMaterial({ color: 0xff4d4d }),
);
app.scene.add(horizonRindler);

// A light ray (null geodesic) falling toward the future horizon. In the plane it
// is a straight 45° line that crosses x = t; in Rindler it bends up and to the
// left, asymptoting to the ξ = 0 edge as η → ∞ — it never "arrives" in Rindler
// time, the hallmark of a horizon.
const c = 2.2;
app.add(mesh.curve(new GeoCurve((t) => ev(t, c - t), -0.8, 1.095), view, { color: 0x66ffff, width: 0.022, segments: 400 }));

// Accelerated-observer worldlines (constant ξ hyperbolas); ξ ≈ 1.1 is highlighted.
const etaMax = 1.6;
[0.55, 1.1, 1.7, 2.3, 2.9].forEach((xi) => {
  const main = Math.abs(xi - 1.1) < 1e-6;
  app.add(mesh.curve(new GeoCurve(worldline(xi), -etaMax, etaMax), view, { color: main ? 0xffd166 : 0x3f7fd0, width: main ? 0.028 : 0.016 }));
});

// Simultaneity slices (constant η rays through the origin).
[-1.1, -0.6, 0, 0.6, 1.1].forEach((eta) => {
  app.add(mesh.curve(new GeoCurve((xi) => worldline(xi)(eta), 0.25, 3.0), view, { color: 0x556070, width: 0.011 }));
});

// Light cones spread ACROSS the wedge (at different ξ), not just one worldline.
// In the plane every cone is upright ±45° (conformal); in Rindler the shape
// depends only on ξ = distance from the horizon — pinching toward the horizon on
// the left — and is the SAME all the way up each worldline (two rows here show
// that η-independence).
const coneXis = [0.55, 1.1, 1.8, 2.6];
const coneEtas = [-0.85, 0.85];
for (const xi of coneXis) {
  for (const eta of coneEtas) {
    app.add(mesh.lightcone(new GeoPoint(worldline(xi)(eta)), view, { armLength: 0.34, dotRadius: 0.04 }));
  }
}
const xi0 = 1.1;

// An observer in motion: the boost is the Rindler time-translation, so an
// oscillating boost slides this event along the ξ = 1.1 hyperbola.
app.add(
  mesh.lightcone(new GeoPoint(ev(0, xi0)), view, { color: 0x2ecc71, armLength: 0.32, dotRadius: 0.07 }),
  { pose: (t) => geom.boost(1.3 * Math.sin(0.5 * t)) },
);

function frame(name: keyof typeof models): void {
  const isRindler = name === 'Rindler wedge';
  horizonPlane.visible = !isRindler;
  horizonRindler.visible = isRindler;
  const target = isRindler ? new THREE.Vector3(1.4, 0, 0) : new THREE.Vector3(1.5, 0, 0);
  app.camera.position.set(target.x, target.y, isRindler ? 4.2 : 5.4);
  app.controls.target.copy(target);
  app.controls.update();
}
frame('Minkowski plane');

const ui = { model: 'Minkowski plane' as keyof typeof models };
app.params.gui.add(ui, 'model', Object.keys(models)).name('Chart').onChange((name: keyof typeof models) => {
  view.model = models[name];
  frame(name);
});

app.start();
